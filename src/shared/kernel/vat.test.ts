import { describe, expect, it } from "vitest";
import { Money } from "./money";
import { Quantity } from "./quantity";
import { calculateLineNet, calculateTaxTotals, VatRate } from "./vat";

const rate = (basisPoints: number): VatRate => {
  const result = VatRate.fromBasisPoints(basisPoints);
  if (!result.ok) throw new Error(result.error.code);
  return result.value;
};

describe("VatRate", () => {
  it.each([0, 400, 500, 1000, 2100, 10000])("accepts %d basis points", (bp) => {
    expect(rate(bp).basisPoints).toBe(bp);
  });

  it.each([-1, 10001, 10.5, Number.NaN])("rejects %d basis points", (bp) => {
    const result = VatRate.fromBasisPoints(bp);
    expect(!result.ok && result.error.code).toBe("INVALID_VAT_RATE");
  });
});

describe("calculateLineNet", () => {
  it("multiplies the net unit price by the quantity, rounding half up per line", () => {
    expect(calculateLineNet(Money.fromCents(235), Quantity.fromMilli(5150)).cents).toBe(1210n);
  });
});

describe("calculateTaxTotals", () => {
  it("returns zeros for an empty document", () => {
    const totals = calculateTaxTotals([]);
    expect(totals.taxBase.isZero()).toBe(true);
    expect(totals.vatTotal.isZero()).toBe(true);
    expect(totals.total.isZero()).toBe(true);
    expect(totals.breakdown).toEqual([]);
  });

  it("computes base, VAT and total for a single rate", () => {
    const totals = calculateTaxTotals([{ net: Money.fromCents(1000), vatRate: rate(1000) }]);
    expect(totals.taxBase.cents).toBe(1000n);
    expect(totals.vatTotal.cents).toBe(100n);
    expect(totals.total.cents).toBe(1100n);
  });

  it("rounds VAT once per rate group, not per line", () => {
    // Per line: 0.333 -> 0.33 twice = 0.66. Per group: 0.666 -> 0.67 (documented rule, ADR-0007).
    const totals = calculateTaxTotals([
      { net: Money.fromCents(333), vatRate: rate(1000) },
      { net: Money.fromCents(333), vatRate: rate(1000) },
    ]);
    expect(totals.vatTotal.cents).toBe(67n);
    expect(totals.total.cents).toBe(733n);
  });

  it("keeps a separate breakdown per rate, highest rate first", () => {
    const totals = calculateTaxTotals([
      { net: Money.fromCents(1000), vatRate: rate(400) },
      { net: Money.fromCents(2000), vatRate: rate(2100) },
      { net: Money.fromCents(500), vatRate: rate(400) },
    ]);
    expect(totals.breakdown.map((b) => [b.vatRate.basisPoints, b.taxBase.cents, b.vatAmount.cents])).toEqual([
      [2100, 2000n, 420n],
      [400, 1500n, 60n],
    ]);
    expect(totals.taxBase.cents).toBe(3500n);
    expect(totals.vatTotal.cents).toBe(480n);
    expect(totals.total.cents).toBe(3980n);
  });

  it("supports a 0% rate", () => {
    const totals = calculateTaxTotals([{ net: Money.fromCents(999), vatRate: rate(0) }]);
    expect(totals.vatTotal.isZero()).toBe(true);
    expect(totals.total.cents).toBe(999n);
  });
});
