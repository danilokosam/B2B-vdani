import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import path from "node:path";

/**
 * Creates a fresh administrator for this run through the real bootstrap script
 * (the same one `pnpm admin:create` runs). Node is invoked directly, without a
 * shell, so arguments are passed verbatim on every platform. Credentials reach
 * the test workers through environment variables.
 */
export default function globalSetup(): void {
  const email = `e2e-admin-${randomUUID().slice(0, 8)}@test.local`;
  const password = `E2e-${randomUUID()}`;
  const tsxCli = path.resolve("node_modules/tsx/dist/cli.mjs");
  execFileSync(
    process.execPath,
    [tsxCli, "--conditions=react-server", "scripts/create-admin.ts", "--email", email, "--name", "Admin E2E"],
    { env: { ...process.env, ADMIN_PASSWORD: password }, stdio: "inherit" },
  );
  process.env.E2E_ADMIN_EMAIL = email;
  process.env.E2E_ADMIN_PASSWORD = password;
}
