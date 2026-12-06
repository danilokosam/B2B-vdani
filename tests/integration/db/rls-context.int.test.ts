import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { DatabaseHandle } from "@/shared/infrastructure/db/client";
import { withPrivilegedTransaction, withUserContext } from "@/shared/infrastructure/db/rls";
import { createTestDatabase } from "../support/test-database";

/**
 * Verifies the RLS execution model described in ADR-0004 using a throwaway
 * table whose policy mirrors the real "customer owns its rows" policies.
 *
 * The connection pool is deliberately tiny so that consecutive transactions
 * reuse the same physical connection: this is how a pooled server would leak
 * identity between requests if settings were not transaction-scoped.
 */
const PROBE_SCHEMA = "rls_probe";
const customerA = randomUUID();
const customerB = randomUUID();

type Row = Record<string, unknown>;

const rowsOf = (result: unknown): Row[] => result as Row[];

async function visibleBodies(handle: DatabaseHandle, userId: string): Promise<string[]> {
  return withUserContext(handle.db, { userId }, async (tx) => {
    const rows = rowsOf(await tx.execute(sql`select body from rls_probe.documents order by body`));
    return rows.map((r) => String(r.body));
  });
}

async function sessionIdentity(handle: DatabaseHandle): Promise<{ role: string; claims: string | null }> {
  const [row] = rowsOf(
    await handle.db.execute(
      sql`select current_user as role, nullif(current_setting('request.jwt.claims', true), '') as claims`,
    ),
  );
  return { role: String(row?.role), claims: (row?.claims as string | null) ?? null };
}

describe("transaction-scoped RLS user context", () => {
  let single: DatabaseHandle;
  let pooled: DatabaseHandle;

  beforeAll(async () => {
    single = createTestDatabase(1);
    pooled = createTestDatabase(3);
    await single.db.execute(sql.raw(`drop schema if exists ${PROBE_SCHEMA} cascade`));
    await single.db.execute(sql.raw(`create schema ${PROBE_SCHEMA}`));
    await single.db.execute(
      sql.raw(`create table ${PROBE_SCHEMA}.documents (id serial primary key, owner_id uuid not null, body text not null)`),
    );
    await single.db.execute(sql.raw(`alter table ${PROBE_SCHEMA}.documents enable row level security`));
    await single.db.execute(
      sql.raw(
        `create policy owner_can_read on ${PROBE_SCHEMA}.documents for select to authenticated using (owner_id = (select auth.uid()))`,
      ),
    );
    await single.db.execute(sql.raw(`grant usage on schema ${PROBE_SCHEMA} to authenticated, anon`));
    await single.db.execute(sql.raw(`grant select, insert on ${PROBE_SCHEMA}.documents to authenticated, anon`));
    await single.db.execute(
      sql`insert into rls_probe.documents (owner_id, body) values (${customerA}, 'a-1'), (${customerA}, 'a-2'), (${customerB}, 'b-1')`,
    );
  });

  afterAll(async () => {
    await single?.db.execute(sql.raw(`drop schema if exists ${PROBE_SCHEMA} cascade`));
    await single?.close();
    await pooled?.close();
  });

  it("runs user work as the 'authenticated' role with the user's id as auth.uid()", async () => {
    const identity = await withUserContext(single.db, { userId: customerA }, async (tx) => {
      const [row] = rowsOf(await tx.execute(sql`select current_user as role, auth.uid() as uid`));
      return row;
    });
    expect(identity).toEqual({ role: "authenticated", uid: customerA });
  });

  it("isolates customers: each sees only its own rows", async () => {
    expect(await visibleBodies(single, customerA)).toEqual(["a-1", "a-2"]);
    expect(await visibleBodies(single, customerB)).toEqual(["b-1"]);
  });

  it("denies writes that no policy allows", async () => {
    await expect(
      withUserContext(single.db, { userId: customerA }, (tx) =>
        tx.execute(sql`insert into rls_probe.documents (owner_id, body) values (${customerB}, 'forged')`),
      ),
    ).rejects.toThrow();
    const all = await withPrivilegedTransaction(single.db, async (tx) =>
      rowsOf(await tx.execute(sql`select count(*)::int as n from rls_probe.documents where body = 'forged'`)),
    );
    expect(all[0]?.n).toBe(0);
  });

  it("does not leak role or claims to the next use of the same pooled connection", async () => {
    await visibleBodies(single, customerA);
    expect(await sessionIdentity(single)).toEqual({ role: "postgres", claims: null });
  });

  it("does not leak context after the user work fails and rolls back", async () => {
    await expect(
      withUserContext(single.db, { userId: customerA }, async () => {
        throw new Error("simulated failure");
      }),
    ).rejects.toThrow("simulated failure");
    expect(await sessionIdentity(single)).toEqual({ role: "postgres", claims: null });
  });

  it("keeps concurrent requests isolated on a shared pool", async () => {
    const users = Array.from({ length: 12 }, (_, i) => (i % 2 === 0 ? customerA : customerB));
    const results = await Promise.all(users.map((userId) => visibleBodies(pooled, userId)));
    results.forEach((bodies, i) => {
      expect(bodies).toEqual(users[i] === customerA ? ["a-1", "a-2"] : ["b-1"]);
    });
  });

  it("rejects user ids that are not UUIDs before touching the database", async () => {
    await expect(withUserContext(single.db, { userId: "' or 1=1 --" }, async () => 1)).rejects.toThrow(
      /invalid user id/i,
    );
  });

  it("lets explicitly privileged work see all rows (admin/system path)", async () => {
    const rows = await withPrivilegedTransaction(single.db, async (tx) =>
      rowsOf(await tx.execute(sql`select count(*)::int as n from rls_probe.documents`)),
    );
    expect(rows[0]?.n).toBe(3);
  });
});
