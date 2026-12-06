/**
 * Integer division rounded half away from zero ("round half up" for positive
 * amounts), the convention used for every monetary rounding. See ADR-0007.
 */
export function divideRoundHalfUp(numerator: bigint, denominator: bigint): bigint {
  if (denominator <= 0n) {
    throw new RangeError("Denominator must be a positive integer");
  }
  const negative = numerator < 0n;
  const magnitude = negative ? -numerator : numerator;
  const quotient = magnitude / denominator;
  const remainder = magnitude % denominator;
  // Compare 2*remainder with the denominator to avoid fractional thresholds.
  const rounded = remainder * 2n >= denominator ? quotient + 1n : quotient;
  return negative ? -rounded : rounded;
}
