import { describe, expect, it } from "vitest";
import { PRICE_DISPLAY_MODES } from "../../domain/company-settings";
import { priceDisplayMode } from "./company.schema";

describe("company schema", () => {
  it("declares exactly the domain's price display modes", () => {
    expect(priceDisplayMode.enumValues).toEqual([...PRICE_DISPLAY_MODES]);
  });
});
