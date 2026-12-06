import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { SupabaseAuthAdmin } from "@/modules/identity/infrastructure/supabase/supabase-auth-admin";
import { uniqueEmail } from "../support/fixtures";
import { getTestSupabaseConfig } from "../support/test-database";

let authAdmin: SupabaseAuthAdmin;
const created: string[] = [];

beforeAll(() => {
  authAdmin = new SupabaseAuthAdmin(getTestSupabaseConfig());
});

afterAll(async () => {
  for (const id of created) await authAdmin.deleteUser(id);
});

describe("SupabaseAuthAdmin (local Supabase Auth)", () => {
  it("creates a confirmed user that can be deleted", async () => {
    const result = await authAdmin.createUser({ email: uniqueEmail("auth"), password: "una-clave-segura-123" });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.userId).toMatch(/^[0-9a-f-]{36}$/);
    await authAdmin.deleteUser(result.value.userId);
  });

  it("reports an already registered email as a conflict", async () => {
    const email = uniqueEmail("dup");
    const first = await authAdmin.createUser({ email, password: "una-clave-segura-123" });
    if (first.ok) created.push(first.value.userId);
    const second = await authAdmin.createUser({ email, password: "una-clave-segura-123" });
    expect(!second.ok && second.error.code).toBe("EMAIL_ALREADY_REGISTERED");
  });

  it("treats deleting a missing user as already done", async () => {
    await expect(authAdmin.deleteUser("00000000-0000-4000-8000-000000000000")).resolves.toBeUndefined();
  });
});
