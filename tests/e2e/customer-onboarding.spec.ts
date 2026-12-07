import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { adminCredentials, randomNif, signIn, signOut, openSection } from "./support/helpers";

/**
 * Milestone 1 journeys: registration → admin approval → customer login →
 * profile edit, plus authorization boundaries. Serial: each step builds on the last.
 */
test.describe.configure({ mode: "serial" });

const run = randomUUID().slice(0, 6);
const customer = {
  businessName: `Restaurante E2E ${run}`,
  taxId: randomNif(),
  email: `e2e-cliente-${run}@test.local`,
  password: `Clave-segura-${run}`,
};

test("a visitor applies for a B2B account", async ({ page }, testInfo) => {
  // Each browser project registers its own customer.
  customer.businessName += ` ${testInfo.project.name}`;
  customer.email = customer.email.replace("@", `-${testInfo.project.name}@`);
  customer.taxId = randomNif();

  await page.goto("/registro");
  await expect(page.getByRole("heading", { level: 1, name: "Solicitar cuenta de cliente" })).toBeVisible();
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
  await expect(page.getByRole("heading", { name: "Solicitud enviada" })).toBeVisible();
});

test("the registration form explains invalid data in Spanish", async ({ page }) => {
  await page.goto("/registro");
  await page.getByLabel("Nombre del negocio").fill("Negocio");
  await page.getByLabel("CIF / NIF / NIE").fill("B12345675");
  await page.getByLabel("Tipo de negocio").selectOption({ label: "Panadería / pastelería" });
  await page.getByRole("button", { name: "Enviar solicitud" }).click();
  await expect(page.getByText("El CIF/NIF/NIE no es válido")).toBeVisible();
  // Entered values (selects included) are kept after a failed submission.
  await expect(page.getByLabel("Tipo de negocio")).toHaveValue("BAKERY");
  await expect(page.getByLabel("Nombre del negocio")).toHaveValue("Negocio");
});

test("a pending customer can sign in but only sees the pending status", async ({ page }) => {
  await signIn(page, customer.email, customer.password);
  await expect(page).toHaveURL(/\/cuenta$/);
  await expect(page.getByText("Tu solicitud está pendiente de aprobación")).toBeVisible();

  await page.goto("/admin/clientes");
  await expect(page).toHaveURL(/\/cuenta$/);
  await signOut(page);
});

test("wrong credentials show a generic error", async ({ page }) => {
  await signIn(page, customer.email, "contraseña-incorrecta");
  await expect(page.getByText("Correo o contraseña incorrectos")).toBeVisible();
});

test("an administrator approves the application with a price list", async ({ page }) => {
  const admin = adminCredentials();
  await signIn(page, admin.email, admin.password);
  await expect(page).toHaveURL(/\/admin\/inicio$/);
  await openSection(page, "Clientes");

  await page.getByLabel("Buscar").fill(customer.businessName);
  await page.getByRole("button", { name: "Filtrar" }).click();
  await page.getByRole("link", { name: customer.businessName }).click();

  await expect(page.getByRole("heading", { level: 1, name: customer.businessName })).toBeVisible();
  await expect(page.getByRole("main").getByTestId("customer-status")).toHaveText("Pendiente");
  await page.getByLabel("Tarifa").selectOption({ label: "Tarifa general" });
  await page.getByRole("button", { name: "Aprobar" }).click();
  await expect(page.getByRole("main").getByTestId("customer-status")).toHaveText("Activo");
  await signOut(page);
});

test("the administrator sees the registration and approval e-mails in the log", async ({ page }) => {
  const admin = adminCredentials();
  await signIn(page, admin.email, admin.password);
  await openSection(page, "Correos");
  await expect(page.getByRole("heading", { level: 1, name: "Correos enviados" })).toBeVisible();
  // E2E runs without an e-mail provider: entries are logged as not sent (ADR-0022).
  await expect(page.getByText("El envío de correos está desactivado")).toBeVisible();
  const rows = page.getByTestId("notification-row").filter({ hasText: `Para ${customer.email}` });
  await expect(rows.filter({ hasText: "Cuenta aprobada" })).toHaveCount(1);
  await expect(rows.filter({ hasText: "Solicitud recibida (al cliente)" })).toHaveCount(1);
  await expect(rows.first().getByText("No enviado")).toBeVisible();
  await signOut(page);
});

test("the approved customer signs in and updates its profile", async ({ page }) => {
  await signIn(page, customer.email, customer.password);
  await expect(page.getByText("Tu cuenta está activa")).toBeVisible();

  await openSection(page, "Mi perfil");
  await expect(page.getByRole("heading", { level: 1, name: "Mi perfil" })).toBeVisible();
  // Business data is visible but not editable by the customer.
  await expect(page.getByText(customer.taxId)).toBeVisible();
  await page.getByLabel("Teléfono").fill("+34 611 222 333");
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(page.getByText("Perfil actualizado")).toBeVisible();

  await page.reload();
  await expect(page.getByLabel("Teléfono")).toHaveValue("+34 611 222 333");
});

test("anonymous visitors are sent to sign in", async ({ page }) => {
  await page.goto("/cuenta");
  await expect(page).toHaveURL(/\/acceso$/);
  await page.goto("/admin/clientes");
  await expect(page).toHaveURL(/\/acceso$/);
});
