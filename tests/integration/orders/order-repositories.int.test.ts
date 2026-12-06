import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { NewOrder } from "@/modules/orders";
import { DrizzleCartRepository } from "@/modules/orders/infrastructure/drizzle-cart-repository";
import { DrizzleDeliverySettingsRepository } from "@/modules/orders/infrastructure/drizzle-delivery-settings-repository";
import { DrizzleOrderRepository } from "@/modules/orders/infrastructure/drizzle-order-repository";
import type { DatabaseHandle } from "@/shared/infrastructure/db/client";
import { LocalDate } from "@/shared/kernel/local-date";
import { Money } from "@/shared/kernel/money";
import { TestData } from "../support/fixtures";
import { createTestDatabase } from "../support/test-database";

let handle: DatabaseHandle;
let data: TestData;
let carts: DrizzleCartRepository;
let orders: DrizzleOrderRepository;
let settings: DrizzleDeliverySettingsRepository;
let customer: { customerId: string; userId: string };
let other: { customerId: string; userId: string };
let admin: { userId: string };
let productId: string;
let formatA: string;
let formatB: string;
let priceListId: string;
// A year no other test uses, so the counter starts fresh per database reset or keeps increasing.
const YEAR = 2097;

const newOrder = (cartVersion: number): NewOrder => ({
  customerId: customer.customerId,
  placedByUserId: customer.userId,
  cartVersion,
  numberYear: YEAR,
  requestedDeliveryDate: LocalDate.fromParts(2099, 1, 5),
  priceListId,
  customerBusinessName: "Asadero El Fogón",
  customerTaxId: "B12345674",
  deliveryAddress: { addressLine: "Calle Mayor 1", city: "Madrid", postalCode: "28001", province: "Madrid", instructions: null },
  notes: "Antes de las 10",
  taxBase: Money.fromCents(2288),
  vatTotal: Money.fromCents(148),
  total: Money.fromCents(2436),
  // In the past, so later status changes (stamped "now") sort after creation.
  placedAt: new Date("2026-01-04T09:00:00Z"),
  items: [
    {
      productId,
      formatId: formatA,
      productName: "Chorizo",
      sku: "CHO-1",
      formatName: "Kilo",
      unit: "KILOGRAM",
      decimals: 2,
      nominalWeightMilli: null,
      quantityMilli: 750,
      unitPrice: Money.fromCents(1250),
      vatRateBp: 1000,
      lineNet: Money.fromCents(938),
    },
    {
      productId,
      formatId: formatB,
      productName: "Chorizo",
      sku: "CHO-1",
      formatName: "Paquete",
      unit: "PACKAGE",
      decimals: 0,
      nominalWeightMilli: 500,
      quantityMilli: 3000,
      unitPrice: Money.fromCents(450),
      vatRateBp: 400,
      lineNet: Money.fromCents(1350),
    },
  ],
});

beforeAll(async () => {
  handle = createTestDatabase(2);
  data = new TestData(handle.db);
  carts = new DrizzleCartRepository(handle.db);
  orders = new DrizzleOrderRepository(handle.db);
  settings = new DrizzleDeliverySettingsRepository(handle.db);
  priceListId = await data.priceList();
  customer = await data.activeCustomer(priceListId);
  other = await data.activeCustomer(priceListId);
  admin = { userId: await data.admin() };
  productId = await data.product();
  formatA = await data.format(productId);
  formatB = await data.format(productId, { name: "Otro" });
});

afterAll(async () => {
  await handle.db.execute(sql`delete from public.delivery_blackout_dates where date >= '2099-01-01'`);
  await data.cleanup();
  await handle.close();
});

describe("DrizzleCartRepository", () => {
  it("starts empty, upserts lines, bumps the version on every change and removes lines", async () => {
    expect(await carts.find(customer, customer.customerId)).toEqual({ customerId: customer.customerId, version: 0, lines: [] });
    await carts.saveLines(customer, customer.customerId, [{ formatId: formatA, quantityMilli: 500 }]);
    await carts.saveLines(customer, customer.customerId, [
      { formatId: formatA, quantityMilli: 750 },
      { formatId: formatB, quantityMilli: 1000 },
    ]);
    const cart = await carts.find(customer, customer.customerId);
    expect(cart.version).toBe(2);
    expect(cart.lines).toEqual([
      { formatId: formatA, quantityMilli: 750 },
      { formatId: formatB, quantityMilli: 1000 },
    ]);
    await carts.removeLine(customer, customer.customerId, formatB);
    expect((await carts.find(customer, customer.customerId)).version).toBe(3);
    // Another customer's cart is invisible.
    expect((await carts.find(other, customer.customerId)).lines).toEqual([]);
  });
});

