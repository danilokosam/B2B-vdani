/**
 * Bar length as a CSS percentage of the largest value. Computed in bigint so
 * amounts never pass through a float; the result is only a drawing size.
 * A non-zero value is at least 1 % so it never looks like an empty week.
 */
export function barPercent(value: bigint, max: bigint): number {
  if (value <= 0n || max <= 0n) return 0;
  return Math.max(1, Number((value * 1000n) / max) / 10);
}

/** Show about six week labels under the chart, whatever the period. */
export const weekLabelStep = (weeks: number): number => Math.max(1, Math.ceil(weeks / 6));
