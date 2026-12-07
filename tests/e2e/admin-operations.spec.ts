import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { adminCredentials, approveCustomer, randomNif, registerCustomer, signIn, signOut, type TestCustomer, openSection } from "./support/helpers";

/**
 * Milestone 4 journey: the admin finds a customer's order, moves it through
 * preparation, sees the consolidated preparation sheet and the route sheet,
 * records what was delivered on a delivery note, issues it, opens its PDF,
 * voids it and starts a new one. A customer cannot reach any of it.
 * Serial: each step builds on the previous.
 */
test.describe.configure({ mode: "serial" });

const run = randomUUID().slice(0, 6).toUpperCase();
const product = { sku: "", name: "" };
let buyer: TestCustomer;
let routeName = "";
let orderNumber = "";
let deliveryDate = "";
let orderPath = "";
let notePath = "";

test.beforeAll(({}, testInfo) => {
  const project = testInfo.project.name;
  product.sku = `OPS-${run}-${project.toUpperCase()}`.slice(0, 40);
  product.name = `Chorizo E2E ${run} ${project}`;
  routeName = `Ruta E2E ${run} ${project}`;
  buyer = {
    businessName: `Asadero E2E ${run} ${project}`,
    taxId: randomNif(),
    email: `e2e-ops-${run.toLowerCase()}-${project}@test.local`,
    password: `Clave-segura-${run}`,
  };
});

const confirmNextDialog = (page: Page) => page.once("dialog", (dialog) => void dialog.accept());

