import path from "node:path";
import { ESLint } from "eslint";
import { beforeAll, describe, expect, it } from "vitest";

/**
 * Proves that the dependency rules documented in ARCHITECTURE.md are actually
 * enforced by lint. Each case lints an in-memory file placed at a virtual path
 * inside the architecture; imports point at real files so they resolve.
 */
const ROOT = path.resolve(__dirname, "../..");
const BOUNDARY_RULE = "boundaries/dependencies";

let eslint: ESLint;

beforeAll(() => {
  eslint = new ESLint({ cwd: ROOT });
});

async function boundaryViolations(virtualFile: string, code: string): Promise<string[]> {
  const [result] = await eslint.lintText(code, { filePath: path.join(ROOT, virtualFile) });
  return (result?.messages ?? []).filter((m) => m.ruleId === BOUNDARY_RULE).map((m) => m.message);
}

const DOMAIN_FILE = "src/modules/sample/domain/sample.ts";
const APPLICATION_FILE = "src/modules/sample/application/sample.ts";
const APP_ROUTE_FILE = "src/app/sample/page.tsx";

describe("architecture boundaries", { timeout: 60_000 }, () => {
  it("allows the domain to depend on the shared kernel", async () => {
    const code = `import { Money } from "@/shared/kernel/money";\nexport const zero = Money.zero();\n`;
    expect(await boundaryViolations(DOMAIN_FILE, code)).toEqual([]);
  });

  it("forbids the domain from importing an ORM", async () => {
    const code = `import { sql } from "drizzle-orm";\nexport const q = sql\`select 1\`;\n`;
    expect(await boundaryViolations(DOMAIN_FILE, code)).toHaveLength(1);
  });

  it("forbids the domain from importing the framework", async () => {
    const code = `import { redirect } from "next/navigation";\nexport const go = redirect;\n`;
    expect(await boundaryViolations(DOMAIN_FILE, code)).toHaveLength(1);
  });

  it("forbids the domain from importing shared infrastructure", async () => {
    const code = `import { createDatabase } from "@/shared/infrastructure/db/client";\nexport const c = createDatabase;\n`;
    expect(await boundaryViolations(DOMAIN_FILE, code)).toHaveLength(1);
  });

  it("forbids the shared kernel from importing third-party packages", async () => {
    const code = `import { z } from "zod";\nexport const s = z.string();\n`;
    expect(await boundaryViolations("src/shared/kernel/sample.ts", code)).toHaveLength(1);
  });

  it("forbids a module from reaching into another module's internals", async () => {
    const code = `import { thing } from "@/modules/other/domain/thing";
export const t = thing;
`;
    expect(await boundaryViolations(DOMAIN_FILE, code)).toHaveLength(1);
  });

  it("reports source files that belong to no architectural element", async () => {
    const [result] = await eslint.lintText("export const a = 1;\n", { filePath: path.join(ROOT, "src/misc/a.ts") });
    expect(result?.messages.map((m) => m.ruleId)).toContain("boundaries/no-unknown-files");
  });

  it("allows use cases to use zod for input contracts", async () => {
    const code = `import { z } from "zod";\nexport const s = z.string();\n`;
    expect(await boundaryViolations(APPLICATION_FILE, code)).toEqual([]);
  });

  it("forbids use cases from importing concrete database adapters", async () => {
    const code = `import { createDatabase } from "@/shared/infrastructure/db/client";\nexport const c = createDatabase;\n`;
    expect(await boundaryViolations(APPLICATION_FILE, code)).toHaveLength(1);
  });

  it("forbids routes from bypassing the composition root to reach the database", async () => {
    const code = `import { createDatabase } from "@/shared/infrastructure/db/client";\nexport default function Page() { return String(createDatabase); }\n`;
    expect(await boundaryViolations(APP_ROUTE_FILE, code)).toHaveLength(1);
  });

  it("allows routes to use the composition root", async () => {
    const code = `import { getContainer } from "@/server/container";\nexport default function Page() { return String(getContainer); }\n`;
    expect(await boundaryViolations(APP_ROUTE_FILE, code)).toEqual([]);
  });

  const SCHEMA_FILE = "src/modules/sample/infrastructure/persistence/sample.schema.ts";
  const IDENTITY_TABLES = `import { appUsers } from "@/modules/identity/infrastructure/persistence/identity.schema";\nexport const t = appUsers;\n`;
  const IDENTITY_REPOSITORY = `import { DrizzleUserRepository } from "@/modules/identity/infrastructure/drizzle-user-repository";\nexport const r = DrizzleUserRepository;\n`;

  it("allows table definitions to reference another module's tables (foreign keys only)", async () => {
    expect(await boundaryViolations(SCHEMA_FILE, IDENTITY_TABLES)).toEqual([]);
  });

  it("forbids table definitions from importing another module's repositories", async () => {
    expect(await boundaryViolations(SCHEMA_FILE, IDENTITY_REPOSITORY)).toHaveLength(1);
  });

  it("forbids use cases from importing table definitions", async () => {
    expect(await boundaryViolations(APPLICATION_FILE, IDENTITY_TABLES)).toHaveLength(1);
  });

  it("allows the composition root to choose concrete adapters", async () => {
    expect(await boundaryViolations("src/server/sample.ts", IDENTITY_REPOSITORY)).toEqual([]);
  });

  it("allows routes to render module presentation components", async () => {
    const code = `import { SignInForm } from "@/modules/identity/presentation/sign-in-form";\nexport default function Page() { return String(SignInForm); }\n`;
    expect(await boundaryViolations(APP_ROUTE_FILE, code)).toEqual([]);
  });

  it("forbids routes from importing infrastructure adapters directly", async () => {
    const code = `import { SupabaseAuthAdmin } from "@/modules/identity/infrastructure/supabase/supabase-auth-admin";\nexport default function Page() { return String(SupabaseAuthAdmin); }\n`;
    expect(await boundaryViolations(APP_ROUTE_FILE, code)).toHaveLength(1);
  });

  it("forbids presentation components from reaching the composition root", async () => {
    const code = `import { getContainer } from "@/server/container";\nexport const c = getContainer;\n`;
    expect(await boundaryViolations("src/modules/sample/presentation/sample.tsx", code)).toHaveLength(1);
  });

  it("restricts src/proxy.ts to delegating to the server layer", async () => {
    const code = `import { createDatabase } from "@/shared/infrastructure/db/client";\nexport const p = createDatabase;\n`;
    const [result] = await eslint.lintText(code, { filePath: path.join(ROOT, "src/proxy.ts") });
    expect(result?.messages.map((m) => m.ruleId)).toContain("no-restricted-imports");
  });
});
