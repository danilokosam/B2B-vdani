import { PgDialect } from "drizzle-orm/pg-core";
import type { SQL } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import type { Database, DatabaseTransaction } from "./client";
import { withUserContext } from "./rls";

const USER = "11111111-1111-4111-8111-111111111111";
const dialect = new PgDialect();

/** Records the statements sent before the work runs; each is a round trip to the database. */
function recordingDatabase() {
  const statements: { sql: string; params: unknown[] }[] = [];
  const tx = {
    execute: async (query: SQL) => {
      statements.push(dialect.sqlToQuery(query));
      return [];
    },
  } as unknown as DatabaseTransaction;
  const db = { transaction: async <T>(work: (t: DatabaseTransaction) => Promise<T>) => work(tx) } as unknown as Database;
  return { db, statements };
}

describe("withUserContext", () => {
  it("sets the user's claims and the authenticated role in one statement (one round trip)", async () => {
    const { db, statements } = recordingDatabase();
    const result = await withUserContext(db, { userId: USER }, async () => "done");

    expect(result).toBe("done");
    expect(statements).toHaveLength(1);
    const [statement] = statements;
    expect(statement?.sql).toContain("set_config('request.jwt.claims', $1, true)");
    expect(statement?.sql).toContain("set_config('role', 'authenticated', true)");
    // The id travels as a bound parameter, never inside the SQL text.
    expect(statement?.params).toEqual([JSON.stringify({ sub: USER, role: "authenticated" })]);
    expect(statement?.sql).not.toContain(USER);
  });

  it("refuses a malformed user id before touching the database", async () => {
    const { db, statements } = recordingDatabase();
    await expect(withUserContext(db, { userId: "x' or 1=1" }, async () => "never")).rejects.toThrow();
    expect(statements).toHaveLength(0);
  });
});
