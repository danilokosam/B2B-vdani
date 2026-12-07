import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { adminCredentials, approveCustomer, randomNif, registerCustomer, signIn, signOut } from "./support/helpers";

/**
 * Page manuals (ADR-0034): the order screens offer a «Manual» that opens in
 * a window with its contents and screenshots, and downloads as a PDF. The
 * administration manual is for admins only.
 */

/** Opens the manual of the current page and checks it is the expected one. */
async function openManual(page: Page, title: string) {
  await page.getByRole("main").getByRole("button", { name: "Manual", exact: true }).click();
  const manual = page.getByRole("dialog", { name: `Manual: ${title}` });
  await expect(manual).toBeVisible();
  return manual;
}

test("the admin reads the orders manual in the app and downloads it as a PDF", async ({ page, isMobile }) => {
  const admin = adminCredentials();
  await signIn(page, admin.email, admin.password);
  await expect(page).toHaveURL(/\/admin\/inicio$/);
  await page.goto("/admin/pedidos");

  const manual = await openManual(page, "Pedidos");
  // Every section is listed, and each one is reachable from the contents.
  await manual.getByRole("button", { name: /Crear y emitir el albarán/ }).first().click();
  await expect(manual.getByRole("heading", { name: /Crear y emitir el albarán/ })).toBeInViewport();
  await expect(manual.getByRole("img", { name: /Sección Albaranes del pedido/ })).toBeVisible();

  if (!isMobile) {
    // The last section is short: its heading never reaches the top, yet it is the one highlighted.
    const contents = manual.getByRole("navigation", { name: "Contenido del manual" });
    const questions = contents.getByRole("button", { name: /Preguntas frecuentes/ });
    await questions.click();
    await expect(questions).toHaveAttribute("aria-current", "true");
    await page.waitForTimeout(1500); // after the scroll has ended
    await expect(questions).toHaveAttribute("aria-current", "true");
    await expect(contents.getByRole("button", { name: /El historial/ })).not.toHaveAttribute("aria-current");
  }

  const [download] = await Promise.all([page.waitForEvent("download"), manual.getByRole("link", { name: "Descargar PDF" }).click()]);
  expect(download.suggestedFilename()).toBe("manual-pedidos-administracion.pdf");

  await page.keyboard.press("Escape");
  await expect(manual).toBeHidden();
});

test("a customer has their own orders manual, and only that one", async ({ page }) => {
  const run = randomUUID().slice(0, 8);
  const customer = { businessName: `Bar Manual ${run}`, taxId: randomNif(), email: `manual-${run}@example.com`, password: "Prueba-manual-2026" };
  await registerCustomer(page, customer);
  const admin = adminCredentials();
  await signIn(page, admin.email, admin.password);
  await approveCustomer(page, customer.businessName, "Tarifa general");
  await signOut(page);

  await signIn(page, customer.email, customer.password);
  // Sign-in must finish (session cookie set) before opening another page.
  await expect(page).toHaveURL(/\/cuenta$/);
  await page.goto("/pedidos");
  const manual = await openManual(page, "Mis pedidos");
  await expect(manual.getByRole("heading", { name: /Cancelar un pedido/ })).toBeAttached();
  await expect(manual.getByText("Puedes cancelar un pedido tú mismo solo mientras esté «Pendiente».", { exact: false })).toBeAttached();

  const own = await page.request.get("/manuales/pedidos-cliente");
  expect(own.status()).toBe(200);
  expect(own.headers()["content-type"]).toBe("application/pdf");
  // The administration manual describes screens a customer does not have.
  expect((await page.request.get("/manuales/pedidos-administracion")).status()).toBe(404);
});

test("nobody downloads a manual without signing in", async ({ request }) => {
  expect((await request.get("/manuales/pedidos-cliente")).status()).toBe(401);
  expect((await request.get("/manuales/no-existe")).status()).toBe(404);
});
