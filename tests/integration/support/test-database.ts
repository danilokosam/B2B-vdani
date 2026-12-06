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
