import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { adminCredentials, approveCustomer, randomNif, registerCustomer, signIn, signOut, type TestCustomer } from "./support/helpers";

/**
 * Milestone 3 journey: an approved customer fills the cart, places an order
 * priced on the server, finds it in the history, repeats it and cancels it.
 * Another customer cannot open it. Serial: each step builds on the previous.
 */
test.describe.configure({ mode: "serial" });

const run = randomUUID().slice(0, 6).toUpperCase();
const product = { sku: "", name: "" };
let buyer: TestCustomer;
let outsider: TestCustomer;
let orderUrl = "";
let orderNumber = "";

const newCustomer = (role: string, project: string): TestCustomer => ({
  businessName: `${role} E2E ${run} ${project}`,
  taxId: randomNif(),
  email: `e2e-${role.toLowerCase()}-${run.toLowerCase()}-${project}@test.local`,
  password: `Clave-segura-${run}`,
});

test.beforeAll(({}, testInfo) => {
  const project = testInfo.project.name;
  product.sku = `PED-${run}-${project.toUpperCase()}`.slice(0, 40);
  product.name = `Arepa E2E ${run} ${project}`;
  buyer = newCustomer("Comprador", project);
  outsider = newCustomer("Ajeno", project);
});

async function confirmNextDialog(page: Page) {
  page.once("dialog", (dialog) => void dialog.accept());
}

