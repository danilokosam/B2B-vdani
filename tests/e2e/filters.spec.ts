import { expect, test } from "@playwright/test";
import { adminCredentials, signIn } from "./support/helpers";

/** «Limpiar filtros» on every filtered list, the CSV button without data, and the customer status legend. */
test.beforeEach(async ({ page }) => {
  const admin = adminCredentials();
  await signIn(page, admin.email, admin.password);
  await expect(page).toHaveURL(/\/admin\//);
});

test("«Limpiar filtros» appears only with a filter on, and takes the list back to no filters", async ({ page }) => {
  const main = page.getByRole("main");
  await page.goto("/admin/pedidos");
  await expect(main.getByRole("link", { name: "Limpiar filtros" })).toHaveCount(0);

  await page.goto("/admin/pedidos?q=nadie-se-llama-asi&status=PENDING");
  await main.getByRole("link", { name: "Limpiar filtros" }).click();
  await expect(page).toHaveURL(/\/admin\/pedidos$/);
  await expect(main.getByLabel("Buscar")).toHaveValue("");
  await expect(main.getByRole("link", { name: "Limpiar filtros" })).toHaveCount(0);

  for (const url of ["/admin/clientes?q=x", "/admin/productos?q=x", "/admin/correos?status=FAILED", "/admin/preparacion?fecha=2091-01-01", "/admin/reparto?fecha=2091-01-01"]) {
    await page.goto(url);
    await expect(main.getByRole("link", { name: "Limpiar filtros" }), url).toHaveAttribute("href", new URL(url, "http://x").pathname);
  }
});

test("with nothing to prepare, the CSV cannot be downloaded and says why", async ({ page }) => {
  await page.goto("/admin/preparacion?fecha=2091-01-01");
  const main = page.getByRole("main");
  await expect(main.getByText("No hay nada que preparar para este día.")).toBeVisible();
  await expect(main.getByRole("link", { name: "Descargar CSV" })).toHaveCount(0);
  await expect(main.getByRole("button", { name: "Descargar CSV" })).toBeDisabled();
  await expect(main.getByText("No hay nada que descargar para este día.")).toBeVisible();
  // «Ver» stays available to choose another day.
  await expect(main.getByRole("button", { name: "Ver", exact: true })).toBeEnabled();
});

test("the customer list explains what each status means", async ({ page }) => {
  await page.goto("/admin/clientes");
  const legend = page.getByRole("region", { name: "Qué significa cada estado" });
  for (const status of ["Pendiente", "Activo", "Rechazado", "Desactivado"]) await expect(legend).toContainText(status);
  await expect(legend).toContainText("puede hacer pedidos");
});
