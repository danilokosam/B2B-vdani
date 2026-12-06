import { sql } from "drizzle-orm";
import { createTestDatabase } from "./support/test-database";

/**
 * Fails fast with an actionable message when the local database is not running,
 * instead of letting every test time out.
 */
export default async function globalSetup(): Promise<void> {
  const { db, close } = createTestDatabase();
  try {
    await db.execute(sql`select 1`);
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(
      `Integration tests need the local Supabase database. Start Docker Desktop and run "pnpm db:start". (${reason})`,
    );
  } finally {
    await close();
  }
}
