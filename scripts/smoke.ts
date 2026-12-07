/**
 * Smoke checks against a deployed environment:
 *   pnpm smoke https://b2b-vdani-staging.vercel.app
 * GET requests only; nothing is written. Exits 1 if any check fails.
 */
import { runSmokeChecks } from "./lib/smoke-checks";

async function main(): Promise<void> {
  const baseUrl = process.argv[2] ?? process.env.SMOKE_BASE_URL;
  if (!baseUrl || !/^https?:\/\//.test(baseUrl)) {
    console.error("Usage: pnpm smoke <base-url>");
    process.exit(2);
  }
  const results = await runSmokeChecks(baseUrl);
  for (const result of results) process.stdout.write(`${result.ok ? "PASS" : "FAIL"}  ${result.name}${result.ok ? "" : ` — ${result.detail}`}\n`);
  if (results.some((result) => !result.ok)) process.exit(1);
}

void main();
