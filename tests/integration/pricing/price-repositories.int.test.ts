import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { DrizzleCustomerRepository } from "@/modules/customers/infrastructure/drizzle-customer-repository";
import { DrizzlePriceListRepository } from "@/modules/pricing/infrastructure/drizzle-price-list-repository";
import { DrizzlePriceRepository } from "@/modules/pricing/infrastructure/drizzle-price-repository";
import type { DatabaseHandle } from "@/shared/infrastructure/db/client";
import { Money } from "@/shared/kernel/money";
import { TestData } from "../support/fixtures";
import { createTestDatabase } from "../support/test-database";

let handle: DatabaseHandle;
let data: TestData;
let lists: DrizzlePriceListRepository;
let prices: DrizzlePriceRepository;
let admin: { userId: string };
const tag = randomUUID().slice(0, 8);

beforeAll(async () => {
  handle = createTestDatabase(2);
  data = new TestData(handle.db);
  lists = new DrizzlePriceListRepository(handle.db);
  prices = new DrizzlePriceRepository(handle.db);
  admin = { userId: await data.admin() };
});

afterAll(async () => {
  await data.cleanup();
  await handle.close();
});

async function createList(name: string) {
  const created = await lists.create(admin, { name, description: null });
  if (!created.ok) throw new Error(created.error.code);
  data.trackPriceList(created.value.priceListId);
  return created.value.priceListId;
}

describe("DrizzlePriceListRepository", () => {
  it("creates, finds, saves and lists archived lists", async () => {
    const id = await createList(`Hostelería ${tag}`);
    const list = await lists.findById(admin, id);
    expect(list).toEqual({ id, name: `Hostelería ${tag}`, description: null, archivedAt: null });
    const archivedAt = new Date("2026-12-06T10:00:00Z");
    expect((await lists.save(admin, { id, name: `Hostelería ${tag}`, description: "Bares", archivedAt })).ok).toBe(true);
    expect((await lists.listAll(admin)).find((l) => l.id === id)).toMatchObject({ description: "Bares", archivedAt });
    expect((await lists.list(admin)).some((l) => l.id === id)).toBe(false);
    expect(await lists.exists(admin, id)).toBe(false);
  });

  it("rejects duplicate names case-insensitively", async () => {
    await createList(`Distribución ${tag}`);
    const duplicate = await lists.create(admin, { name: `DISTRIBUCIÓN ${tag}`.replace("Ó", "ó").toUpperCase(), description: null });
    expect(!duplicate.ok && duplicate.error.code).toBe("PRICE_LIST_NAME_TAKEN");
  });
});

describe("DrizzlePriceRepository", () => {
  it("applies inserts, updates and deletes in one go", async () => {
    const listId = await createList(`Precios ${tag}`);
    const productId = await data.product();
    const f1 = await data.format(productId, { name: "Uno" });
    const f2 = await data.format(productId, { name: "Dos" });

    await prices.applyChanges(admin, listId, [
      { formatId: f1, netPrice: Money.fromCents(1250) },
      { formatId: f2, netPrice: Money.fromCents(99) },
    ]);
    await prices.applyChanges(admin, listId, [
      { formatId: f1, netPrice: Money.fromCents(1300) },
      { formatId: f2, netPrice: null },
    ]);
    const current = await prices.netPrices(admin, listId);
    expect([...current].map(([id, m]) => [id, m.cents])).toEqual([[f1, 1300n]]);
  });

  it("resolves the current customer's prices only while active", async () => {
    const listId = await createList(`Cliente ${tag}`);
    const productId = await data.product();
    const formatId = await data.format(productId);
    const unpriced = await data.format(productId, { name: "Sin precio" });
    await data.price(listId, formatId, 875);
    const customer = await data.activeCustomer(listId);

    const resolved = await prices.netPricesForCurrentCustomer({ userId: customer.userId }, [formatId, unpriced]);
    expect([...resolved].map(([id, m]) => [id, m.cents])).toEqual([[formatId, 875n]]);

    await data.setCustomerStatus(customer.customerId, "DEACTIVATED");
    expect((await prices.netPricesForCurrentCustomer({ userId: customer.userId }, [formatId])).size).toBe(0);
  });

  it("counts customers per price list", async () => {
    const listId = await createList(`Conteo ${tag}`);
    await data.activeCustomer(listId);
    await data.activeCustomer(listId);
    const counts = await new DrizzleCustomerRepository(handle.db).countByPriceList(admin);
    expect(counts.get(listId)).toBe(2);
  });
});
