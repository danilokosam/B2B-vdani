import { describe, expect, it } from "vitest";
import { divideRoundHalfUp } from "./rounding";

describe("divideRoundHalfUp", () => {
  it.each([
    [10n, 5n, 2n],
    [5n, 2n, 3n],
    [4n, 3n, 1n],
    [5n, 3n, 2n],
    [0n, 7n, 0n],
    [1210250n, 1000n, 1210n],
    [117500n, 1000n, 118n],
  ])("rounds %d / %d to %d (half away from zero)", (numerator, denominator, expected) => {
    expect(divideRoundHalfUp(numerator, denominator)).toBe(expected);
  });

  it.each([
    [-5n, 2n, -3n],
    [-4n, 3n, -1n],
    [-117500n, 1000n, -118n],
  ])("rounds negative %d / %d to %d symmetrically", (numerator, denominator, expected) => {
    expect(divideRoundHalfUp(numerator, denominator)).toBe(expected);
  });

  it("rejects non-positive denominators", () => {
    expect(() => divideRoundHalfUp(1n, 0n)).toThrow(RangeError);
    expect(() => divideRoundHalfUp(1n, -2n)).toThrow(RangeError);
  });
});
