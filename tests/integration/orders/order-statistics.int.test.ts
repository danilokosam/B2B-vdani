import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { DrizzleOrderStatisticsRepository } from "@/modules/orders/infrastructure/drizzle-order-statistics-repository";
import type { DatabaseHandle } from "@/shared/infrastructure/db/client";
import { LocalDate } from "@/shared/kernel/local-date";
import { TestData } from "../support/fixtures";
import { createTestDatabase } from "../support/test-database";

/** Aggregates behind /admin/estadisticas (ADR-0031). Dates in 2097: no other suite uses them. */
let handle: DatabaseHandle;
let data: TestData;
let statistics: DrizzleOrderStatisticsRepository;
let admin: { userId: string };
let customerA: { customerId: string; userId: string };
let customerB: { customerId: string; userId: string };
let chorizo: { productId: string; formatId: string };
let arepa: { productId: string; formatId: string };

const day = (iso: string) => {
  const parsed = LocalDate.parse(iso);
  if (!parsed.ok) throw new Error(iso);
  return parsed.value;
};
// Mondays.
const WEEK_1 = "2097-03-04";
const WEEK_2 = "2097-03-11";
const range = { from: day(WEEK_1), to: day("2097-03-17") };

beforeAll(async () => {
  handle = createTestDatabase(2);
  data = new TestData(handle.db);
  statistics = new DrizzleOrderStatisticsRepository(handle.db);
  const list = await data.priceList();
  customerA = await data.activeCustomer(list);
  customerB = await data.activeCustomer(list);
  admin = { userId: await data.admin() };
  const product = await data.product();
  chorizo = { productId: product, formatId: await data.format(product, { name: "Kilo" }) };
  arepa = { productId: product, formatId: await data.format(product) };
  // Each fixture order: tax base 10,00 €, one line of 1 unit at 10,00 €.
  await data.order(customerA, chorizo, { status: "CONFIRMED", deliveryDate: "2097-03-06", businessName: "Asadero Antiguo" }); // Wednesday, week 1
  await data.order(customerA, chorizo, { status: "DELIVERED", deliveryDate: "2097-03-10", businessName: "Asadero Nuevo" }); // Sunday, week 1
  await data.order(customerB, arepa, { status: "PENDING", deliveryDate: "2097-03-11", businessName: "Bar Bravo" }); // Monday, week 2
  await data.order(customerB, chorizo, { status: "CANCELLED", deliveryDate: "2097-03-12", businessName: "Bar Bravo" });
  await data.order(customerB, chorizo, { status: "CONFIRMED", deliveryDate: "2097-03-18", businessName: "Bar Bravo" }); // outside the range
});

afterAll(async () => {
  await data.cleanup();
  await handle.close();
});

describe("DrizzleOrderStatisticsRepository", () => {
  it("totals non-cancelled orders per ISO week of delivery date", async () => {
    const weeks = await statistics.weeklyTotals(admin, range);
    expect(weeks.map((week) => [week.weekStart.toString(), week.net.cents, week.orderCount])).toEqual([
      [WEEK_1, 2000n, 2],
      [WEEK_2, 1000n, 1],
    ]);
  });

  it("ranks formats by amount with their quantities, never mixing formats", async () => {
    const formats = await statistics.topFormats(admin, range, 10);
    expect(formats.map((format) => [format.formatId, format.unit, format.quantityMilli, format.net.cents, format.orderCount])).toEqual([
      [chorizo.formatId, "PACKAGE", 2000, 2000n, 2],
      [arepa.formatId, "PACKAGE", 1000, 1000n, 1],
    ]);
    expect(await statistics.topFormats(admin, range, 1)).toHaveLength(1);
  });

  it("ranks customers by amount with the newest name and last delivery date", async () => {
    const customers = await statistics.topCustomers(admin, range, 10);
    expect(customers.map((c) => [c.customerId, c.businessName, c.net.cents, c.orderCount, c.lastDeliveryDate.toString()])).toEqual([
      [customerA.customerId, "Asadero Nuevo", 2000n, 2, "2097-03-10"],
      [customerB.customerId, "Bar Bravo", 1000n, 1, "2097-03-11"],
    ]);
  });

  it("finds customers whose latest order is on or before a date, oldest first", async () => {
    const ids = [customerA.customerId, customerB.customerId];
    const query = (onOrBefore: string) => statistics.customersLastOrderedBefore(admin, { customerIds: ids, onOrBefore: day(onOrBefore), limit: 20 });
    // B's latest non-cancelled order is the 18th.
    expect((await query("2097-03-17")).map((c) => [c.customerId, c.lastDeliveryDate.toString()])).toEqual([[customerA.customerId, "2097-03-10"]]);
    expect((await query("2097-03-18")).map((c) => c.customerId)).toEqual([customerA.customerId, customerB.customerId]);
    expect(await statistics.customersLastOrderedBefore(admin, { customerIds: [], onOrBefore: day("2097-03-18"), limit: 20 })).toEqual([]);
  });

  it("counts pending orders and the day's non-cancelled orders", async () => {
    expect((await statistics.highlightCounts(admin, day("2097-03-12"))).forDate).toBe(0);
    const counts = await statistics.highlightCounts(admin, day("2097-03-11"));
    expect(counts.forDate).toBe(1);
    // Other suites create pending orders too: at least ours is counted.
    expect(counts.pending).toBeGreaterThanOrEqual(1);
  });

  it("is still limited by RLS: a customer only aggregates its own orders", async () => {
    const weeks = await statistics.weeklyTotals(customerB, range);
    expect(weeks.map((week) => [week.weekStart.toString(), week.net.cents])).toEqual([[WEEK_2, 1000n]]);
  });
});
