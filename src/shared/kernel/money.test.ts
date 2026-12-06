import { describe, expect, it } from "vitest";
import { Money } from "./money";
import { Quantity } from "./quantity";

const parsed = (input: string): Money => {
  const result = Money.parse(input);
  if (!result.ok) throw new Error(`expected ${input} to parse: ${result.error.code}`);
  return result.value;
};

describe("Money", () => {
  describe("construction", () => {
    it("is created from integer cents", () => {
      expect(Money.fromCents(1234).cents).toBe(1234n);
      expect(Money.fromCents(1234n).cents).toBe(1234n);
    });

    it("rejects fractional or unsafe cent amounts", () => {
      expect(() => Money.fromCents(12.5)).toThrow(RangeError);
      expect(() => Money.fromCents(Number.MAX_SAFE_INTEGER + 1)).toThrow(RangeError);
    });

    it("has a zero value", () => {
      expect(Money.zero().isZero()).toBe(true);
    });
  });

  describe("parse", () => {
    it.each([
      ["12", 1200n],
      ["12.3", 1230n],
      ["12.34", 1234n],
      ["12,34", 1234n],
      ["0.05", 5n],
      ["-1.50", -150n],
    ])("parses %s as %d cents", (input, cents) => {
      expect(parsed(input).cents).toBe(cents);
    });

    it.each(["", "abc", "12.345", "1e3", " 12", "12.", ".5", "1.2.3", "NaN", "--1"])(
      "rejects %j",
      (input) => {
        const result = Money.parse(input);
        expect(result.ok).toBe(false);
        if (!result.ok) {
          expect(result.error.kind).toBe("validation");
          expect(result.error.code).toBe("INVALID_MONEY_FORMAT");
        }
      },
    );

    it("is not affected by binary floating point (0.1 + 0.2)", () => {
      expect(parsed("0.1").add(parsed("0.2")).equals(parsed("0.3"))).toBe(true);
    });
  });

  describe("arithmetic", () => {
    it("adds and subtracts exactly", () => {
      const a = Money.fromCents(1999);
      const b = Money.fromCents(1);
      expect(a.add(b).cents).toBe(2000n);
      expect(b.subtract(a).cents).toBe(-1998n);
      expect(b.subtract(a).isNegative()).toBe(true);
    });

    it("sums a list", () => {
      expect(Money.sum([Money.fromCents(1), Money.fromCents(2), Money.fromCents(3)]).cents).toBe(6n);
      expect(Money.sum([]).isZero()).toBe(true);
    });

    it("multiplies a unit price by a fractional quantity rounding half up to the cent", () => {
      // 2.35 EUR/kg x 5.15 kg = 12.1025 EUR -> 12.10 EUR
      expect(Money.fromCents(235).multiplyByQuantity(Quantity.fromMilli(5150)).cents).toBe(1210n);
      // 2.35 EUR/kg x 0.5 kg = 1.175 EUR -> 1.18 EUR
      expect(Money.fromCents(235).multiplyByQuantity(Quantity.fromMilli(500)).cents).toBe(118n);
      // whole units stay exact
      expect(Money.fromCents(450).multiplyByQuantity(Quantity.fromMilli(12000)).cents).toBe(5400n);
    });

    it("applies a rate expressed in basis points, rounding half up", () => {
      expect(Money.fromCents(1000).applyRate(1000).cents).toBe(100n); // 10% of 10.00
      expect(Money.fromCents(5).applyRate(1000).cents).toBe(1n); // 0.005 -> 0.01
      expect(Money.fromCents(4).applyRate(1000).cents).toBe(0n); // 0.004 -> 0.00
    });

    it("compares values", () => {
      expect(Money.fromCents(1).compareTo(Money.fromCents(2))).toBe(-1);
      expect(Money.fromCents(2).compareTo(Money.fromCents(2))).toBe(0);
      expect(Money.fromCents(3).compareTo(Money.fromCents(2))).toBe(1);
    });
  });

  describe("toDecimalString", () => {
    it.each([
      [0n, "0.00"],
      [5n, "0.05"],
      [1234n, "12.34"],
      [-5n, "-0.05"],
      [-1234n, "-12.34"],
    ])("renders %d cents as %s", (cents, expected) => {
      expect(Money.fromCents(cents).toDecimalString()).toBe(expected);
    });
  });
});
