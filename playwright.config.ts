import { existsSync, readFileSync } from "node:fs";
import { defineConfig, devices } from "@playwright/test";
import { PAGE_TOURS } from "./src/app/_components/page-tours";
import { tourStorageKey } from "./src/shared/ui/lib/tour";

const PORT = Number(process.env.E2E_PORT ?? 3100);
const baseURL = process.env.E2E_BASE_URL ?? `http://127.0.0.1:${PORT}`;

/**
 * E2E tests create accounts and data. They run only against the local
 * Supabase: the server is started with `pnpm start` (production mode), and
 * scripts load the environment the same way, so check exactly what they will
 * see and refuse anything that is not loopback. Never run them against a
 * hosted project (ADR-0018, ADR-0022).
 */
if (!process.env.E2E_BASE_URL) {
  // Same precedence as Next.js in production mode: process.env, then these files.
  const files = [".env.production.local", ".env.local", ".env.production", ".env"];
  const valueOf = (key: string): string | undefined => {
    if (process.env[key]) return process.env[key];
    for (const file of files) {
      if (!existsSync(file)) continue;
      const line = readFileSync(file, "utf8")
        .split(/\r?\n/)
        .find((entry) => entry.startsWith(`${key}=`));
      const value = line?.slice(key.length + 1).trim().replace(/^["']|["']$/g, "");
      if (value) return value;
    }
    return undefined;
  };
  const isLoopback = (value: string | undefined) => {
    try {
      return ["127.0.0.1", "localhost", "[::1]"].includes(new URL(value ?? "").hostname);
    } catch {
      return false;
    }
  };
  if (!isLoopback(valueOf("DATABASE_URL")) || !isLoopback(valueOf("SUPABASE_URL"))) {
    throw new Error("E2E tests only run against the local Supabase (DATABASE_URL and SUPABASE_URL must be loopback). Nothing was started.");
  }
}

export default defineConfig({
  testDir: "./tests/e2e",
  globalSetup: "./tests/e2e/support/global-setup.ts",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL,
    // Guided tours start on a first visit; mark them seen so they do not cover
    // the pages other journeys use. tests/e2e/tour.spec.ts starts clean.
    storageState: {
      cookies: [],
      origins: [
        {
          origin: new URL(baseURL).origin,
          localStorage: Object.values(PAGE_TOURS).map((tour) => ({ name: tourStorageKey(tour), value: "seen" })),
        },
      ],
    },
    locale: "es-ES",
    timezoneId: "Europe/Madrid",
    trace: "retain-on-failure",
  },
  // Mobile-first product: every journey runs on a phone and a desktop viewport.
  projects: [
    { name: "mobile-chrome", use: { ...devices["Pixel 7"] } },
    { name: "desktop-chrome", use: { ...devices["Desktop Chrome"] } },
  ],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: `pnpm build && pnpm start --port ${PORT}`,
        url: baseURL,
        reuseExistingServer: !process.env.CI,
        timeout: 300_000,
      },
});
