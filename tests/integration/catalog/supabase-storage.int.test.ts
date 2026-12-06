import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { SupabaseFileStorage } from "@/modules/catalog/infrastructure/supabase-file-storage";
import { getTestSupabaseConfig } from "../support/test-database";

let storage: SupabaseFileStorage;
const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]);

beforeAll(() => {
  const config = getTestSupabaseConfig();
  storage = new SupabaseFileStorage({ url: config.url, secretKey: config.secretKey, bucket: "product-images" });
});

describe("SupabaseFileStorage (local Storage, private bucket)", () => {
  it("stores, reads and removes an object", async () => {
    const key = `test/${randomUUID()}`;
    await storage.put(key, PNG, "image/png");
    const file = await storage.get(key);
    expect(file?.contentType).toBe("image/png");
    expect([...(file?.bytes ?? [])]).toEqual([...PNG]);
    await storage.remove(key);
    expect(await storage.get(key)).toBeNull();
  });

  it("returns null for a missing object and ignores removing it", async () => {
    expect(await storage.get(`test/${randomUUID()}`)).toBeNull();
    await expect(storage.remove(`test/${randomUUID()}`)).resolves.toBeUndefined();
  });
});
