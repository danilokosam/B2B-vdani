import "server-only";
import { sql } from "drizzle-orm";
import type { Database, DatabaseTransaction } from "./client";

/**
 * Row Level Security execution context. See ADR-0004 and SECURITY.md.
 *
 * The application connects with a privileged database role, so RLS would not
 * apply by default. Work done on behalf of a signed-in user therefore runs in a
 * transaction that switches to Supabase's `authenticated` role and publishes the
 * user's JWT claims, so `auth.uid()` and every RLS policy apply.
 *
 * Both settings are transaction-local (`set_config(..., true)` for the claims and the role),
 * so they are discarded on commit or rollback and cannot leak to the next
 * request that reuses the pooled connection.
 */
export interface UserContext {
  /** Supabase Auth user id (auth.users.id). */
  readonly userId: string;
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function withUserContext<T>(
  db: Database,
  context: UserContext,
  work: (tx: DatabaseTransaction) => Promise<T>,
): Promise<T> {
  // Defence in depth: the id is bound as a parameter anyway, but a malformed id
  // indicates a bug upstream and must never reach the database.
  if (!UUID_PATTERN.test(context.userId)) {
    throw new Error("Invalid user id for RLS context");
  }
  const claims = JSON.stringify({ sub: context.userId, role: "authenticated" });

  return db.transaction(async (tx) => {
    // One statement, one round trip (PostgREST does the same).
    // set_config('role', ..., true) is `set local role`: it ends with the transaction.
    // The role is a fixed literal; only the claims are a bound parameter.
    await tx.execute(
      sql`select set_config('request.jwt.claims', ${claims}, true), set_config('role', 'authenticated', true)`,
    );
    return work(tx);
  });
}

/**
 * Runs work with the connection's privileged role, bypassing RLS.
 *
 * Reserved for administrative and system operations whose authorization has
 * already been checked explicitly in the application layer. Call sites must be
 * easy to find and review: search for `withPrivilegedTransaction`.
 */
export async function withPrivilegedTransaction<T>(
  db: Database,
  work: (tx: DatabaseTransaction) => Promise<T>,
): Promise<T> {
  return db.transaction(work);
}
