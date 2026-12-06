import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { DrizzleUserRepository } from "@/modules/identity/infrastructure/drizzle-user-repository";
import type { DatabaseHandle } from "@/shared/infrastructure/db/client";
import { TestData, uniqueEmail } from "../support/fixtures";
import { createTestDatabase } from "../support/test-database";

let handle: DatabaseHandle;
let data: TestData;
let users: DrizzleUserRepository;

beforeAll(() => {
  handle = createTestDatabase(2);
  data = new TestData(handle.db);
  users = new DrizzleUserRepository(handle.db);
});

afterAll(async () => {
  await data.cleanup();
  await handle.close();
});

describe("DrizzleUserRepository", () => {
  it("creates an active user and reads it back as that user", async () => {
    const email = uniqueEmail("self");
    const id = await data.authUser(email);
    await users.create({ id, email, fullName: "Ana", role: "CUSTOMER" });
    expect(await users.findById({ userId: id }, id)).toEqual({ id, email, fullName: "Ana", role: "CUSTOMER", status: "ACTIVE" });
  });

  it("does not let a user read another user (RLS)", async () => {
    const a = await data.customer();
    const b = await data.customer();
    expect(await users.findById({ userId: a.userId }, b.userId)).toBeNull();
  });

  it("lets an admin read any user (RLS)", async () => {
    const admin = await data.admin();
    const customer = await data.customer();
    expect((await users.findById({ userId: admin }, customer.userId))?.role).toBe("CUSTOMER");
  });
});