test("setup: an admin offers a product and approves two customers", async ({ page }) => {
  await registerCustomer(page, buyer);
  await registerCustomer(page, outsider);

  const admin = adminCredentials();
  await signIn(page, admin.email, admin.password);
  await expect(page).toHaveURL(/\/admin\/inicio$/);
  await page.goto("/admin/productos/nuevo");
  await page.getByLabel("Referencia (SKU)").fill(product.sku);
  await page.getByLabel("Nombre", { exact: true }).fill(product.name);
  await page.getByLabel("IVA").selectOption({ label: "IVA 10 %" });
  await page.getByRole("button", { name: "Crear producto" }).click();
  await expect(page.getByRole("heading", { level: 1, name: product.name })).toBeVisible();

  // Default rule: packages, whole units, minimum 1, increment 1.
  const newFormat = page.getByRole("main").locator("form").filter({ has: page.getByRole("button", { name: "Añadir formato" }) });
  await newFormat.getByLabel("Nombre del formato").fill("Paquete 5");
  await newFormat.getByRole("button", { name: "Añadir formato" }).click();
  await expect(page.getByText("Formato «Paquete 5» añadido.")).toBeVisible();

  await page.goto("/admin/tarifas");
  await page.getByRole("link", { name: "Tarifa general" }).click();
  await page.getByRole("group", { name: new RegExp(product.sku) }).getByLabel(/Paquete 5/).fill("4,50");
  await page.getByRole("button", { name: "Guardar precios" }).click();
  await expect(page.getByText("1 precio actualizado.")).toBeVisible();

  await approveCustomer(page, buyer.businessName, "Tarifa general");
  await approveCustomer(page, outsider.businessName, "Tarifa general");

  // Delivery rules are editable by the business; a far-future blackout date does not affect the journey.
  await page.getByRole("navigation", { name: "Principal" }).getByRole("link", { name: "Ajustes" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Ajustes" })).toBeVisible();
  await expect(page.getByLabel("Lunes")).toBeVisible();
  const blackout = test.info().project.name === "mobile-chrome" ? "2099-12-24" : "2099-12-23";
  await page.getByLabel("Fecha sin reparto").fill(blackout);
  // Per-project reason: the other viewport blocks its own date in parallel.
  const reason = `Prueba E2E ${test.info().project.name}`;
  await page.getByLabel("Motivo (opcional)").fill(reason);
  await page.getByRole("button", { name: "Bloquear fecha" }).click();
  await expect(page.getByText(`Fecha ${blackout} bloqueada.`)).toBeVisible();
  const row = page.getByRole("listitem").filter({ hasText: reason });
  await row.getByRole("button", { name: "Desbloquear" }).click();
  // The row (and its button) disappears once the date is unblocked.
  await expect(row).toHaveCount(0);
  await signOut(page);
});

test("a customer fills the cart and places an order priced on the server", async ({ page }) => {
  await signIn(page, buyer.email, buyer.password);
  await expect(page).toHaveURL(/\/cuenta$/);
  await page.getByRole("link", { name: "Catálogo", exact: true }).click();
  await page.getByLabel("Buscar producto").fill(product.name);
  await page.getByRole("button", { name: "Buscar" }).click();

  const main = page.getByRole("main");
  const quantity = main.getByLabel("Cantidad de Paquete 5");
  await quantity.fill("0");
  await main.getByRole("button", { name: "Añadir" }).click();
  await expect(main.getByText("Es menos que la cantidad mínima de este formato.")).toBeVisible();
  await quantity.fill("3");
  await main.getByRole("button", { name: "Añadir" }).click();
  await expect(main.getByText("Añadido al carrito.")).toBeVisible();

  await page.getByRole("link", { name: "Carrito", exact: true }).click();
  const line = page.getByRole("main").getByTestId("cart-line").filter({ hasText: product.name });
  await expect(line.getByTestId("line-net")).toHaveText("13,50 €");
  await expect(page.getByRole("main").getByTestId("order-total")).toHaveText("14,85 €");

  await line.getByLabel(/Cantidad de/).fill("2");
  await line.getByRole("button", { name: "Actualizar" }).click();
  await expect(line.getByTestId("line-net")).toHaveText("9,00 €");
  await expect(page.getByRole("main").getByTestId("order-total")).toHaveText("9,90 €");

  await expect(page.getByLabel("Fecha de entrega")).not.toHaveValue("");
  await page.getByLabel("Observaciones (opcional)").fill("Entregar antes de las 10");
  await page.getByRole("button", { name: "Confirmar pedido" }).click();

  await expect(page).toHaveURL(/\/pedidos\/[0-9a-f-]{36}\?nuevo=1$/);
  await expect(page.getByText("Pedido enviado")).toBeVisible();
  const heading = page.getByRole("heading", { level: 1 });
  await expect(heading).toHaveText(/^Pedido PED-\d{4}-\d{6}$/);
  orderNumber = (await heading.textContent())?.replace("Pedido ", "") ?? "";
  orderUrl = new URL(page.url()).pathname;
  await expect(page.getByRole("main").getByTestId("order-status")).toHaveText("Pendiente");
  await expect(page.getByRole("main").getByTestId("order-total")).toHaveText("9,90 €");
  await expect(page.getByText("Entregar antes de las 10")).toBeVisible();

  // The cart was emptied by the same transaction.
  await page.getByRole("link", { name: "Carrito", exact: true }).click();
  await expect(page.getByText("Tu carrito está vacío.")).toBeVisible();
});

test("the customer finds the order, repeats it and cancels it", async ({ page }) => {
  await signIn(page, buyer.email, buyer.password);
  await expect(page).toHaveURL(/\/cuenta$/);
  await page.getByRole("navigation", { name: "Principal" }).getByRole("link", { name: "Mis pedidos" }).click();
  await page.getByRole("main").getByRole("link", { name: orderNumber }).click();
  await expect(page.getByRole("heading", { level: 1, name: `Pedido ${orderNumber}` })).toBeVisible();

  await page.getByRole("button", { name: "Repetir pedido" }).click();
  await expect(page.getByText("1 producto añadido al carrito.")).toBeVisible();

  await page.getByLabel("Motivo de la cancelación (opcional)").fill("Me equivoqué de fecha");
  await confirmNextDialog(page);
  await page.getByRole("button", { name: "Cancelar pedido" }).click();
  await expect(page.getByRole("main").getByTestId("order-status")).toHaveText("Cancelado");
  await expect(page.getByText("Me equivoqué de fecha")).toBeVisible();
  await expect(page.getByRole("button", { name: "Cancelar pedido" })).toHaveCount(0);

  // The repeated items are in the cart with today's prices.
  await page.getByRole("link", { name: "Carrito", exact: true }).click();
  const line = page.getByRole("main").getByTestId("cart-line").filter({ hasText: product.name });
  await expect(line.getByTestId("line-net")).toHaveText("9,00 €");
  await signOut(page);
});

test("another customer cannot open the order", async ({ page }) => {
  await signIn(page, outsider.email, outsider.password);
  await expect(page).toHaveURL(/\/cuenta$/);
  await page.goto(orderUrl);
  await expect(page.getByRole("heading", { name: "Página no encontrada" })).toBeVisible();
  await expect(page.getByText(orderNumber)).toHaveCount(0);
});

test("the admin sees the order on the customer's page", async ({ page }) => {
  const admin = adminCredentials();
  await signIn(page, admin.email, admin.password);
  await expect(page).toHaveURL(/\/admin\/inicio$/);
  await page.getByRole("navigation", { name: "Principal" }).getByRole("link", { name: "Clientes" }).click();
  await page.getByLabel("Buscar").fill(buyer.businessName);
  await page.getByRole("button", { name: "Filtrar" }).click();
  await page.getByRole("main").getByRole("link", { name: buyer.businessName }).first().click();
  const orders = page.getByRole("main").getByRole("list", { name: "Pedidos" });
  await expect(orders.getByText(orderNumber)).toBeVisible();
  await expect(orders.getByTestId("order-status")).toHaveText("Cancelado");
});
