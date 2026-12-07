import "server-only";
import { sql } from "drizzle-orm";
import type { Database } from "./client";

/**
 * Liveness of the database for the public health check: a trivial query that
 * reads no data, bounded in time. Never throws; the caller only learns yes/no.
 */
export async function pingDatabase(db: Database, timeoutMs = 3_000): Promise<boolean> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<boolean>((resolve) => {
    timer = setTimeout(() => resolve(false), timeoutMs);
  });
  const ping = db.execute(sql`select 1`).then(
    () => true,
    () => false,
  );
  try {
    return await Promise.race([ping, timeout]);
  } finally {
    clearTimeout(timer);
  }
}
