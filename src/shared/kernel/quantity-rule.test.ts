import { describe, expect, it } from "vitest";
import { Quantity } from "./quantity";
import { createQuantityRule, validateQuantity, type QuantityRule, type QuantityRuleProps } from "./quantity-rule";

const rule = (props: QuantityRuleProps): QuantityRule => {
  const result = createQuantityRule(props);
  if (!result.ok) throw new Error(result.error.code);
  return result.value;
};

const packages = rule({ unit: "PACKAGE", decimals: 0, minimumMilli: 1000, stepMilli: 1000 });
const boxesOfSix = rule({ unit: "BOX", decimals: 0, minimumMilli: 2000, stepMilli: 2000 });
const kilograms = rule({ unit: "KILOGRAM", decimals: 2, minimumMilli: 500, stepMilli: 250 });

const errorCode = (r: QuantityRule, milli: number) => {
  const result = validateQuantity(r, Quantity.fromMilli(milli));
  return result.ok ? null : result.error.code;
};

describe("createQuantityRule", () => {
  it("accepts a consistent rule per product format", () => {
    expect(kilograms.unit).toBe("KILOGRAM");
    expect(kilograms.minimum.milli).toBe(500);
    expect(kilograms.step.milli).toBe(250);
  });

  it.each([
    [{ unit: "UNIT", decimals: 4, minimumMilli: 1000, stepMilli: 1000 }, "INVALID_QUANTITY_DECIMALS"],
    [{ unit: "UNIT", decimals: -1, minimumMilli: 1000, stepMilli: 1000 }, "INVALID_QUANTITY_DECIMALS"],
    [{ unit: "UNIT", decimals: 0, minimumMilli: 1000, stepMilli: 0 }, "INVALID_QUANTITY_STEP"],
    // a step of 0.5 is not representable with 0 decimals
    [{ unit: "UNIT", decimals: 0, minimumMilli: 1000, stepMilli: 500 }, "INVALID_QUANTITY_STEP"],
    [{ unit: "UNIT", decimals: 0, minimumMilli: 0, stepMilli: 1000 }, "INVALID_QUANTITY_MINIMUM"],
    // the minimum must itself be a valid quantity
    [{ unit: "KILOGRAM", decimals: 2, minimumMilli: 600, stepMilli: 250 }, "INVALID_QUANTITY_MINIMUM"],
    [{ unit: "TONNE", decimals: 0, minimumMilli: 1000, stepMilli: 1000 }, "INVALID_MEASUREMENT_UNIT"],
  ] as const)("rejects %o with %s", (props, code) => {
    const result = createQuantityRule(props as unknown as QuantityRuleProps);
    expect(!result.ok && result.error.code).toBe(code);
  });
});

describe("validateQuantity", () => {
  it("accepts quantities that respect minimum, step and precision", () => {
    expect(errorCode(packages, 1000)).toBeNull();
    expect(errorCode(packages, 45000)).toBeNull();
    expect(errorCode(boxesOfSix, 4000)).toBeNull();
    expect(errorCode(kilograms, 500)).toBeNull();
    expect(errorCode(kilograms, 5250)).toBeNull();
  });

  it("rejects quantities below the minimum, including zero", () => {
    expect(errorCode(packages, 0)).toBe("QUANTITY_BELOW_MINIMUM");
    expect(errorCode(boxesOfSix, 1000)).toBe("QUANTITY_BELOW_MINIMUM");
    expect(errorCode(kilograms, 250)).toBe("QUANTITY_BELOW_MINIMUM");
  });

  it("rejects quantities with more precision than the format allows", () => {
    expect(errorCode(packages, 1500)).toBe("QUANTITY_PRECISION_EXCEEDED");
    expect(errorCode(kilograms, 5155)).toBe("QUANTITY_PRECISION_EXCEEDED");
  });

  it("rejects quantities that are not a multiple of the increment", () => {
    expect(errorCode(boxesOfSix, 3000)).toBe("QUANTITY_STEP_MISMATCH");
    expect(errorCode(kilograms, 5150)).toBe("QUANTITY_STEP_MISMATCH");
  });
});
