import { existsSync } from "node:fs";
import { createDatabase, type DatabaseHandle } from "@/shared/infrastructure/db/client";

/** Default: the project's local Supabase database (see supabase/config.jsonc). */
export const DEFAULT_TEST_DATABASE_URL = "postgresql://postgres:postgres@127.0.0.1:55322/postgres";

const LOCAL_HOSTS = new Set(["127.0.0.1", "localhost", "::1", "[::1]"]);

/**
 * Integration tests create and drop objects. They must never touch a shared or
 * production database, so any non-local host is refused outright.
 */
export function getTestDatabaseUrl(): string {
  const url = process.env.TEST_DATABASE_URL ?? DEFAULT_TEST_DATABASE_URL;
  const host = new URL(url).hostname;
  if (!LOCAL_HOSTS.has(host)) {
    throw new Error(`Refusing to run integration tests against non-local database host "${host}".`);
  }
  return url;
}

export function createTestDatabase(maxConnections = 1): DatabaseHandle {
  return createDatabase({ url: getTestDatabaseUrl(), maxConnections });
}

/** Local Supabase API settings for adapter tests, loaded from .env.local (never a remote project). */
export function getTestSupabaseConfig(): { url: string; publishableKey: string; secretKey: string } {
  // Next's env loader skips .env.local when NODE_ENV=test, so load it explicitly.
  // Existing variables (e.g. set by CI) take precedence.
  if (existsSync(".env.local")) process.loadEnvFile(".env.local");
  const url = process.env.SUPABASE_URL;
  const publishableKey = process.env.SUPABASE_PUBLISHABLE_KEY;
  const secretKey = process.env.SUPABASE_SECRET_KEY;
  if (!url || !publishableKey || !secretKey) {
    throw new Error("SUPABASE_URL / SUPABASE_PUBLISHABLE_KEY / SUPABASE_SECRET_KEY missing: see .env.example and `pnpm db:status`.");
  }
  const host = new URL(url).hostname;
  if (!LOCAL_HOSTS.has(host)) {
    throw new Error(`Refusing to run auth adapter tests against non-local Supabase host "${host}".`);
  }
  return { url, publishableKey, secretKey };
}
