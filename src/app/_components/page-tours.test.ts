import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { PAGE_HELP } from "./page-help";
import { PAGE_TOURS, tourFor } from "./page-tours";

/** Routes whose page shows the standard header with help (helpFor), i.e. every signed-in screen. */
function routesWithHelp(dir = path.join(process.cwd(), "src", "app")): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return entry.name.startsWith("_") ? [] : routesWithHelp(full);
    if (entry.name !== "page.tsx") return [];
    return [...readFileSync(full, "utf8").matchAll(/helpFor\("([^"]+)"\)/g)].map((match) => match[1] ?? "");
  });
}

describe("page tours", () => {
  it("cover every signed-in screen", () => {
    const routes = [...new Set(routesWithHelp())];
    expect(routes.length).toBeGreaterThan(20);
    expect(routes.filter((route) => !(route in PAGE_TOURS))).toEqual([]);
  });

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

/** Every data-tour marker and labelled section in the source, as tour target names. */
function markersInSource(dir = path.join(process.cwd(), "src")): Set<string> {
  const names = new Set<string>();
  const walk = (current: string): void => {
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith(".tsx")) {
        const text = readFileSync(full, "utf8");
        for (const match of text.matchAll(/data-tour[=:]\s*"([^"]+)"/g)) names.add(match[1] ?? "");
        // data-tour={index === 0 ? "name" : undefined}
        for (const match of text.matchAll(/data-tour=\{[^}]*?"([^"]+)"/g)) names.add(match[1] ?? "");
        for (const match of text.matchAll(/tour="([^"]+)"/g)) names.add(match[1] ?? "");
        for (const match of text.matchAll(/aria-labelledby="([^"]+)"/g)) names.add(`section:${match[1] ?? ""}`);
      }
    }
  };
  walk(dir);
  return names;
}

describe("tour targets", () => {
  it("exist in the pages, so no step silently disappears because of a typo", () => {
    const markers = markersInSource();
    const missing = Object.entries(PAGE_TOURS).flatMap(([route, tour]) =>
      tour.steps.flatMap((step) => step.targets.filter((target) => !markers.has(target)).map((target) => `${route}: ${target}`)),
    );
    expect(missing).toEqual([]);
  });
});
