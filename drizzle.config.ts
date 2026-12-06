import { loadEnvConfig } from "@next/env";
import { defineConfig } from "drizzle-kit";

loadEnvConfig(process.cwd());

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  throw new Error("DATABASE_URL is required to run drizzle-kit. See .env.example.");
}

export default defineConfig({
  dialect: "postgresql",
  // Each module owns its tables; see DATABASE.md.
  schema: "./src/modules/*/infrastructure/persistence/*.schema.ts",
  // Migrations are written where the Supabase CLI applies them (`supabase db reset`,
  // `supabase db push`), so there is a single migration history. See ADR-0002.
  out: "./supabase/migrations",
  migrations: { prefix: "supabase" },
  // Supabase manages these schemas; drizzle must never diff or drop them.
  schemaFilter: ["public"],
  entities: { roles: { provider: "supabase" } },
  dbCredentials: { url: databaseUrl },
  strict: true,
  verbose: true,
});
