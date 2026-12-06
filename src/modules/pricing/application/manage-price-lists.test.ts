import { beforeEach, describe, expect, it } from "vitest";
import type { Session } from "@/modules/identity";
import type { Clock } from "@/shared/kernel/clock";
import { Money } from "@/shared/kernel/money";
import {
  makeArchivePriceList,
  makeCreatePriceList,
  makeGetPriceList,
  makeListPriceListsForAdmin,
  makeRestorePriceList,
  makeUpdatePriceList,
} from "./manage-price-lists";
import { makeGetPriceListPrices, makeSavePriceListPrices } from "./manage-prices";
import { FakePriceableFormats, FakePriceListRepository, FakePriceListUsage, FakePriceRepository } from "./testing/fakes";

const NOW = new Date("2026-12-06T10:00:00Z");
const clock: Clock = { now: () => NOW };
const admin: Session = { userId: "00000000-0000-4000-8000-0000000000ad", email: "a@x.es", fullName: "A", role: "ADMIN", customer: null };
const customer: Session = {
  userId: "00000000-0000-4000-8000-0000000000c0",
  email: "c@x.es",
  fullName: "C",
  role: "CUSTOMER",
  customer: { id: "00000000-0000-4000-8000-0000000000c1", status: "ACTIVE", businessName: "X" },
};
const F1 = "00000000-0000-4000-9000-000000000001";
const F2 = "00000000-0000-4000-9000-000000000002";
const formatInfo = (formatId: string, productName: string) => ({
  formatId,
  productId: "00000000-0000-4000-8000-0000000000f0",
  productName,
  sku: "SKU",
  formatName: "Paquete",
  unit: "PACKAGE",
  isAvailable: true,
});

let priceLists: FakePriceListRepository;
let prices: FakePriceRepository;
let usage: FakePriceListUsage;
let formats: FakePriceableFormats;

beforeEach(() => {
  priceLists = new FakePriceListRepository();
  prices = new FakePriceRepository();
  usage = new FakePriceListUsage();
  formats = new FakePriceableFormats([formatInfo(F2, "Morcilla"), formatInfo(F1, "Arepa")]);
});

const code = (result: { ok: boolean; error?: { code: string } }) => (result.ok ? null : result.error?.code);

async function seedList(name = "Restauración") {
  const created = await makeCreatePriceList({ priceLists })(admin, { name, description: "" });
  if (!created.ok) throw new Error("seed failed");
  return created.value.priceListId;
}

describe("price list management", () => {
  it("is admin-only", async () => {
    expect(code(await makeCreatePriceList({ priceLists })(customer, { name: "X" }))).toBe("ADMIN_ROLE_REQUIRED");
  });

  it("creates, renames and rejects duplicate names", async () => {
    const id = await seedList();
    expect(priceLists.lists.get(id)).toMatchObject({ name: "Restauración", description: null });
    expect(code(await makeCreatePriceList({ priceLists })(admin, { name: "Restauración" }))).toBe("PRICE_LIST_NAME_TAKEN");
    expect((await makeUpdatePriceList({ priceLists })(admin, id, { name: "Hostelería", description: "Bares" })).ok).toBe(true);
    expect(priceLists.lists.get(id)).toMatchObject({ name: "Hostelería", description: "Bares" });
    expect(!((await makeCreatePriceList({ priceLists })(admin, { name: "" })).ok)).toBe(true);
  });

  it("lists all lists with assigned customer counts", async () => {
    const id = await seedList();
    usage.counts.set(id, 3);
    const result = await makeListPriceListsForAdmin({ priceLists, usage })(admin);
    expect(result.ok && result.value).toEqual([{ id, name: "Restauración", description: null, archivedAt: null, assignedCustomers: 3 }]);
  });

  it("archives an unused list and refuses a list in use", async () => {
    const id = await seedList();
    usage.counts.set(id, 1);
    expect(code(await makeArchivePriceList({ priceLists, usage, clock })(admin, id))).toBe("PRICE_LIST_IN_USE");
    usage.counts.set(id, 0);
    expect((await makeArchivePriceList({ priceLists, usage, clock })(admin, id)).ok).toBe(true);
    expect(priceLists.lists.get(id)?.archivedAt).toEqual(NOW);
    expect((await makeRestorePriceList({ priceLists })(admin, id)).ok).toBe(true);
  });

  it("returns PRICE_LIST_NOT_FOUND for unknown or malformed ids", async () => {
    expect(code(await makeGetPriceList({ priceLists, usage })(admin, "nope"))).toBe("PRICE_LIST_NOT_FOUND");
    expect(code(await makeGetPriceList({ priceLists, usage })(admin, F1))).toBe("PRICE_LIST_NOT_FOUND");
  });
});

