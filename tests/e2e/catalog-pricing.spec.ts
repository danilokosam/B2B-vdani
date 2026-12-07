import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { adminCredentials, approveCustomer, randomNif, registerCustomer, signIn, signOut, type TestCustomer, mainMenu, openSection } from "./support/helpers";

/**
 * Milestone 2 journey: the admin builds a product with a format, a price and a
 * photo; an approved customer sees it with its own price. Serial: each step
 * builds on the previous one.
 */
test.describe.configure({ mode: "serial" });

// Smallest valid PNG (1×1 px), enough to exercise upload and the image route.
const PNG_1PX = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

const run = randomUUID().slice(0, 6).toUpperCase();
const product = { sku: `E2E-${run}`, name: `Chorizo E2E ${run}` };
let customer: TestCustomer;

test.beforeAll(({}, testInfo) => {
  const project = testInfo.project.name;
  product.sku = `E2E-${run}-${project.toUpperCase()}`.slice(0, 40);
  product.name = `Chorizo E2E ${run} ${project}`;
  customer = {
    businessName: `Asadero E2E ${run} ${project}`,
    taxId: randomNif(),
    email: `e2e-catalogo-${run.toLowerCase()}-${project}@test.local`,
    password: `Clave-segura-${run}`,
  };
});

test("an admin creates a product with a format, a photo and a price", async ({ page }) => {
  const admin = adminCredentials();
  await signIn(page, admin.email, admin.password);
  await openSection(page, "Productos");
  await page.getByRole("link", { name: "Nuevo producto" }).click();

  await page.getByLabel("Referencia (SKU)").fill(product.sku.toLowerCase());
  await page.getByLabel("Nombre", { exact: true }).fill(product.name);
  await page.getByLabel("Descripción (opcional)").fill("Chorizo artesanal colombiano.");
  await page.getByLabel("IVA", { exact: true }).selectOption({ label: "IVA 10 %" });
  await page.getByRole("button", { name: "Crear producto" }).click();
  await expect(page.getByRole("heading", { level: 1, name: product.name })).toBeVisible();
  // The SKU was normalized to uppercase on the server.
  await expect(page.getByLabel("Referencia (SKU)")).toHaveValue(product.sku);

  // A weight format with an invalid rule is explained, then fixed.
  const newFormat = page.getByRole("main").locator("form").filter({ has: page.getByRole("button", { name: "Añadir formato" }) });
  await newFormat.getByLabel("Nombre del formato").fill("Kilo");
  await newFormat.getByLabel("Unidad").selectOption({ label: "Kilogramo" });
  await newFormat.getByLabel("Decimales").selectOption({ label: "2 decimales" });
  await newFormat.getByLabel("Cantidad mínima").fill("0,3");
  await newFormat.getByLabel("Incremento").fill("0,25");
  await newFormat.getByRole("button", { name: "Añadir formato" }).click();
  await expect(page.getByText("El mínimo debe ser mayor que cero y múltiplo del incremento.")).toBeVisible();
  // The selects kept the submitted choices after the error.
  await expect(newFormat.getByLabel("Unidad")).toHaveValue("KILOGRAM");
  await expect(newFormat.getByLabel("Decimales")).toHaveValue("2");
  await newFormat.getByLabel("Cantidad mínima").fill("0,5");
  await newFormat.getByRole("button", { name: "Añadir formato" }).click();
  await expect(page.getByText("Formato «Kilo» añadido.")).toBeVisible();
  await expect(page.getByTestId("format-item")).toHaveCount(1);

  await page.getByLabel("Imagen").setInputFiles({ name: "chorizo.png", mimeType: "image/png", buffer: PNG_1PX });
  await page.getByLabel("Texto alternativo (opcional)").fill("Chorizo a la brasa");
  await page.getByRole("button", { name: "Subir imagen" }).click();
  await expect(page.getByText("Imagen «chorizo.png» subida.")).toBeVisible();
  await expect(page.getByRole("img", { name: "Chorizo a la brasa" })).toBeVisible();

  await openSection(page, "Tarifas");
  await page.getByRole("link", { name: "Tarifa general" }).click();
  // The price grid groups formats by product: find this product's group by its SKU.
  const priceInput = page.getByRole("group", { name: new RegExp(product.sku) }).getByLabel(/Kilo/);
  await priceInput.fill("abc");
  await page.getByRole("button", { name: "Guardar precios" }).click();
  await expect(page.getByText("Introduce un precio válido (por ejemplo 12,50).")).toBeVisible();
  await priceInput.fill("12,5");
  await page.getByRole("button", { name: "Guardar precios" }).click();
  await expect(page.getByText("1 precio actualizado.")).toBeVisible();
  await signOut(page);
});

test("a pending customer cannot open the catalog", async ({ page }) => {
  await registerCustomer(page, customer);
  await signIn(page, customer.email, customer.password);
  await expect(page).toHaveURL(/\/cuenta$/);
  const menu = await mainMenu(page);
  await expect(menu.getByRole("link", { name: "Mi cuenta", exact: true })).toBeVisible();
  await expect(menu.getByRole("link", { name: "Catálogo", exact: true })).toHaveCount(0);
  await page.goto("/catalogo");
  await expect(page).toHaveURL(/\/cuenta$/);
  await signOut(page);
});

test("an approved customer sees the product with its own price and photo", async ({ page }) => {
  const admin = adminCredentials();
  await signIn(page, admin.email, admin.password);
  await approveCustomer(page, customer.businessName, "Tarifa general");
  await signOut(page);

  await signIn(page, customer.email, customer.password);
  await openSection(page, "Catálogo");
  await page.getByLabel("Buscar producto").fill(product.name);
  await page.getByRole("button", { name: "Buscar" }).click();

  const main = page.getByRole("main");
  await expect(main.getByRole("link", { name: product.name })).toBeVisible();
  await expect(main.getByTestId("unit-price")).toContainText("12,50 €");
  await expect(main.getByText("13,75 € con IVA (10 %)")).toBeVisible();
  await expect(main.getByText("Mínimo 0,5 kg · de 0,25 en 0,25 kg")).toBeVisible();

  await main.getByRole("link", { name: product.name }).click();
  await expect(page.getByRole("heading", { level: 1, name: product.name })).toBeVisible();
  const photo = page.getByRole("main").getByRole("img", { name: `${product.name} (foto 1)` });
  await expect(photo).toBeVisible();
  // The browser really received the image through the authorized route.
  expect(await photo.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);

  // Downloaded once: the browser keeps it, and a revalidation gets 304 with no body.
  const src = await photo.getAttribute("src");
  if (!src) throw new Error("photo without src");
  const first = await page.request.get(src);
  expect(first.headers()["cache-control"]).toBe("private, max-age=31536000, immutable");
  const etag = first.headers()["etag"];
  expect(etag).toBeTruthy();
  const again = await page.request.get(src, { headers: { "If-None-Match": etag ?? "" } });
  expect(again.status()).toBe(304);
  expect((await again.body()).length).toBe(0);
});

test("the image route refuses anonymous requests", async ({ request }) => {
  const response = await request.get(`/imagenes/productos/${randomUUID()}`);
  expect(response.status()).toBe(401);
});
