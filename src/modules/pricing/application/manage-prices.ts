import { requireAdmin, type Session } from "@/modules/identity";
import { businessRuleError, notFoundError, validationError, type AppError } from "@/shared/kernel/errors";
import type { Money } from "@/shared/kernel/money";
import { parseInput } from "@/shared/kernel/parse-input";
import { err, ok, type Result } from "@/shared/kernel/result";
import { parseNetPrice } from "../domain/price";
import type { PriceListDetail } from "../domain/price-list";
import { isUuid, pricesInputSchema } from "./inputs";
import type { PriceableFormatInfo, PriceableFormatSource, PriceChange, PriceListRepository, PriceRepository } from "./ports";

export interface PriceRow extends PriceableFormatInfo {
  readonly netPrice: Money | null;
}

export interface PriceListPrices {
  readonly list: PriceListDetail;
  readonly rows: readonly PriceRow[];
}

const byProductThenFormat = (a: PriceableFormatInfo, b: PriceableFormatInfo) =>
  a.productName.localeCompare(b.productName, "es") || a.formatName.localeCompare(b.formatName, "es");

export function makeGetPriceListPrices(deps: { priceLists: PriceListRepository; prices: PriceRepository; formats: PriceableFormatSource }) {
  return async (session: Session | null, priceListId: string): Promise<Result<PriceListPrices, AppError>> => {
    const admin = requireAdmin(session);
    if (!admin.ok) return admin;
    const list = isUuid(priceListId) ? await deps.priceLists.findById(admin.value, priceListId) : null;
    if (!list) return err(notFoundError("PRICE_LIST_NOT_FOUND", "Price list not found"));
    const [formats, prices] = await Promise.all([
      deps.formats.listPriceableFormats(admin.value),
      deps.prices.netPrices(admin.value, priceListId),
    ]);
    const rows = [...formats].sort(byProductThenFormat).map((format) => ({ ...format, netPrice: prices.get(format.formatId) ?? null }));
    return ok({ list, rows });
  };
}

/** Same value typed differently ("12,5" vs " 12,50 ")? Unparseable values compare as text. */
function sameInput(a: string, b: string): boolean {
  const left = a.trim();
  const right = b.trim();
  if (left === right) return true;
  const leftPrice = parseNetPrice(left);
  const rightPrice = parseNetPrice(right);
  return leftPrice.ok && rightPrice.ok && leftPrice.value.equals(rightPrice.value);
}

/**
 * Saves the price grid of one list. Fields the admin did not touch (same as
 * `original`) are skipped, so two admins editing different prices of the
 * same list never overwrite each other. Every edited value is validated first
 * (all errors reported per field); then only real differences are written, in
 * one transaction. An empty value removes the price.
 */
export function makeSavePriceListPrices(deps: { priceLists: PriceListRepository; prices: PriceRepository; formats: PriceableFormatSource }) {
  return async (session: Session | null, priceListId: string, input: unknown): Promise<Result<{ changed: number }, AppError>> => {
    const admin = requireAdmin(session);
    if (!admin.ok) return admin;
    const parsed = parseInput(pricesInputSchema, input);
    if (!parsed.ok) return parsed;
    const list = isUuid(priceListId) ? await deps.priceLists.findById(admin.value, priceListId) : null;
    if (!list) return err(notFoundError("PRICE_LIST_NOT_FOUND", "Price list not found"));
    if (list.archivedAt) return err(businessRuleError("PRICE_LIST_ARCHIVED", "Restore the price list before editing prices"));

    const [formats, current] = await Promise.all([
      deps.formats.listPriceableFormats(admin.value),
      deps.prices.netPrices(admin.value, priceListId),
    ]);
    const known = new Set(formats.map((f) => f.formatId));

    const fieldErrors: Record<string, string> = {};
    const changes: PriceChange[] = [];
    for (const [formatId, raw] of Object.entries(parsed.value.prices)) {
      const field = `prices.${formatId}`;
      if (!known.has(formatId)) {
        fieldErrors[field] = "invalid_id";
        continue;
      }
      const original = parsed.value.original[formatId];
      if (original !== undefined && sameInput(raw, original)) continue;
      const existing = current.get(formatId) ?? null;
      if (raw.trim() === "") {
        if (existing) changes.push({ formatId, netPrice: null });
        continue;
      }
      const price = parseNetPrice(raw);
      if (!price.ok) {
        fieldErrors[field] = price.error.code.toLowerCase();
        continue;
      }
      if (!existing || !existing.equals(price.value)) changes.push({ formatId, netPrice: price.value });
    }

    if (Object.keys(fieldErrors).length > 0) {
      return err(validationError("INVALID_INPUT", "Some prices are invalid", fieldErrors));
    }
    if (changes.length > 0) await deps.prices.applyChanges(admin.value, priceListId, changes);
    return ok({ changed: changes.length });
  };
}
