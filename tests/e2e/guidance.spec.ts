import { expect, test } from "@playwright/test";
import { adminCredentials, mainMenu, signIn } from "./support/helpers";

/**
 * In-app guidance: after signing in, an admin lands on a home screen that
 * explains each section, and every page explains itself behind its "?".
 */
test("the admin lands on the home screen, opens a section and reads its help", async ({ page }) => {
  const admin = adminCredentials();
  await signIn(page, admin.email, admin.password);
  await expect(page).toHaveURL(/\/admin\/inicio$/);
  const main = page.getByRole("main");
  await expect(main.getByRole("heading", { name: "Tu día a día, paso a paso" })).toBeVisible();

  const ordersCard = main.getByRole("link", { name: /Pedidos.*revisarlos y avanzarlos de estado/ });
  await ordersCard.click();
  await expect(page).toHaveURL(/\/admin\/pedidos$/);
  await expect((await mainMenu(page)).getByRole("link", { name: "Pedidos", exact: true })).toHaveAttribute("aria-current", "page");
  await page.keyboard.press("Escape");
  await expect(main.getByText("Todos los pedidos de los clientes, para revisarlos y avanzarlos de estado.")).toBeVisible();

  await main.getByRole("button", { name: "Ayuda: Pedidos" }).click();
  await expect(page.getByRole("dialog")).toContainText("Filtra por número o cliente, estado, fecha de entrega o ruta.");
});

test("an anonymous visitor sees how ordering works and the help on the sign-in page", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Cómo funciona" })).toBeVisible();
  await page.getByRole("link", { name: "Acceder" }).click();
  await page.getByRole("button", { name: "Ayuda: Acceder" }).click();
  await expect(page.getByRole("dialog")).toContainText("Solicitar cuenta");
});

test("cards open their page from anywhere on the card, not only from the title", async ({ page }) => {
  const admin = adminCredentials();
  await signIn(page, admin.email, admin.password);
  await expect(page).toHaveURL(/\/admin\/inicio$/);

  // A step of the working day opens its screen with the right filter.
  await page.getByRole("main").getByRole("link", { name: /Paso 1: Confirma los pedidos/ }).click();
  await expect(page).toHaveURL(/\/admin\/pedidos\?status=PENDING$/);

  // Price lists: click the bottom-right corner of the card, far from its title.
  await page.goto("/admin/tarifas");
  const card = page.getByRole("main").getByRole("listitem").filter({ has: page.getByRole("link", { name: "Tarifa general" }) });
  const box = await card.boundingBox();
  if (!box) throw new Error("price list card not visible");
  // A locator click waits until the card itself receives it (not the page-enter transition).
  await card.click({ position: { x: box.width - 12, y: box.height - 8 } });
  await expect(page).toHaveURL(/\/admin\/tarifas\/[0-9a-f-]{36}$/);
});

test("the side menu groups the sections by how often they are used", async ({ page }) => {
  const admin = adminCredentials();
  await signIn(page, admin.email, admin.password);
  await expect(page).toHaveURL(/\/admin\/inicio$/);
  const menu = await mainMenu(page);
  for (const group of ["Día a día", "Gestión", "Sistema"]) await expect(menu.getByText(group, { exact: true })).toBeAttached();
  await expect(menu.getByRole("link", { name: "Inicio", exact: true })).toHaveAttribute("aria-current", "page");
});

test("the theme button switches to dark and remembers it", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/acceso");
  const html = page.locator("html");
  await expect(html).not.toHaveClass(/\bdark\b/);

  await page.getByRole("button", { name: "Tema de color" }).click();
  await page.getByRole("button", { name: "Oscuro" }).click();
  await expect(html).toHaveClass(/\bdark\b/);
  // Choosing closes the menu.
  await expect(page.getByRole("button", { name: "Oscuro" })).toBeHidden();

  // Applied before the first paint on the next visit.
  await page.reload();
  await expect(html).toHaveClass(/\bdark\b/);

  await page.getByRole("button", { name: "Tema de color" }).click();
  await page.getByRole("button", { name: "Sistema" }).click();
  await expect(html).not.toHaveClass(/\bdark\b/);
});
