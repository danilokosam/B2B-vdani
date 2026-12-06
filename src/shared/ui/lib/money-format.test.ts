import { describe, expect, it } from "vitest";
import { Money } from "@/shared/kernel/money";
import { formatEuros, formatPercentFromBasisPoints, formatQuantity, toPriceInput } from "./money-format";

describe("Spanish number formatting (exact, no floats)", () => {
  it("formats euros with comma decimals and dot thousands", () => {
    expect(formatEuros(Money.fromCents(1250))).toBe("12,50 €");
    expect(formatEuros(Money.fromCents(123456789))).toBe("1.234.567,89 €");
    expect(formatEuros(Money.fromCents(5))).toBe("0,05 €");
  });

  it("formats prices for editable inputs", () => {
    expect(toPriceInput(Money.fromCents(1250))).toBe("12,50");
    expect(toPriceInput(null)).toBe("");
  });

  it("formats VAT rates and quantities", () => {
    expect(formatPercentFromBasisPoints(1000)).toBe("10 %");
    expect(formatPercentFromBasisPoints(550)).toBe("5,5 %");
    expect(formatQuantity("0.25")).toBe("0,25");
  });
});
