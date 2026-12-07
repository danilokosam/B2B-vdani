import { expect, type Locator, type Page } from "@playwright/test";

const NIF_LETTERS = "TRWAGMYFPDXBNJZSQVHLCKE";

export function randomNif(): string {
  const digits = String(Math.floor(Math.random() * 100_000_000)).padStart(8, "0");
  return digits + NIF_LETTERS[Number(digits) % 23];
}

export async function signIn(page: Page, email: string, password: string): Promise<void> {
  await page.goto("/acceso");
  await page.getByLabel("Correo electrónico").fill(email);
  await page.getByLabel("Contraseña").fill(password);
  await page.getByRole("button", { name: "Entrar" }).click();
}

export async function signOut(page: Page): Promise<void> {
  await page.getByRole("button", { name: "Mi sesión" }).click();
  await page.getByRole("button", { name: "Cerrar sesión" }).click();
  await expect(page).toHaveURL(/\/acceso$/);
}

/** Below 1024 px the main menu lives in the "Menú" panel; from 1024 px in the side menu (see AppShell). */
const SIDE_MENU_FROM = 1024;

/** The main menu, opening the side panel first on narrow screens. */
export async function mainMenu(page: Page): Promise<Locator> {
  if ((page.viewportSize()?.width ?? SIDE_MENU_FROM) < SIDE_MENU_FROM) {
    await page.getByRole("button", { name: "Abrir menú" }).click();
  }
  return page.getByRole("navigation", { name: "Principal" });
}

/** Opens a section from the main menu, as a user would. */
export async function openSection(page: Page, label: string): Promise<void> {
  await (await mainMenu(page)).getByRole("link", { name: label, exact: true }).click();
}

export function adminCredentials(): { email: string; password: string } {
  const email = process.env.E2E_ADMIN_EMAIL;
  const password = process.env.E2E_ADMIN_PASSWORD;
  if (!email || !password) throw new Error("E2E admin credentials missing (global setup did not run)");
  return { email, password };
}

export interface TestCustomer {
  businessName: string;
  taxId: string;
  email: string;
  password: string;
}

/** Fills and submits the public registration form. */
export async function registerCustomer(page: Page, customer: TestCustomer): Promise<void> {
  await page.goto("/registro");
  await page.getByLabel("Nombre del negocio").fill(customer.businessName);
  await page.getByLabel("CIF / NIF / NIE").fill(customer.taxId);
  await page.getByLabel("Tipo de negocio").selectOption({ label: "Restaurante" });
  await page.getByLabel("Persona de contacto").fill("Ana Pérez");
  await page.getByLabel("Correo electrónico").fill(customer.email);
  await page.getByLabel("Teléfono").fill("+34 600 000 000");
  const billing = page.getByRole("group", { name: "Dirección de facturación" });
  await billing.getByLabel("Dirección").fill("Calle Mayor 1");
  await billing.getByLabel("Ciudad").fill("Madrid");
  await billing.getByLabel("Código postal").fill("28001");
  await billing.getByLabel("Provincia").fill("Madrid");
  await page.getByLabel("Contraseña").fill(customer.password);
  await page.getByRole("button", { name: "Enviar solicitud" }).click();
  await expect(page).toHaveURL(/\/registro\/enviada$/);
}

/** As a signed-in admin: approves a pending customer with the given price list. */
export async function approveCustomer(page: Page, businessName: string, priceList: string): Promise<void> {
  // Sign-in must finish (session cookie set) before navigating on: any admin page proves it.
  await expect(page).toHaveURL(/\/admin\//);
  await page.goto("/admin/clientes");
  await page.getByLabel("Buscar").fill(businessName);
  await page.getByRole("button", { name: "Filtrar" }).click();
  await page.getByRole("main").getByRole("link", { name: businessName }).first().click();
  await page.getByLabel("Tarifa", { exact: true }).selectOption({ label: priceList });
  await page.getByRole("button", { name: "Aprobar" }).click();
  await expect(page.getByRole("main").getByTestId("customer-status")).toHaveText("Activo");
}
