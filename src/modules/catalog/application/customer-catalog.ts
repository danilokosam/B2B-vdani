import { requireActiveCustomer, type Session } from "@/modules/identity";
import { grossUnitPrice } from "@/modules/pricing";
import { notFoundError, type AppError } from "@/shared/kernel/errors";
import type { Money } from "@/shared/kernel/money";
import { parseInput } from "@/shared/kernel/parse-input";
import { Quantity } from "@/shared/kernel/quantity";
import type { MeasurementUnit } from "@/shared/kernel/quantity-rule";
import { err, ok, type Result } from "@/shared/kernel/result";
import { catalogFilterSchema } from "./inputs";
import type { CatalogRepository, CatalogRow, CustomerPriceSource } from "./ports";
import { isUuid } from "./validation";

export interface CatalogFormatView {
  readonly id: string;
  readonly name: string;
  readonly unit: MeasurementUnit;
  readonly decimals: number;
  readonly minimum: string;
  readonly step: string;
  /** Approximate kg per unit, package or box (ADR-0019); null when not set. */
  readonly nominalWeightMilli: number | null;
  /** False when the product or the format is temporarily unavailable. */
  readonly orderable: boolean;
  readonly netPrice: Money;
  readonly grossPrice: Money;
}

export interface CatalogProductView {
  readonly id: string;
  readonly sku: string;
  readonly name: string;
  readonly description: string | null;
  readonly vatRateBp: number;
  readonly isAvailable: boolean;
  readonly imageIds: readonly string[];
  readonly formats: readonly CatalogFormatView[];
}

/**
 * Joins catalog rows with the customer's own prices (resolved on the server,
 * never sent by the client). Formats without a price in the customer's list
 * are hidden, and so are products left without formats.
 */
async function priceRows(
  deps: { prices: CustomerPriceSource },
  actor: Parameters<CustomerPriceSource["netPricesForCurrentCustomer"]>[0],
  rows: readonly CatalogRow[],
): Promise<CatalogProductView[]> {
  const formatIds = rows.flatMap((row) => row.formats.map((f) => f.id));
  const prices = formatIds.length > 0 ? await deps.prices.netPricesForCurrentCustomer(actor, formatIds) : new Map<string, Money>();

  return rows.flatMap(({ product, formats, imageIds }) => {
    const priced = formats.flatMap((format) => {
      const netPrice = prices.get(format.id);
      if (!netPrice) return [];
      return [
        {
          id: format.id,
          name: format.name,
          unit: format.unit,
          decimals: format.decimals,
          minimum: Quantity.fromMilli(format.minimumMilli).toDecimalString(),
          step: Quantity.fromMilli(format.stepMilli).toDecimalString(),
          nominalWeightMilli: format.nominalWeightMilli,
          orderable: product.isAvailable && format.isAvailable,
          netPrice,
          grossPrice: grossUnitPrice(netPrice, product.vatRateBp),
        },
      ];
    });
    if (priced.length === 0) return [];
    return [
      {
        id: product.id,
        sku: product.sku,
        name: product.name,
        description: product.description,
        vatRateBp: product.vatRateBp,
        isAvailable: product.isAvailable,
        imageIds,
        formats: priced,
      },
    ];
  });
}

export function makeBrowseCatalog(deps: { catalog: CatalogRepository; prices: CustomerPriceSource }) {
  return async (session: Session | null, input: unknown): Promise<Result<readonly CatalogProductView[], AppError>> => {
    const customer = requireActiveCustomer(session);
    if (!customer.ok) return customer;
    const filter = parseInput(catalogFilterSchema, input);
    if (!filter.ok) return filter;
    const search = filter.value.search || undefined;
    const rows = await deps.catalog.listCatalog(customer.value, search ? { search } : {});
    return ok(await priceRows(deps, customer.value, rows));
  };
}

export function makeGetCatalogProduct(deps: { catalog: CatalogRepository; prices: CustomerPriceSource }) {
  return async (session: Session | null, productId: string): Promise<Result<CatalogProductView, AppError>> => {
    const customer = requireActiveCustomer(session);
    if (!customer.ok) return customer;
    const notFound = err(notFoundError("PRODUCT_NOT_FOUND", "Product not found"));
    if (!isUuid(productId)) return notFound;
    const rows = await deps.catalog.listCatalog(customer.value, { productId });
    const [view] = await priceRows(deps, customer.value, rows);
    return view ? ok(view) : notFound;
  };
}
