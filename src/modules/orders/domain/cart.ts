import { validationError, type AppError } from "@/shared/kernel/errors";
import { Quantity } from "@/shared/kernel/quantity";
import { createQuantityRule, validateQuantity, type QuantityRuleProps } from "@/shared/kernel/quantity-rule";
import { err, type Result } from "@/shared/kernel/result";

export const MAX_CART_LINES = 200;
/** Guards against typos such as 50000 instead of 50; far above any real wholesale line. */
export const MAX_LINE_QUANTITY_MILLI = 99_999_000;

/**
 * The quantity a cart line ends up with: the existing quantity (if any) plus
 * what is being added, checked against the format's current rule (ADR-0008).
 * Use `existingMilli: null` to set a line from scratch.
 */
export function addToCartQuantity(input: {
  readonly rule: QuantityRuleProps;
  readonly existingMilli: number | null;
  readonly add: string;
}): Result<Quantity, AppError> {
  const rule = createQuantityRule(input.rule);
  if (!rule.ok) return rule;
  const parsed = Quantity.parse(input.add.trim(), rule.value.decimals);
  if (!parsed.ok) return parsed;
  const total = parsed.value.add(Quantity.fromMilli(input.existingMilli ?? 0));
  if (total.milli > MAX_LINE_QUANTITY_MILLI) {
    return err(validationError("QUANTITY_TOO_LARGE", "Quantity is too large for one line"));
  }
  return validateQuantity(rule.value, total);
}
