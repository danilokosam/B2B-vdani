import { afterAll, describe, expect, it } from "vitest";
import { createDatabase } from "@/shared/infrastructure/db/client";
import { pingDatabase } from "@/shared/infrastructure/db/health";
import { createTestDatabase } from "../support/test-database";

const handle = createTestDatabase(1);
const unreachable = createDatabase({ url: "postgresql://postgres:postgres@127.0.0.1:1/postgres", maxConnections: 1 });

afterAll(async () => {
  await handle.close();
  await unreachable.close();
});

describe("pingDatabase", () => {
  it("answers true when the database responds", async () => {
    expect(await pingDatabase(handle.db)).toBe(true);
  });

  it("answers false, without throwing, when the database cannot be reached", async () => {
    expect(await pingDatabase(unreachable.db, 2_000)).toBe(false);
  });
});
