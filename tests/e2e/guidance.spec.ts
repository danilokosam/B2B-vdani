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