async function signInAsAdmin(page: Page) {
  const admin = adminCredentials();
  await signIn(page, admin.email, admin.password);
  await expect(page).toHaveURL(/\/admin\//);
}

async function changeStatus(page: Page, label: string) {
  await page.getByLabel("Nuevo estado").selectOption({ label });
  await page.getByRole("button", { name: "Cambiar estado", exact: true }).click();
  await expect(page.getByRole("main").getByTestId("order-status").first()).toHaveText(label);
}

test("setup: company data, a product with nominal weight, a route and an approved customer", async ({ page }) => {
  await registerCustomer(page, buyer);
  await signInAsAdmin(page);

  // Delivery notes need the supplier's fiscal data. Filled in only if missing,
  // so a database with real company data is left alone.
  await page.goto("/admin/ajustes");
  const company = page.getByRole("region", { name: "Empresa" });
  // isVisible() does not wait: the form must be on screen before the alert is checked.
  await expect(company.getByLabel("Razón social")).toBeVisible();
  if ((await company.getByText("Faltan datos para emitir albaranes").count()) > 0) {
    await company.getByLabel("Razón social").fill("Embutidos de Prueba S.L.");
    await company.getByLabel("CIF/NIF").fill("B12345674");
    await company.getByLabel("Dirección fiscal").fill("Polígono Sur 4");
    await company.getByLabel("Código postal").fill("28914");
    await company.getByLabel("Municipio").fill("Leganés");
    await company.getByLabel("Provincia").fill("Madrid");
    await company.getByRole("button", { name: "Guardar datos de la empresa" }).click();
    await expect(company.getByText("Datos de la empresa guardados.")).toBeVisible();
    await expect(company.getByText("Faltan datos para emitir albaranes")).toHaveCount(0);
  }

  await page.goto("/admin/productos/nuevo");
  await page.getByLabel("Referencia (SKU)").fill(product.sku);
  await page.getByLabel("Nombre", { exact: true }).fill(product.name);
  await page.getByLabel("IVA", { exact: true }).selectOption({ label: "IVA 10 %" });
  await page.getByRole("button", { name: "Crear producto" }).click();
  await expect(page.getByRole("heading", { level: 1, name: product.name })).toBeVisible();
  const newFormat = page.getByRole("main").locator("form").filter({ has: page.getByRole("button", { name: "Añadir formato" }) });
  await newFormat.getByLabel("Nombre del formato").fill("Paquete");
  await newFormat.getByLabel("Peso nominal en kg (opcional)").fill("0,5");
  await newFormat.getByRole("button", { name: "Añadir formato" }).click();
  await expect(page.getByText("Formato «Paquete» añadido.")).toBeVisible();

  await page.goto("/admin/tarifas");
  await page.getByRole("link", { name: "Tarifa general" }).click();
  await page.getByRole("group", { name: new RegExp(product.sku) }).getByLabel(/Paquete/).fill("4,00");
  await page.getByRole("button", { name: "Guardar precios" }).click();
  await expect(page.getByText("1 precio actualizado.")).toBeVisible();

  await openSection(page, "Rutas");
  const newRoute = page.getByRole("region", { name: "Nueva ruta" });
  await newRoute.getByLabel("Nombre", { exact: true }).fill(routeName);
  await newRoute.getByLabel("Descripción (opcional)").fill("Lunes y jueves");
  await newRoute.getByRole("button", { name: "Crear ruta" }).click();
  await expect(page.getByText(`Ruta «${routeName}» creada.`)).toBeVisible();

  await approveCustomer(page, buyer.businessName, "Tarifa general");
  await page.getByLabel("Ruta de reparto").selectOption({ label: routeName });
  await page.getByRole("button", { name: "Guardar ruta" }).click();
  await expect(page.getByText("Ruta guardada.")).toBeVisible();
  await signOut(page);
});

test("the customer sees the nominal weight and places an order", async ({ page }) => {
  await signIn(page, buyer.email, buyer.password);
  await expect(page).toHaveURL(/\/cuenta$/);
  await page.goto(`/catalogo?q=${encodeURIComponent(product.name)}`);
  const main = page.getByRole("main");
  await expect(main.getByTestId("nominal-weight")).toContainText("≈ 0,5 kg/paq.");
  await main.getByLabel("Cantidad de Paquete").fill("3");
  await main.getByRole("button", { name: "Añadir" }).click();
  await expect(main.getByText("Añadido al carrito.")).toBeVisible();

  await page.goto("/carrito");
  deliveryDate = await page.getByLabel("Fecha de entrega").inputValue();
  expect(deliveryDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  await page.getByRole("button", { name: "Confirmar pedido" }).click();
  await expect(page).toHaveURL(/\/pedidos\/[0-9a-f-]{36}\?nuevo=1$/);
  orderNumber = (await page.getByRole("heading", { level: 1 }).textContent())?.replace("Pedido ", "") ?? "";
  expect(orderNumber).toMatch(/^PED-\d{4}-\d{6}$/);
  await signOut(page);
});

test("the admin finds the order, confirms it and sees it on the preparation and route sheets", async ({ page }) => {
  await signInAsAdmin(page);
  await expect(page).toHaveURL(/\/admin\/inicio$/);
  await page.goto(`/admin/pedidos?q=${orderNumber}`);
  const row = page.getByRole("main").getByTestId("admin-order-row").filter({ hasText: orderNumber });
  await expect(row).toContainText(buyer.businessName);
  await row.getByRole("link", { name: orderNumber }).click();
  await expect(page.getByRole("heading", { level: 1, name: `Pedido ${orderNumber}` })).toBeVisible();
  orderPath = new URL(page.url()).pathname;
  await expect(page.getByRole("article").getByText(routeName)).toBeVisible();
  // Not yet in preparation: no delivery note can be created.
  await expect(page.getByRole("button", { name: "Crear albarán" })).toHaveCount(0);
  await changeStatus(page, "Confirmado");

  await page.goto(`/admin/preparacion?fecha=${deliveryDate}`);
  const line = page.getByRole("main").getByTestId("consolidation-line").filter({ hasText: product.name });
  await expect(line.getByTestId("consolidation-total")).toHaveText("3 paq.");
  const csv = await page.request.get(`/admin/preparacion/csv?fecha=${deliveryDate}`);
  expect(csv.headers()["content-type"]).toContain("text/csv");
  expect(await csv.text()).toContain(`${product.sku};${product.name};Paquete;paq.;3;1;${orderNumber} ${buyer.businessName}: 3`);

  await page.goto(`/admin/reparto?fecha=${deliveryDate}`);
  const group = page.getByRole("main").getByTestId("route-group").filter({ hasText: routeName });
  await expect(group.getByTestId("route-order").filter({ hasText: orderNumber })).toContainText(buyer.businessName);
});

test("the admin records the delivery on a note, issues it, opens the PDF, voids it and starts again", async ({ page }) => {
  await signInAsAdmin(page);
  await page.goto(orderPath);
  await changeStatus(page, "En preparación");
  await page.getByRole("button", { name: "Crear albarán" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Borrador de albarán" })).toBeVisible();
  notePath = new URL(page.url()).pathname;

  const noteLine = page.getByRole("main").getByTestId("note-line").filter({ hasText: product.name });
  await noteLine.getByLabel("Entregado (paq.)").fill("2,5");
  await page.getByRole("button", { name: "Guardar borrador" }).click();
  await expect(noteLine.getByText("Tiene más decimales de los permitidos para este formato.")).toBeVisible();
  await noteLine.getByLabel("Entregado (paq.)").fill("2");
  await noteLine.getByLabel("Peso real (kg)").fill("1,04");
  await page.getByLabel("Observaciones (opcional)").fill("Faltó un paquete");
  await page.getByRole("button", { name: "Guardar borrador" }).click();
  await expect(page.getByText("Borrador guardado.")).toBeVisible();

  await page.getByLabel("Tipo de albarán").selectOption("VALUED");
  confirmNextDialog(page);
  await page.getByRole("button", { name: "Emitir albarán" }).click();
  const heading = page.getByRole("heading", { level: 1 });
  await expect(heading).toHaveText(/^Albarán ALB-\d{4}-\d{6}$/);
  const noteNumber = (await heading.textContent())?.replace("Albarán ", "") ?? "";
  await expect(page.getByRole("main").getByTestId("note-status")).toHaveText("Emitido");
  await expect(noteLine).toContainText("Pedido 3 paq. · Entregado 2 paq. · Peso real 1,04 kg");
  await expect(noteLine).toContainText("4,00 € / paq. · IVA 10 %");
  await expect(page.getByRole("button", { name: "Guardar borrador" })).toHaveCount(0);

  const pdf = await page.request.get(`${notePath}/pdf`);
  expect(pdf.status()).toBe(200);
  expect(pdf.headers()["content-type"]).toBe("application/pdf");
  expect((await pdf.body()).subarray(0, 5).toString("latin1")).toBe("%PDF-");

  await page.getByLabel("Motivo de la anulación").fill("Peso mal anotado");
  confirmNextDialog(page);
  await page.getByRole("button", { name: "Anular albarán" }).click();
  await expect(page.getByRole("main").getByTestId("note-status")).toHaveText("Anulado");
  await expect(page.getByText("Motivo: Peso mal anotado")).toBeVisible();

  // The order was never changed; a new note can be started from it.
  await page.goto(orderPath);
  const notes = page.getByRole("main").getByRole("list", { name: "Albaranes" });
  await expect(notes.getByTestId("order-note").filter({ hasText: noteNumber })).toContainText("Anulado");
  await expect(page.getByRole("main").getByTestId("order-item")).toContainText("3 paq.");
  await page.getByRole("button", { name: "Crear albarán" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Borrador de albarán" })).toBeVisible();
  await expect(page.getByRole("main").getByTestId("note-line").getByLabel("Entregado (paq.)")).toHaveValue("3");
});

test("the admin sees today's figures on the home and the statistics by period", async ({ page }) => {
  await signInAsAdmin(page);
  const glance = page.getByRole("region", { name: "De un vistazo" });
  await expect(glance.getByRole("link", { name: /Pedidos por confirmar/ })).toHaveAttribute("href", "/admin/pedidos?status=PENDING");
  await expect(glance.getByRole("link", { name: /Importe pedido esta semana/ })).toContainText("€");

  await openSection(page, "Estadísticas");
  await expect(page.getByRole("heading", { level: 1, name: "Estadísticas" })).toBeVisible();
  const period = page.getByRole("navigation", { name: "Periodo" });
  await expect(period.getByRole("link", { name: "12 semanas" })).toHaveAttribute("aria-current", "page");
  await period.getByRole("link", { name: "4 semanas" }).click();
  await expect(period.getByRole("link", { name: "4 semanas" })).toHaveAttribute("aria-current", "page");
  // Every block says what it shows, and how the figures are calculated is always on screen.
  await expect(page.getByRole("complementary", { name: "Cómo se calculan estas cifras" })).toContainText("no lo entregado ni lo facturado");
  for (const name of ["Importe pedido por semana", "Ya pedido para las próximas semanas", "Productos más pedidos", "Mejores clientes", "Clientes a los que llamar"]) {
    await expect(page.getByRole("region", { name })).toBeVisible();
  }
});

test("a customer cannot reach the administration pages or the delivery note PDF", async ({ page }) => {
  await signIn(page, buyer.email, buyer.password);
  await expect(page).toHaveURL(/\/cuenta$/);
  await page.goto(orderPath);
  await expect(page).toHaveURL(/\/cuenta$/);
  await page.goto(notePath);
  await expect(page).toHaveURL(/\/cuenta$/);
  await page.goto("/admin/estadisticas");
  await expect(page).toHaveURL(/\/cuenta$/);
  const pdf = await page.request.get(`${notePath}/pdf`);
  expect(pdf.status()).toBe(403);
  const csv = await page.request.get(`/admin/preparacion/csv?fecha=${deliveryDate}`);
  expect(csv.status()).toBe(403);
});
