import { validationError, type AppError } from "@/shared/kernel/errors";
import { Money } from "@/shared/kernel/money";
import { err, ok, type Result } from "@/shared/kernel/result";

/** Upper bound that keeps a typo (missing comma) from becoming a real price: < 1,000,000 €. */
const MAX_PRICE_CENTS = 100_000_000n;

/** Parses a net unit price typed by an admin ("12,50"). Prices are stored net of VAT (ADR-0007). */
export function parseNetPrice(input: string): Result<Money, AppError> {
  const parsed = Money.parse(input.trim());
  if (!parsed.ok || parsed.value.isNegative()) {
    return err(validationError("INVALID_PRICE", "Price must be a number with at most 2 decimals"));
  }
  if (parsed.value.isZero()) return err(validationError("PRICE_MUST_BE_POSITIVE", "Price must be greater than zero"));
  if (parsed.value.cents >= MAX_PRICE_CENTS) return err(validationError("PRICE_TOO_HIGH", "Price is too high"));
  return ok(parsed.value);
}

/**
 * Unit price including VAT, for display in the catalog only. Order totals are
 * computed per VAT group (ADR-0007), not by adding these rounded figures.
 */
export function grossUnitPrice(net: Money, vatRateBp: number): Money {
  return net.add(net.applyRate(vatRateBp));
}
