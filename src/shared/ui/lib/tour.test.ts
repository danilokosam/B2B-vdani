import { describe, expect, it } from "vitest";
import { tourSelector, tourStorageKey, visibleTourSteps, type Tour } from "./tour";

const tour: Tour = {
  id: "admin-productos",
  version: 1,
  steps: [
    { targets: ["page-header"], title: "Productos", description: "Tu catálogo." },
    { targets: ["col-sku", "product-card"], title: "SKU", description: "La referencia." },
    { targets: ["first-product"], title: "Abre un producto", description: "Pulsa una fila." },
  ],
};

describe("tourStorageKey", () => {
  it("names the tour and its version, so new steps show the tour again", () => {
    expect(tourStorageKey(tour)).toBe("tour:admin-productos:v1");
    expect(tourStorageKey({ ...tour, version: 2 })).toBe("tour:admin-productos:v2");
  });
});

describe("tourSelector", () => {
  it("targets a data-tour attribute", () => {
    expect(tourSelector("col-sku")).toBe('[data-tour="col-sku"]');
  });

  it("targets a section by the id of its heading, so labelled sections need no extra marker", () => {
    expect(tourSelector("section:formats")).toBe('section[aria-labelledby="formats"]');
  });
});

describe("visibleTourSteps", () => {
  it("keeps the steps whose target is on screen, in order", () => {
    const shown = new Set(["page-header", "col-sku", "first-product"]);
    const steps = visibleTourSteps(tour, (name) => (shown.has(name) ? name : null));
    expect(steps.map((step) => [step.element, step.title])).toEqual([
      ["page-header", "Productos"],
      ["col-sku", "SKU"],
      ["first-product", "Abre un producto"],
    ]);
  });

  it("falls back to the next target when the first is hidden (a phone shows cards, not columns)", () => {
    const shown = new Set(["page-header", "product-card"]);
    const steps = visibleTourSteps(tour, (name) => (shown.has(name) ? name : null));
    expect(steps.map((step) => step.element)).toEqual(["page-header", "product-card"]);
  });

  it("skips a step with nothing to point at (an empty list has no rows)", () => {
    const steps = visibleTourSteps(tour, (name) => (name === "page-header" ? name : null));
    expect(steps.map((step) => step.title)).toEqual(["Productos"]);
  });
});
