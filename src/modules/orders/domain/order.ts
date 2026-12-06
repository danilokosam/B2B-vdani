import { businessRuleError, type AppError } from "@/shared/kernel/errors";
import type { Money } from "@/shared/kernel/money";
import { Quantity } from "@/shared/kernel/quantity";
import { createQuantityRule, validateQuantity, type MeasurementUnit } from "@/shared/kernel/quantity-rule";
import { err, ok, type Result } from "@/shared/kernel/result";
import { calculateLineNet, calculateTaxTotals, VatRate, type TaxTotals } from "@/shared/kernel/vat";

/** What ordering needs to know about a product format right now (from catalog). */
export interface OrderableFormat {
  readonly formatId: string;
  readonly productId: string;
  readonly productName: string;
  readonly sku: string;
  readonly formatName: string;
  readonly unit: MeasurementUnit;
  readonly decimals: number;
  readonly minimumMilli: number;
  readonly stepMilli: number;
  readonly vatRateBp: number;
  /** Nominal weight in kg (thousandths) of countable formats, copied onto new order items (ADR-0019). */
  readonly nominalWeightMilli: number | null;
  /** False when the product or the format is marked unavailable. */
  readonly orderable: boolean;
}

export interface CartLineInput {
  readonly formatId: string;
  readonly quantityMilli: number;
}

/** Why a line cannot be ordered as it is. */
export type LineProblem = "NOT_IN_CATALOG" | "NOT_AVAILABLE" | "NOT_PRICED" | "INVALID_QUANTITY";

export interface PricedLine {
  readonly formatId: string;
  readonly quantity: Quantity;
  readonly format: OrderableFormat | null;
  readonly unitPrice: Money | null;
  readonly lineNet: Money | null;
  readonly problem: LineProblem | null;
}

export interface PricedCart {
  readonly lines: readonly PricedLine[];
  /** Totals of the lines without problems. */
  readonly totals: TaxTotals;
  readonly hasProblems: boolean;
}

function problemOf(format: OrderableFormat | undefined, price: Money | undefined, quantity: Quantity): LineProblem | null {
  if (!format) return "NOT_IN_CATALOG";
  if (!format.orderable) return "NOT_AVAILABLE";
  if (!price) return "NOT_PRICED";
  const rule = createQuantityRule({ unit: format.unit, decimals: format.decimals, minimumMilli: format.minimumMilli, stepMilli: format.stepMilli });
  if (!rule.ok || !validateQuantity(rule.value, quantity).ok) return "INVALID_QUANTITY";
  return null;
}

/**
 * Prices cart lines with the customer's current prices (ADR-0007): line net =
 * unit price × quantity rounded to the cent; VAT rounded once per rate group.
 * Lines that cannot be ordered are flagged and left out of the totals.
 */
export function priceCart(
  lines: readonly CartLineInput[],
  formats: ReadonlyMap<string, OrderableFormat>,
  prices: ReadonlyMap<string, Money>,
): PricedCart {
  const priced = lines.map((line): PricedLine => {
    const format = formats.get(line.formatId);
    const price = prices.get(line.formatId);
    const quantity = Quantity.fromMilli(line.quantityMilli);
    const problem = problemOf(format, price, quantity);
    return {
      formatId: line.formatId,
      quantity,
      format: format ?? null,
      unitPrice: price ?? null,
      lineNet: problem === null && price ? calculateLineNet(price, quantity) : null,
      problem,
    };
  });
  const taxable = priced.flatMap((line) => {
    if (line.problem !== null || !line.lineNet || !line.format) return [];
    const rate = VatRate.fromBasisPoints(line.format.vatRateBp);
    return rate.ok ? [{ net: line.lineNet, vatRate: rate.value }] : [];
  });
  return { lines: priced, totals: calculateTaxTotals(taxable), hasProblems: priced.some((line) => line.problem !== null) };
}

/** The minimum applies to the net total (before VAT). Zero disables it. */
export function checkMinimumOrder(taxBase: Money, minimum: Money): Result<void, AppError> {
  if (minimum.isZero() || taxBase.compareTo(minimum) >= 0) return ok(undefined);
  return err(
    businessRuleError("MINIMUM_ORDER_NOT_REACHED", "The order does not reach the minimum amount", { minimum: minimum.toDecimalString() }),
  );
}

export function formatOrderNumber(year: number, sequence: number): string {
  return `PED-${year}-${String(sequence).padStart(6, "0")}`;
}
