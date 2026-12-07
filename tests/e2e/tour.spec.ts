import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { adminCredentials, openSection, signIn } from "./support/helpers";
import { toursSeen } from "./support/tours";

/**
 * Guided tour of the products page (ADR-0029): it starts on the first visit,
 * walks through every part of the page, is not shown again, and can be
 * replayed from "Ver recorrido". Each test starts with only the tours it
 * checks unseen; the others would cover the pages it walks through.
 */

/** The list needs at least one product, or the column steps have nothing to point at. */
async function ensureAProduct(page: Page): Promise<void> {
  const run = randomUUID().slice(0, 6).toUpperCase();
  await page.goto("/admin/productos/nuevo");
  await page.getByLabel("Referencia (SKU)").fill(`TOUR-${run}`);
  await page.getByLabel("Nombre", { exact: true }).fill(`Chorizo recorrido ${run}`);
  await page.getByLabel("IVA", { exact: true }).selectOption({ label: "IVA 10 %" });
  await page.getByRole("button", { name: "Crear producto" }).click();
  await expect(page.getByRole("heading", { level: 1, name: `Chorizo recorrido ${run}` })).toBeVisible();
}

test.describe("products page", () => {
  test.use({ storageState: async ({ baseURL }, provide) => provide(toursSeen(baseURL ?? "", ["admin-productos"])) });

  test("the products page walks a first-time admin through its parts", async ({ page }) => {
    const admin = adminCredentials();
    await signIn(page, admin.email, admin.password);
    await expect(page).toHaveURL(/\/admin\/inicio$/);
    await ensureAProduct(page);
    await openSection(page, "Productos");

    const tour = page.getByRole("dialog", { name: "Productos" });
    await expect(tour).toBeVisible();
    await expect(tour).toContainText("1 de");

    const titles: string[] = [];
    const step = page.locator(".driver-popover");
    for (let i = 0; i < 12; i += 1) {
      titles.push((await step.locator(".driver-popover-title").textContent()) ?? "");
      const done = step.getByRole("button", { name: "Terminar" });
      if (await done.isVisible()) {
        await done.click();
        break;
      }
      await step.getByRole("button", { name: "Siguiente" }).click();
      await expect(step.locator(".driver-popover-title")).not.toHaveText(titles.at(-1) ?? "");
    }
    expect(titles).toEqual(expect.arrayContaining(["Productos", "Nuevo producto", "SKU", "Formatos", "IVA", "Estado"]));
    await expect(step).toHaveCount(0);

    // Seen once: a new visit does not start it again.
    await page.reload();
    await expect(page.getByRole("heading", { level: 1, name: "Productos" })).toBeVisible();
    await expect(step).toHaveCount(0);

    // It can be replayed at any time, and Esc leaves it.
    await page.getByRole("button", { name: "Ver recorrido" }).click();
    await expect(page.getByRole("dialog", { name: "Productos" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(step).toHaveCount(0);
  });

  test("each column of the product list explains its term", async ({ page, isMobile }) => {
    test.skip(isMobile, "phones show cards, without table columns");
    const admin = adminCredentials();
    await signIn(page, admin.email, admin.password);
    await expect(page).toHaveURL(/\/admin\/inicio$/);
    await ensureAProduct(page);
    // Seen already: only the column help is under test here.
    await page.evaluate(() => localStorage.setItem("tour:admin-productos:v1", "seen"));
    await openSection(page, "Productos");

    const main = page.getByRole("main");
    await main.getByRole("button", { name: "Ayuda: SKU" }).click();
    await expect(page.getByRole("dialog", { name: "SKU" })).toContainText("referencia interna");
    await page.keyboard.press("Escape");
    await main.getByRole("button", { name: "Ayuda: Formatos" }).click();
    await expect(page.getByRole("dialog", { name: "Formatos" })).toContainText("cantidad mínima");
  });
});

test.describe("every screen", () => {
  test.use({ storageState: async ({ baseURL }, provide) => provide(toursSeen(baseURL ?? "", ["admin-inicio", "admin-ajustes", "admin-pedidos"])) });

  test("every screen offers its own tour, started once on the first visit", async ({ page }) => {
    const admin = adminCredentials();
    await signIn(page, admin.email, admin.password);
    await expect(page).toHaveURL(/\/admin\/inicio$/);

    // The home screen starts its tour; Esc leaves it.
    await expect(page.getByRole("dialog", { name: "Inicio" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.locator(".driver-popover")).toHaveCount(0);

    // Another section starts its own tour the first time it is opened...
    await openSection(page, "Ajustes");
    await expect(page.getByRole("dialog", { name: "Ajustes" })).toBeVisible();
    await page.keyboard.press("Escape");

    // ...and only the first time; «Ver recorrido» brings it back.
    await openSection(page, "Pedidos");
    await expect(page.getByRole("dialog", { name: "Pedidos" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.locator(".driver-popover")).toHaveCount(0);
    await openSection(page, "Ajustes");
    await expect(page.getByRole("heading", { level: 1, name: "Ajustes" })).toBeVisible();
    await expect(page.locator(".driver-popover")).toHaveCount(0);
    await page.getByRole("button", { name: "Ver recorrido" }).click();
    await expect(page.getByRole("dialog", { name: "Ajustes" })).toBeVisible();
  });
});