describe("DrizzleOrderRepository", () => {
  it("places an order in one transaction: number, snapshots, items, history and an emptied cart", async () => {
    await carts.saveLines(customer, customer.customerId, [{ formatId: formatB, quantityMilli: 3000 }]);
    const { version } = await carts.find(customer, customer.customerId);
    const placed = await orders.place(customer, newOrder(version));
    if (!placed.ok) throw new Error(placed.error.code);
    expect(placed.value.orderNumber).toMatch(new RegExp(`^PED-${YEAR}-\\d{6}$`));
    expect((await carts.find(customer, customer.customerId)).lines).toEqual([]);

    const order = await orders.findById(customer, placed.value.orderId);
    expect(order).toMatchObject({
      orderNumber: placed.value.orderNumber,
      status: "PENDING",
      customerId: customer.customerId,
      customerBusinessName: "Asadero El Fogón",
      notes: "Antes de las 10",
      itemCount: 2,
    });
    expect(order?.requestedDeliveryDate.toString()).toBe("2099-01-05");
    expect([order?.taxBase.cents, order?.vatTotal.cents, order?.total.cents]).toEqual([2288n, 148n, 2436n]);
    expect(order?.items.map((i) => [i.formatName, i.quantityMilli, i.unitPrice.cents, i.lineNet.cents])).toEqual([
      ["Kilo", 750, 1250n, 938n],
      ["Paquete", 3000, 450n, 1350n],
    ]);
    expect(order?.history).toMatchObject([{ fromStatus: null, toStatus: "PENDING", changedByRole: "CUSTOMER" }]);
    expect(await orders.findById(other, placed.value.orderId)).toBeNull();

    const page = await orders.listForCustomer(customer, customer.customerId, { page: 1, pageSize: 20 });
    expect(page.items.map((o) => [o.orderNumber, o.itemCount, o.total.cents])).toEqual([[placed.value.orderNumber, 2, 2436n]]);
    expect(page.total).toBe(1);
  });

  it("numbers consecutive orders consecutively", async () => {
    const first = await orders.place(customer, newOrder((await carts.find(customer, customer.customerId)).version));
    const second = await orders.place(customer, newOrder((await carts.find(customer, customer.customerId)).version));
    if (!first.ok || !second.ok) throw new Error("place failed");
    const sequence = (n: string) => Number(n.split("-")[2]);
    expect(sequence(second.value.orderNumber)).toBe(sequence(first.value.orderNumber) + 1);
  });

  it("refuses a stale cart version and leaves nothing behind", async () => {
    await carts.saveLines(customer, customer.customerId, [{ formatId: formatA, quantityMilli: 500 }]);
    const { version } = await carts.find(customer, customer.customerId);
    const before = (await orders.listForCustomer(customer, customer.customerId, { page: 1, pageSize: 50 })).total;
    const result = await orders.place(customer, newOrder(version - 1));
    expect(result.ok ? null : result.error.code).toBe("CART_CHANGED");
    expect((await orders.listForCustomer(customer, customer.customerId, { page: 1, pageSize: 50 })).total).toBe(before);
    expect((await carts.find(customer, customer.customerId)).lines).toHaveLength(1);
  });

  it("changes status only from the expected one, writing history", async () => {
    const placed = await orders.place(customer, newOrder((await carts.find(customer, customer.customerId)).version));
    if (!placed.ok) throw new Error(placed.error.code);
    const change = { orderId: placed.value.orderId, from: "PENDING" as const, to: "CANCELLED" as const, reason: "Me equivoqué", at: new Date() };
    expect((await orders.changeStatus(customer, { ...change, userId: customer.userId, role: "CUSTOMER" })).ok).toBe(true);
    const again = await orders.changeStatus(admin, { ...change, userId: admin.userId, role: "ADMIN" });
    expect(again.ok ? null : again.error.code).toBe("ORDER_STATUS_CHANGED");
    const order = await orders.findById(admin, placed.value.orderId);
    expect(order?.status).toBe("CANCELLED");
    expect(order?.history.at(-1)).toMatchObject({ fromStatus: "PENDING", toStatus: "CANCELLED", changedByRole: "CUSTOMER", reason: "Me equivoqué" });
  });
});

describe("DrizzleDeliverySettingsRepository", () => {
  it("reads the seeded settings and saves changes", async () => {
    const original = await settings.get(customer);
    expect(original.schedule.deliveryWeekdays.length).toBeGreaterThan(0);
    try {
      await settings.save(admin, {
        schedule: { deliveryWeekdays: [2, 4], cutoffMinutes: 870, leadDays: 2, horizonDays: 21 },
        minimumOrder: Money.fromCents(6050),
      });
      const saved = await settings.get(customer);
      expect(saved.schedule).toEqual({ deliveryWeekdays: [2, 4], cutoffMinutes: 870, leadDays: 2, horizonDays: 21 });
      expect(saved.minimumOrder.cents).toBe(6050n);
    } finally {
      await settings.save(admin, original);
    }
  });

  it("adds, lists and removes blackout dates", async () => {
    const christmas = LocalDate.fromParts(2099, 12, 25);
    expect((await settings.addBlackoutDate(admin, { date: christmas, reason: "Navidad" })).ok).toBe(true);
    const duplicate = await settings.addBlackoutDate(admin, { date: christmas, reason: null });
    expect(duplicate.ok ? null : duplicate.error.code).toBe("BLACKOUT_DATE_EXISTS");
    const listed = await settings.listBlackoutDates(customer, LocalDate.fromParts(2099, 12, 1));
    expect(listed.map((b) => [b.date.toString(), b.reason])).toEqual([["2099-12-25", "Navidad"]]);
    expect(await settings.listBlackoutDates(customer, LocalDate.fromParts(2099, 12, 26))).toEqual([]);
    await settings.removeBlackoutDate(admin, christmas);
    expect(await settings.listBlackoutDates(customer, LocalDate.fromParts(2099, 12, 1))).toEqual([]);
  });
});
