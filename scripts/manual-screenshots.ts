/**
 * Takes the screenshots of the page manuals (ADR-0034) from the local demo:
 *   pnpm db:reset && pnpm demo:seed && pnpm dev
 *   pnpm manual:screenshots [http://localhost:3000]
 * Then writes each image's real size into src/app/_components/page-manuals.ts.
 *
 * Local only: it refuses any other address. To show «Crear albarán» and a
 * draft it moves one confirmed demo order to «En preparación» and creates
 * its albarán draft, which is why it must never run against a hosted
 * environment.
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { chromium, type Locator, type Page } from "@playwright/test";
import { PAGE_TOURS } from "../src/app/_components/page-tours";
import { pngSize } from "../src/shared/ui/lib/manual";
import { tourStorageKey } from "../src/shared/ui/lib/tour";

const DEMO_ADMIN = { email: "admin@demo.local", password: "Admin-demo-2026" };
// A demo customer with several orders, one of them still pending.
const DEMO_CUSTOMER = { email: "compras@elfogonpaisa.example", password: "Cliente-demo-2026" };
const OUT = path.join(process.cwd(), "public", "manuales");
const MANUALS_FILE = path.join(process.cwd(), "src", "app", "_components", "page-manuals.ts");
const PADDING = 12;

/** Saves the area covering every given element, plus a small margin. */
async function shoot(page: Page, file: string, parts: readonly Locator[], maxHeight = 640): Promise<void> {
  // Next keeps the previous page hidden in the DOM: only the visible match counts.
  const boxes = await Promise.all(parts.map(async (part) => (await part.filter({ visible: true }).first().boundingBox()) ?? Promise.reject(new Error(`${file}: element not on screen`))));
  const x = Math.max(0, Math.min(...boxes.map((box) => box.x)) - PADDING);
  const y = Math.max(0, Math.min(...boxes.map((box) => box.y)) - PADDING);
  const right = Math.max(...boxes.map((box) => box.x + box.width)) + PADDING;
  const bottom = Math.max(...boxes.map((box) => box.y + box.height)) + PADDING;
  const clip = { x, y, width: Math.round(right - x), height: Math.round(Math.min(bottom - y, maxHeight)) };
  mkdirSync(path.dirname(path.join(OUT, file)), { recursive: true });
  await page.screenshot({ path: path.join(OUT, file), clip });
  process.stdout.write(`saved ${file} (${clip.width}x${clip.height})\n`);
}

