import { expect, test } from "@playwright/test";

/** The public landing page (ADR-0032): what the portal is, for whom, and how to start. */
test("tells a visitor what the portal is, who it is for and how to start", async ({ page }) => {
  await page.goto("/");
  const main = page.getByRole("main");
  await expect(main.getByRole("heading", { level: 1 })).toHaveText("Del obrador a tu negocio, sin llamadas ni papeles");
  for (const name of ["Para quién es", "Cómo funciona", "Todo lo que necesitas para pedir", "Y detrás, un obrador organizado"]) {
    await expect(main.getByRole("heading", { level: 2, name })).toBeVisible();
  }
  for (const audience of ["Restaurantes", "Panaderías", "Tiendas", "Distribuidores"]) {
    await expect(main.getByRole("region", { name: "Para quién es" })).toContainText(audience);
  }
  // Calls to action lead to registration and sign-in.
  await expect(page.getByRole("link", { name: "Solicitar cuenta" }).first()).toHaveAttribute("href", "/registro");
  await expect(page.getByRole("link", { name: "Acceder" })).toHaveAttribute("href", "/acceso");
  await expect(main.getByRole("link", { name: "Ya tengo cuenta" }).first()).toHaveAttribute("href", "/acceso");
  // The animated order is only an illustration, and says so.
  await expect(page.getByTestId("landing-order-card")).toContainText("Ejemplo");
});

test("keeps everything still for visitors who ask for reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const animated = await page.locator("[data-animated]").evaluateAll((elements) =>
    elements.filter((element) => getComputedStyle(element).animationName !== "none").length,
  );
  expect(animated).toBe(0);
  // With motion off, the order card shows its first status, not a blank pill.
  await expect(page.getByTestId("landing-order-card").getByText("Pendiente")).toBeVisible();
});

test("fits a phone screen without sideways scrolling", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto("/");
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBe(0);
});
