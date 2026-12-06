import "server-only";
import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";

export type Database = PostgresJsDatabase<Record<string, never>>;
export type DatabaseTransaction = Parameters<Parameters<Database["transaction"]>[0]>[0];

export interface DatabaseHandle {
  readonly db: Database;
  close(): Promise<void>;
}

export interface DatabaseOptions {
  readonly url: string;
  readonly maxConnections: number;
}

/**
 * Creates a pooled Drizzle client.
 *
 * `prepare: false` is required behind Supabase's transaction-mode pooler
 * (Supavisor), which cannot route named prepared statements across backends.
 */
export function createDatabase({ url, maxConnections }: DatabaseOptions): DatabaseHandle {
  const client = postgres(url, { max: maxConnections, prepare: false });
  return {
    db: drizzle({ client }),
    close: () => client.end({ timeout: 5 }),
  };
}
