import "server-only";
import { getServerEnv } from "@/shared/config/env.server";
import { createDatabase, type Database } from "@/shared/infrastructure/db/client";
import { systemClock, type Clock } from "@/shared/kernel/clock";

/**
 * Composition root (see ADR-0005).
 *
 * The only place where concrete adapters are chosen and wired into use cases.
 * Routes, Server Actions and route handlers obtain use cases from here; they
 * never construct adapters themselves. Business modules add their use cases to
 * `Container` in their own milestone.
 */
export interface Container {
  readonly clock: Clock;
  readonly db: Database;
}

let container: Container | undefined;

export function getContainer(): Container {
  if (!container) {
    const env = getServerEnv();
    // One pool per server instance; serverless instances each hold a small pool.
    const { db } = createDatabase({ url: env.DATABASE_URL, maxConnections: env.DATABASE_POOL_MAX });
    container = { clock: systemClock, db };
  }
  return container;
}
