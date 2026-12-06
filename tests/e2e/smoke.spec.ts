import { expect, test } from "@playwright/test";

/**
 * Milestone 0 smoke test: the production build serves the Spanish shell.
 * Business journeys (registration, ordering, ...) are added with their milestones.
 */
test("home page renders the Spanish portal shell", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "es");
  await expect(page).toHaveTitle(/Portal mayorista/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Portal mayorista");
});

test("does not advertise the framework in response headers", async ({ request }) => {
  const response = await request.get("/");
  expect(response.ok()).toBe(true);
  expect(response.headers()["x-powered-by"]).toBeUndefined();
});
