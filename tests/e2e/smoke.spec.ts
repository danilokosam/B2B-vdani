import { expect, test } from "@playwright/test";

/**
 * Milestone 0 smoke test: the production build serves the Spanish shell.
 * Business journeys (registration, ordering, ...) are added with their milestones.
 */
test("home page renders the Spanish portal shell", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "es");
  await expect(page).toHaveTitle(/Portal mayorista/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Del obrador a tu negocio, sin llamadas ni papeles");
});

test("does not advertise the framework in response headers", async ({ request }) => {
  const response = await request.get("/");
  expect(response.ok()).toBe(true);
  expect(response.headers()["x-powered-by"]).toBeUndefined();
});

test("sends the security headers on every page", async ({ request }) => {
  const headers = (await request.get("/acceso")).headers();
  expect(headers["x-frame-options"]).toBe("DENY");
  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
});

test("the health check reports a reachable database and is never cached", async ({ request }) => {
  const response = await request.get("/salud");
  expect(response.status()).toBe(200);
  expect(await response.json()).toEqual({ status: "ok" });
  expect(response.headers()["cache-control"]).toContain("no-store");
});