async function signIn(page: Page, base: string, user: { email: string; password: string }): Promise<void> {
  await page.goto(`${base}/acceso`);
  await page.getByLabel("Correo electrónico").fill(user.email);
  await page.getByLabel("Contraseña").fill(user.password);
  await page.getByRole("button", { name: "Entrar" }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/acceso"), { timeout: 60_000 });
}

/** Waits for the page and hides what is not part of it (the dev-mode indicator). */
async function settle(page: Page): Promise<void> {
  await page.waitForLoadState("networkidle");
  await page.addStyleTag({ content: "nextjs-portal { display: none !important; }" });
}

async function customerShots(page: Page, base: string): Promise<void> {
  await signIn(page, base, DEMO_CUSTOMER);
  await page.goto(`${base}/pedidos`);
  await settle(page);
  const rows = page.getByTestId("order-row");
  await shoot(page, "pedidos-cliente/lista.png", [rows.nth(0), rows.nth(2)]);

  await rows.filter({ hasText: "Pendiente" }).first().getByRole("link").click();
  await page.waitForURL(/\/pedidos\/[0-9a-f-]+$/);
  await settle(page);
  await shoot(page, "pedidos-cliente/detalle.png", [page.locator('[data-tour="page-header"]'), page.locator('[data-tour="order-summary"]')]);
  await shoot(page, "pedidos-cliente/productos.png", [page.locator('section[aria-labelledby="items"]')]);
  await shoot(page, "pedidos-cliente/acciones.png", [page.locator('[data-tour="order-actions"]')]);
}

async function adminShots(page: Page, base: string): Promise<void> {
  await signIn(page, base, DEMO_ADMIN);
  await page.goto(`${base}/admin/pedidos?status=PENDING`);
  await settle(page);
  await shoot(page, "pedidos-administracion/filtros.png", [page.locator('form[data-tour="filters"]')]);

  await page.goto(`${base}/admin/pedidos`);
  await settle(page);
  const rows = page.getByTestId("admin-order-row");
  await shoot(page, "pedidos-administracion/lista.png", [rows.nth(0), rows.nth(2)]);

  // A fresh order moved to «En preparación», so «Crear albarán» shows: a confirmed one, or else a pending one.
  // Each run uses up one demo order.
  const steps: Record<string, readonly string[]> = { CONFIRMED: ["En preparación"], PENDING: ["Confirmado", "En preparación"] };
  let moves: readonly string[] | null = null;
  for (const [status, next] of Object.entries(steps)) {
    await page.goto(`${base}/admin/pedidos?status=${status}`);
    await settle(page);
    if ((await rows.count()) > 0) {
      moves = next;
      break;
    }
  }
  if (!moves) throw new Error("The demo has no confirmed or pending order left: run pnpm db:reset && pnpm demo:seed.");
  await rows.first().getByRole("link").click();
  await page.waitForURL(/\/admin\/pedidos\/[0-9a-f-]+$/);
  for (const status of moves) {
    await page.getByLabel("Nuevo estado").selectOption({ label: status });
    await page.getByRole("button", { name: "Cambiar estado", exact: true }).click();
    // Done when the history shows the change.
    await page.locator('section[aria-labelledby="history"]').filter({ visible: true }).getByText(status).waitFor({ timeout: 60_000 });
  }
  await page.reload();
  await settle(page);
  await shoot(page, "pedidos-administracion/detalle.png", [page.locator('[data-tour="page-header"]'), page.locator('[data-tour="order-summary"]')]);
  await shoot(page, "pedidos-administracion/cambiar-estado.png", [page.locator('section[aria-labelledby="status"]')]);
  await shoot(page, "pedidos-administracion/productos.png", [page.locator('section[aria-labelledby="items"]')]);
  await shoot(page, "pedidos-administracion/albaranes.png", [page.locator('section[aria-labelledby="notes"]')]);
  await shoot(page, "pedidos-administracion/historial.png", [page.locator('section[aria-labelledby="history"]')]);

  await page.getByRole("button", { name: "Crear albarán", exact: true }).click();
  await page.waitForURL(/\/admin\/albaranes\/[0-9a-f-]+$/);
  await settle(page);
  await shoot(page, "pedidos-administracion/albaran-borrador.png", [page.locator('section[aria-labelledby="delivered"]')]);
}

/** Writes each screenshot's real size into its image(...) entry. */
function updateSizes(): void {
  let source = readFileSync(MANUALS_FILE, "utf8");
  source = source.replace(/image\("([^"]+)", \d+, \d+,/g, (entry, src: string) => {
    const size = pngSize(readFileSync(path.join(process.cwd(), "public", src)));
    return size ? `image("${src}", ${size.width}, ${size.height},` : entry;
  });
  writeFileSync(MANUALS_FILE, source);
}

async function main(): Promise<void> {
  const base = (process.argv[2] ?? "http://localhost:3000").replace(/\/$/, "");
  if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(base)) {
    console.error("Local only: pass a http://localhost address. This script changes demo data.");
    process.exit(2);
  }
  // The date field takes its format from the browser language, not from the page locale.
  const browser = await chromium.launch({ args: ["--lang=es-ES"] });
  const storageState = {
    cookies: [],
    origins: [{ origin: base, localStorage: Object.values(PAGE_TOURS).map((tour) => ({ name: tourStorageKey(tour), value: "seen" })) }],
  };
  try {
    // Tall viewport: every part fits without scrolling, so element positions are page positions.
    const options = { viewport: { width: 1200, height: 2400 }, deviceScaleFactor: 1, colorScheme: "light" as const, locale: "es-ES", timezoneId: "Europe/Madrid", storageState };
    for (const shots of [customerShots, adminShots]) {
      const context = await browser.newContext(options);
      await shots(await context.newPage(), base);
      await context.close();
    }
  } finally {
    await browser.close();
  }
  updateSizes();
}

void main();
