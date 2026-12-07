import { describe, expect, it } from "vitest";
import { formatSummary } from "./format-summary";

const base = { unit: "PACKAGE", minimumMilli: 1000, stepMilli: 1000, nominalWeightMilli: null } as const;

describe("formatSummary", () => {
  it("says how a format is ordered, in the customer's words", () => {
    expect(formatSummary(base)).toEqual({ minimum: "Mínimo 1 paq.", step: "De 1 en 1 paq.", weight: null });
  });

  it("shows decimals for weighed formats", () => {
    expect(formatSummary({ ...base, unit: "KILOGRAM", minimumMilli: 500, stepMilli: 250 })).toEqual({
      minimum: "Mínimo 0,5 kg",
      step: "De 0,25 en 0,25 kg",
      weight: null,
    });
  });

  it("adds the approximate weight of each unit when there is one", () => {
    expect(formatSummary({ ...base, nominalWeightMilli: 500 }).weight).toBe("≈ 0,5 kg por paq.");
  });
});
