import { describe, expect, it } from "vitest";
import { Quantity } from "./quantity";

describe("Quantity", () => {
  it("stores thousandths as a non-negative safe integer", () => {
    expect(Quantity.fromMilli(5150).milli).toBe(5150);
    expect(() => Quantity.fromMilli(-1)).toThrow(RangeError);
    expect(() => Quantity.fromMilli(1.5)).toThrow(RangeError);
  });

  describe("parse", () => {
    it.each([
      ["5", 3, 5000],
      ["5.15", 2, 5150],
      ["5,15", 2, 5150],
      ["0.125", 3, 125],
      ["12", 0, 12000],
    ])("parses %s with up to %d decimals as %d milli", (input, decimals, milli) => {
      const result = Quantity.parse(input, decimals);
      expect(result.ok && result.value.milli).toBe(milli);
    });

    it("rejects more decimals than the format allows", () => {
      const result = Quantity.parse("1.5", 0);
      expect(!result.ok && result.error.code).toBe("QUANTITY_PRECISION_EXCEEDED");
    });

    it.each(["", "-1", "abc", "1e2", "1.", ".5", "1.2345"])("rejects %j", (input) => {
      const result = Quantity.parse(input, 3);
      expect(result.ok).toBe(false);
    });
  });

  it("adds exactly", () => {
    expect(Quantity.fromMilli(100).add(Quantity.fromMilli(200)).milli).toBe(300);
  });

  it("renders the exact decimal value", () => {
    expect(Quantity.fromMilli(5150).toDecimalString()).toBe("5.15");
    expect(Quantity.fromMilli(5000).toDecimalString()).toBe("5");
    expect(Quantity.fromMilli(5000).toDecimalString(2)).toBe("5.00");
    expect(Quantity.fromMilli(125).toDecimalString()).toBe("0.125");
  });
});