describe("price editing", () => {
  it("lists every priceable format with its current price, sorted by product", async () => {
    const id = await seedList();
    prices.prices.set(id, new Map([[F2, Money.fromCents(850)]]));
    const result = await makeGetPriceListPrices({ priceLists, prices, formats })(admin, id);
    expect(result.ok && result.value.rows.map((r) => [r.productName, r.netPrice?.cents ?? null])).toEqual([
      ["Arepa", null],
      ["Morcilla", 850n],
    ]);
  });

  it("applies only real changes: new, changed and removed prices", async () => {
    const id = await seedList();
    prices.prices.set(id, new Map([[F1, Money.fromCents(100)], [F2, Money.fromCents(200)]]));
    const save = makeSavePriceListPrices({ priceLists, prices, formats });
    const result = await save(admin, id, { prices: { [F1]: "1,00", [F2]: "" } });
    expect(result.ok).toBe(true);
    expect(prices.lastChanges).toEqual([{ formatId: F2, netPrice: null }]);

    await save(admin, id, { prices: { [F1]: "12,5" } });
    expect(prices.prices.get(id)?.get(F1)?.cents).toBe(1250n);
  });

  it("ignores fields the admin did not change, so a concurrent edit of another price is not lost", async () => {
    const id = await seedList();
    const save = makeSavePriceListPrices({ priceLists, prices, formats });
    // Admin A loaded the grid when F2 had no price, and only edits F1.
    // Meanwhile admin B priced F2 at 2,00.
    prices.prices.set(id, new Map([[F2, Money.fromCents(200)]]));
    const result = await save(admin, id, { prices: { [F1]: "1,00", [F2]: "" }, original: { [F1]: "", [F2]: "" } });
    expect(result.ok && result.value.changed).toBe(1);
    expect(prices.prices.get(id)?.get(F2)?.cents).toBe(200n);
    expect(prices.prices.get(id)?.get(F1)?.cents).toBe(100n);
  });

  it("treats equivalent spellings of the original value as unchanged", async () => {
    const id = await seedList();
    prices.prices.set(id, new Map([[F1, Money.fromCents(1250)]]));
    const result = await makeSavePriceListPrices({ priceLists, prices, formats })(admin, id, {
      prices: { [F1]: " 12,50 " },
      original: { [F1]: "12,50" },
    });
    expect(result.ok && result.value.changed).toBe(0);
  });

  it("reports each invalid price on its own field and saves nothing", async () => {
    const id = await seedList();
    const result = await makeSavePriceListPrices({ priceLists, prices, formats })(admin, id, { prices: { [F1]: "0", [F2]: "abc" } });
    expect(!result.ok && result.error.details).toEqual({ [`prices.${F1}`]: "price_must_be_positive", [`prices.${F2}`]: "invalid_price" });
    expect(prices.lastChanges).toEqual([]);
  });

  it("refuses unknown formats and archived lists", async () => {
    const id = await seedList();
    const save = makeSavePriceListPrices({ priceLists, prices, formats });
    expect(code(await save(admin, id, { prices: { "00000000-0000-4000-9000-000000000099": "1" } }))).toBe("INVALID_INPUT");
    usage.counts.set(id, 0);
    await makeArchivePriceList({ priceLists, usage, clock })(admin, id);
    expect(code(await save(admin, id, { prices: { [F1]: "1" } }))).toBe("PRICE_LIST_ARCHIVED");
  });
});
