/**
 * Creates an ACTIVE administrator (first-admin bootstrap and E2E setup).
 *
 *   ADMIN_PASSWORD='…' pnpm admin:create --email admin@example.com --name "Nombre Apellido"
 *
 * The password is read from the environment so it does not end up in shell history.
 * Uses the same use case as the application (provisionUserAccount).
 */
import { loadEnvConfig } from "@next/env";
import { parseArgs } from "node:util";

async function main(): Promise<void> {
  loadEnvConfig(process.cwd());
  const { values } = parseArgs({ options: { email: { type: "string" }, name: { type: "string" } } });
  const email = values.email?.trim().toLowerCase();
  const fullName = values.name?.trim();
  const password = process.env.ADMIN_PASSWORD ?? "";

  if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || !fullName) {
    throw new Error('Usage: ADMIN_PASSWORD=… pnpm admin:create --email <email> --name "<full name>"');
  }
  if (password.length < 10 || password.length > 72) {
    throw new Error("ADMIN_PASSWORD must be between 10 and 72 characters.");
  }

  // Imported after env loading: the container validates configuration on first use.
  const { getContainer } = await import("../src/server/container");
  const container = getContainer();
  const result = await container.identity.provisionUserAccount({ email, password, fullName, role: "ADMIN" });
  await container.close();
  if (!result.ok) throw new Error(`Could not create admin: ${result.error.code}`);
  console.warn(`Administrator created: ${email}`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
