import { describe, expect, it } from "vitest";
import { PAGE_HELP } from "./page-help";
import { PAGE_TOURS, tourFor } from "./page-tours";

describe("page tours", () => {
  it("exist only for real pages", () => {
    for (const route of Object.keys(PAGE_TOURS)) expect(route in PAGE_HELP, route).toBe(true);
  });

  it("have the products tour, starting with what the page is for", () => {
    const tour = tourFor("/admin/productos");
    expect(tour?.steps[0]?.targets).toEqual(["page-header"]);
    expect(tour?.steps.map((step) => step.title)).toEqual(
      expect.arrayContaining(["SKU", "Formatos", "IVA", "Estado"]),
    );
  });

  it("are short: a walk of a minute, not a manual", () => {
    for (const [route, tour] of Object.entries(PAGE_TOURS)) {
      expect(tour.steps.length, route).toBeLessThanOrEqual(10);
      for (const step of tour.steps) {
        expect(step.targets.length, `${route}: ${step.title}`).toBeGreaterThan(0);
        expect(step.title.length, `${route}: ${step.title}`).toBeLessThanOrEqual(40);
        expect(step.description.length, `${route}: ${step.title}`).toBeLessThanOrEqual(260);
      }
    }
  });

  it("are plain text: the tour library renders them as HTML", () => {
    for (const tour of Object.values(PAGE_TOURS)) {
      for (const step of tour.steps) expect(`${step.title} ${step.description}`).not.toMatch(/[<>&]/);
    }
  });

  it("have unique ids across pages, since the id is what the browser remembers", () => {
    const ids = Object.values(PAGE_TOURS).map((tour) => tour.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
