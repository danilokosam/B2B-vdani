import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { DrizzleOrderRepository } from "@/modules/orders/infrastructure/drizzle-order-repository";
import type { DatabaseHandle } from "@/shared/infrastructure/db/client";
import { LocalDate } from "@/shared/kernel/local-date";
import { TestData } from "../support/fixtures";
import { createTestDatabase } from "../support/test-database";

/** Admin order list, preparation consolidation and the day's orders (ADR-0020). */
let handle: DatabaseHandle;
let data: TestData;
let orders: DrizzleOrderRepository;
let admin: { userId: string };
let customerA: { customerId: string; userId: string };
let customerB: { customerId: string; userId: string };
let item: { productId: string; formatId: string };
const ids: Record<string, string> = {};
// Dates no other suite uses.
const DAY = "2098-02-03";
const OTHER_DAY = "2098-02-04";
const tag = randomUUID().slice(0, 6);

beforeAll(async () => {
  handle = createTestDatabase(2);
  data = new TestData(handle.db);
  orders = new DrizzleOrderRepository(handle.db);
  const list = await data.priceList();
  customerA = await data.activeCustomer(list);
  customerB = await data.activeCustomer(list);
  admin = { userId: await data.admin() };
  const productId = await data.product();
  item = { productId, formatId: await data.format(productId) };
  ids.confirmed = await data.order(customerA, item, { status: "CONFIRMED", deliveryDate: DAY, businessName: `Zeta ${tag}` });
  ids.pending = await data.order(customerB, item, { status: "PENDING", deliveryDate: DAY, businessName: `Alfa ${tag}` });
  ids.cancelled = await data.order(customerB, item, { status: "CANCELLED", deliveryDate: DAY, businessName: `Alfa ${tag}` });
  ids.otherDay = await data.order(customerA, item, { status: "CONFIRMED", deliveryDate: OTHER_DAY, businessName: `Zeta ${tag}` });
});

afterAll(async () => {
  await data.cleanup();
  await handle.close();
});

const mine = <T extends { id?: string; orderId?: string }>(rows: readonly T[]) =>
  rows.filter((row) => Object.values(ids).includes(row.id ?? row.orderId ?? ""));

describe("DrizzleOrderRepository: administration", () => {
  it("lists orders for admins with status, date, search and customer filters, and counts them", async () => {
    const day = LocalDate.parse(DAY);
    if (!day.ok) throw new Error("date");
    const all = await orders.listForAdmin(admin, { search: tag, page: 1, pageSize: 25 });
    expect(all.total).toBe(4);
    expect(all.items[0]).toMatchObject({ id: ids.otherDay, customerId: customerA.customerId, customerBusinessName: `Zeta ${tag}` });

    const confirmedOnDay = await orders.listForAdmin(admin, { search: tag, status: "CONFIRMED", deliveryDate: day.value, page: 1, pageSize: 25 });
    expect(confirmedOnDay.items.map((o) => o.id)).toEqual([ids.confirmed]);

    const ofB = await orders.listForAdmin(admin, { customerIds: [customerB.customerId], page: 1, pageSize: 25 });
    expect(new Set(ofB.items.map((o) => o.id))).toEqual(new Set([ids.pending, ids.cancelled]));
    expect(await orders.listForAdmin(admin, { customerIds: [], page: 1, pageSize: 25 })).toEqual({ items: [], total: 0 });

    const paged = await orders.listForAdmin(admin, { search: tag, page: 2, pageSize: 3 });
    expect([paged.items.length, paged.total]).toEqual([1, 4]);
    // Wildcards in the search are literal.
    expect((await orders.listForAdmin(admin, { search: `%${tag}`, page: 1, pageSize: 25 })).total).toBe(0);
  });

  it("is admin-only: customers see nothing beyond their own orders", async () => {
    const seen = await orders.listForAdmin(customerA, { search: tag, page: 1, pageSize: 25 });
    expect(new Set(seen.items.map((o) => o.customerId))).toEqual(new Set([customerA.customerId]));
  });

  it("returns the lines to prepare for a day, by status", async () => {
    const day = LocalDate.parse(DAY);
    if (!day.ok) throw new Error("date");
    const confirmedOnly = mine(await orders.consolidationRows(admin, { date: day.value, statuses: ["CONFIRMED"] }));
    expect(confirmedOnly.map((row) => [row.orderId, row.formatId, row.quantityMilli, row.unit])).toEqual([[ids.confirmed, item.formatId, 1000, "PACKAGE"]]);
    const withPending = mine(await orders.consolidationRows(admin, { date: day.value, statuses: ["PENDING", "CONFIRMED"] }));
    expect(new Set(withPending.map((row) => row.orderId))).toEqual(new Set([ids.confirmed, ids.pending]));
    expect(await orders.consolidationRows(admin, { date: day.value, statuses: [] })).toEqual([]);
  });

  it("lists the day's non-cancelled orders by customer name, with address and totals", async () => {
    const day = LocalDate.parse(DAY);
    if (!day.ok) throw new Error("date");
    const listed = mine(await orders.listForDeliveryDate(admin, day.value));
    expect(listed.map((o) => o.id)).toEqual([ids.pending, ids.confirmed]);
    expect(listed[0]).toMatchObject({ itemCount: 1, deliveryAddress: { addressLine: "Calle 1", city: "Madrid" } });
    expect(listed[0]?.total.cents).toBe(1100n);
  });
});
