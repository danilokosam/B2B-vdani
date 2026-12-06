import { readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { PAGE_HELP } from "./page-help";

const APP_DIR = path.join(process.cwd(), "src", "app");

/** Every `page.tsx` under src/app as its route ("/admin/pedidos/[id]"), skipping private folders. */
function pageRoutes(dir = APP_DIR): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (entry.isDirectory()) return entry.name.startsWith("_") ? [] : pageRoutes(path.join(dir, entry.name));
    if (entry.name !== "page.tsx") return [];
    const route = path.relative(APP_DIR, dir).split(path.sep).join("/");
    return [`/${route}`.replace(/\/$/, "") || "/"];
  });
}

describe("page help", () => {
  it("covers every page, so each screen explains itself (and the user manual can reuse it)", () => {
    const routes = pageRoutes();
    expect(routes.length).toBeGreaterThan(20);
    expect(routes.filter((route) => !(route in PAGE_HELP))).toEqual([]);
  });

  it("has no entries for pages that no longer exist", () => {
    const routes = new Set(pageRoutes());
    expect(Object.keys(PAGE_HELP).filter((route) => !routes.has(route))).toEqual([]);
  });

  it("keeps the on-screen help short: one-sentence summary, at most four short tips", () => {
    for (const [route, help] of Object.entries(PAGE_HELP)) {
      expect(help.summary.length, route).toBeLessThanOrEqual(140);
      expect(help.tips.length, route).toBeLessThanOrEqual(4);
      for (const tip of help.tips) expect(tip.length, `${route}: ${tip}`).toBeLessThanOrEqual(160);
    }
  });
});
