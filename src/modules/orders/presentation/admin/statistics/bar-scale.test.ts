import { describe, expect, it } from "vitest";
import { barPercent, weekLabelStep } from "./bar-scale";

describe("barPercent", () => {
  it("scales against the largest value, in tenths of a percent", () => {
    expect(barPercent(50n, 200n)).toBe(25);
    expect(barPercent(1n, 3n)).toBe(33.3);
    expect(barPercent(200n, 200n)).toBe(100);
  });

  it("is zero when there is nothing to scale", () => {
    expect(barPercent(0n, 0n)).toBe(0);
    expect(barPercent(0n, 100n)).toBe(0);
  });

  it("keeps tiny non-zero values visible", () => {
    expect(barPercent(1n, 1_000_000n)).toBe(1);
  });

  it("works with amounts beyond 2^53 cents", () => {
    expect(barPercent(10n ** 18n, 4n * 10n ** 18n)).toBe(25);
  });
});

describe("weekLabelStep", () => {
  it("labels every week on short periods and about six labels on long ones", () => {
    expect(weekLabelStep(4)).toBe(1);
    expect(weekLabelStep(12)).toBe(2);
    expect(weekLabelStep(26)).toBe(5);
    expect(weekLabelStep(52)).toBe(9);
  });
});
