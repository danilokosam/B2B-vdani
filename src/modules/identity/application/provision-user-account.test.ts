import { beforeEach, describe, expect, it } from "vitest";
import { makeProvisionUserAccount } from "./provision-user-account";
import { FakeAuthAdmin, FakeUserRepository } from "./testing/fakes";

let authAdmin: FakeAuthAdmin;
let users: FakeUserRepository;

beforeEach(() => {
  authAdmin = new FakeAuthAdmin();
  users = new FakeUserRepository();
});

const provision = (input: Parameters<ReturnType<typeof makeProvisionUserAccount>>[0]) =>
  makeProvisionUserAccount({ authAdmin, users })(input);

describe("provisionUserAccount", () => {
  it("creates the auth user and the application user with the given role", async () => {
    const result = await provision({ email: "admin@example.com", password: "a-strong-password", fullName: "Admin", role: "ADMIN" });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(authAdmin.users.get(result.value.userId)).toBe("admin@example.com");
    expect(users.users.get(result.value.userId)).toMatchObject({ role: "ADMIN", status: "ACTIVE", fullName: "Admin" });
  });

  it("passes through duplicate-email conflicts without creating anything", async () => {
    await provision({ email: "a@example.com", password: "a-strong-password", fullName: "A", role: "CUSTOMER" });
    const result = await provision({ email: "a@example.com", password: "a-strong-password", fullName: "B", role: "CUSTOMER" });
    expect(!result.ok && result.error.code).toBe("EMAIL_ALREADY_REGISTERED");
    expect(users.users.size).toBe(1);
  });

  it("deletes the auth user again when the application user cannot be stored", async () => {
    users.failOnCreate = true;
    await expect(
      provision({ email: "a@example.com", password: "a-strong-password", fullName: "A", role: "CUSTOMER" }),
    ).rejects.toThrow("database unavailable");
    expect(authAdmin.users.size).toBe(0);
  });
});
