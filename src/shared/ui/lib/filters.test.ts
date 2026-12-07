import { describe, expect, it } from "vitest";
import { hasActiveFilters } from "./filters";

describe("hasActiveFilters", () => {
  it("is true when any of the given filters has a value", () => {
    expect(hasActiveFilters({ q: "chorizo", page: "2" }, ["q", "status"])).toBe(true);
    expect(hasActiveFilters({ status: ["PENDING"] }, ["q", "status"])).toBe(true);
  });

  it("ignores empty values and parameters that are not filters, such as the page", () => {
    expect(hasActiveFilters({ q: "", status: undefined, page: "3" }, ["q", "status"])).toBe(false);
    expect(hasActiveFilters({ q: "   " }, ["q"])).toBe(false);
    expect(hasActiveFilters({ status: [""] }, ["status"])).toBe(false);
  });
});
