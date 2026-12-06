import { describe, expect, it } from "vitest";
import { adminCustomerUpdateSchema, customerListFilterSchema } from "./inputs";

/** HTML forms submit "" for an unselected <select>; it must mean "no value", not an invalid one. */
describe("form-friendly optional selects", () => {
  it("treats an empty status filter as no filter", () => {
    const parsed = customerListFilterSchema.safeParse({ status: "", search: "" });
    expect(parsed.success && parsed.data.status).toBeUndefined();
  });

  it("treats an empty price list as no price list", () => {
    const parsed = adminCustomerUpdateSchema.shape.priceListId.safeParse("");
    expect(parsed.success && parsed.data).toBeNull();
  });
});
