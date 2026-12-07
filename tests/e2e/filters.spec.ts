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
});

for (const { path, empty } of [
  { path: "/admin/preparacion", empty: "No hay nada que preparar para este día." },
  { path: "/admin/reparto", empty: "No hay pedidos para este día." },
]) {
  test(`${path}: with no data «Ver» is disabled until another day is chosen`, async ({ page }) => {
    await page.goto(`${path}?fecha=2091-01-01`);
    const main = page.getByRole("main");
    const view = main.getByRole("button", { name: "Ver", exact: true });
    await expect(main.getByText(empty)).toBeVisible();
    await expect(view).toBeDisabled();
    await expect(main.getByText("Elige otra fecha para ver otro día.")).toBeVisible();

    await main.getByLabel("Fecha de entrega").fill("2091-01-02");
    await expect(view).toBeEnabled();
    // Back to the day already shown: nothing new to see.
    await main.getByLabel("Fecha de entrega").fill("2091-01-01");
    await expect(view).toBeDisabled();

    await main.getByLabel("Fecha de entrega").fill("2091-01-02");
    await view.click();
    await expect(page).toHaveURL(new RegExp(`${path}\\?fecha=2091-01-02`));
    await expect(view).toBeDisabled();
  });
}

test("on the preparation sheet, ticking «pendientes» also enables «Ver»", async ({ page }) => {
  await page.goto("/admin/preparacion?fecha=2091-01-01");
  const main = page.getByRole("main");
  await expect(main.getByRole("button", { name: "Ver", exact: true })).toBeDisabled();
  await main.getByLabel("Incluir pedidos pendientes de confirmar").check();
  await expect(main.getByRole("button", { name: "Ver", exact: true })).toBeEnabled();
});

test("the customer list explains what each status means", async ({ page }) => {
  await page.goto("/admin/clientes");
  const legend = page.getByRole("region", { name: "Qué significa cada estado" });
  for (const status of ["Pendiente", "Activo", "Rechazado", "Desactivado"]) await expect(legend).toContainText(status);
  await expect(legend).toContainText("puede hacer pedidos");
});
