/**
 * Exact conversion between user-entered decimal strings and scaled integers,
 * without ever going through binary floating point.
 *
 * Accepts an optional leading minus (when allowed), digits, and an optional
 * fractional part separated by "." or "," (Spanish users type commas).
 */
const DECIMAL_PATTERN = /^(-)?(\d+)(?:[.,](\d+))?$/;

export function parseScaledInteger(
  input: string,
  scale: number,
  options: { allowNegative: boolean },
): { ok: true; value: bigint } | { ok: false; reason: "format" | "precision" } {
  const match = DECIMAL_PATTERN.exec(input);
  if (!match) return { ok: false, reason: "format" };
  const [, minus, integerPart = "", fractionPart = ""] = match;
  if (minus && !options.allowNegative) return { ok: false, reason: "format" };
  if (fractionPart.length > scale) return { ok: false, reason: "precision" };

  const digits = integerPart + fractionPart.padEnd(scale, "0");
  const magnitude = BigInt(digits);
  return { ok: true, value: minus ? -magnitude : magnitude };
}

export function formatScaledInteger(value: bigint, scale: number, minFractionDigits: number): string {
  const negative = value < 0n;
  const digits = (negative ? -value : value).toString().padStart(scale + 1, "0");
  const integerPart = digits.slice(0, digits.length - scale);
  let fractionPart = scale > 0 ? digits.slice(digits.length - scale) : "";
  while (fractionPart.length > minFractionDigits && fractionPart.endsWith("0")) {
    fractionPart = fractionPart.slice(0, -1);
  }
  const body = fractionPart.length > 0 ? `${integerPart}.${fractionPart}` : integerPart;
  return negative ? `-${body}` : body;
}
