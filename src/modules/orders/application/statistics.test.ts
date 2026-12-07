import { beforeEach, describe, expect, it } from "vitest";
import type { Session } from "@/modules/identity";
import type { Clock } from "@/shared/kernel/clock";
import { LocalDate } from "@/shared/kernel/local-date";
import { Money } from "@/shared/kernel/money";
import { makeGetOrderHighlights, makeGetOrderStatistics } from "./statistics";
import { FakeActiveCustomers, FakeOrderStatistics, fakeUuid } from "./testing/fakes";

// Wednesday 9 Dec 2026, 00:30 in Madrid (23:30 UTC on the 8th): "today" is the 9th in the business time zone.
const clock: Clock = { now: () => new Date("2026-12-08T23:30:00Z") };
const timeZone = "Europe/Madrid";
const admin: Session = { userId: fakeUuid("ad00", 1), email: "a@x.es", fullName: "A", role: "ADMIN", customer: null };
const customerSession: Session = {
  userId: fakeUuid("b000", 1),
  email: "c@x.es",
  fullName: "C",
  role: "CUSTOMER",
  customer: { id: fakeUuid("c000", 1), status: "ACTIVE", businessName: "Asadero" },
};
const day = (iso: string) => {
  const parsed = LocalDate.parse(iso);
  if (!parsed.ok) throw new Error(iso);
  return parsed.value;
};

let statistics: FakeOrderStatistics;
let customers: FakeActiveCustomers;
beforeEach(() => {
  statistics = new FakeOrderStatistics();
  customers = new FakeActiveCustomers();
});

describe("getOrderStatistics", () => {
  const useCase = () => makeGetOrderStatistics({ statistics, customers, clock, timeZone });

  it("is for admins only", async () => {
    expect((await useCase()(null, {})).ok).toBe(false);
    const forbidden = await useCase()(customerSession, {});
    expect(!forbidden.ok && forbidden.error.code).toBe("ADMIN_ROLE_REQUIRED");
    expect(statistics.ranges).toEqual([]);
  });

  it("covers the last 12 weeks by default, in the business time zone", async () => {
    const result = await useCase()(admin, { weeks: "nonsense" });
    if (!result.ok) throw new Error(result.error.code);
    expect(result.value.weeks).toBe(12);
    expect(result.value.from.toString()).toBe("2026-09-21");
    expect(result.value.to.toString()).toBe("2026-12-13");
    expect(result.value.weekly).toHaveLength(12);
    expect(result.value.currentWeek.toString()).toBe("2026-12-07");
    const asked = statistics.ranges.map((range) => `${range.from.toString()}..${range.to.toString()}`);
    expect(asked.filter((range) => range === "2026-09-21..2026-12-13")).toHaveLength(3);
    // Orders already placed for later weeks: 13 weeks from next Monday.
    expect(asked).toContain("2026-12-14..2027-03-14");
  });

  it("fills empty weeks and totals the period exactly", async () => {
    statistics.weeks = [
      { weekStart: day("2026-11-30"), net: Money.fromCents(10_000), orderCount: 2 },
      { weekStart: day("2026-12-07"), net: Money.fromCents(5_001), orderCount: 1 },
    ];
    const result = await useCase()(admin, { weeks: "4" });
    if (!result.ok) throw new Error(result.error.code);
    expect(result.value.weekly.map((week) => week.net.cents)).toEqual([0n, 0n, 10_000n, 5_001n]);
    expect(result.value.totals.net.cents).toBe(15_001n);
    expect(result.value.totals.orderCount).toBe(3);
    // 150.01 / 3 = 50.0033… → 50.00
    expect(result.value.totals.averageOrder?.cents).toBe(5_000n);
  });

  it("shows orders already placed for later weeks apart, only the weeks that have some", async () => {
    statistics.weeksByFrom.set("2026-12-14", [
      { weekStart: day("2026-12-14"), net: Money.fromCents(7_000), orderCount: 2 },
      { weekStart: day("2026-12-28"), net: Money.fromCents(1_000), orderCount: 1 },
    ]);
    const result = await useCase()(admin, {});
    if (!result.ok) throw new Error(result.error.code);
    expect(result.value.upcoming.from.toString()).toBe("2026-12-14");
    expect(result.value.upcoming.weeks.map((week) => [week.weekStart.toString(), week.net.cents])).toEqual([
      ["2026-12-14", 7_000n],
      ["2026-12-28", 1_000n],
    ]);
    expect(result.value.upcoming.net.cents).toBe(8_000n);
    expect(result.value.upcoming.orderCount).toBe(3);
    // Never mixed into the period's totals.
    expect(result.value.totals.net.isZero()).toBe(true);
  });

  it("has no average order when the period has no orders", async () => {
    const result = await useCase()(admin, {});
    if (!result.ok) throw new Error(result.error.code);
    expect(result.value.totals.orderCount).toBe(0);
    expect(result.value.totals.averageOrder).toBeNull();
  });

  it("lists active customers 30+ days without orders, with the days since", async () => {
    customers.ids = [fakeUuid("c000", 1), fakeUuid("c000", 2)];
    statistics.lastOrders = [{ customerId: fakeUuid("c000", 1), businessName: "Panadería Sol", lastDeliveryDate: day("2026-10-30") }];
    const result = await useCase()(admin, {});
    if (!result.ok) throw new Error(result.error.code);
    expect(statistics.lastOrderQueries).toEqual([{ customerIds: customers.ids, onOrBefore: "2026-11-09", limit: 20 }]);
    expect(result.value.inactiveCustomers).toEqual([
      { customerId: fakeUuid("c000", 1), businessName: "Panadería Sol", lastDeliveryDate: day("2026-10-30"), daysSince: 40 },
    ]);
  });

  it("does not query last orders when no customer is active", async () => {
    const result = await useCase()(admin, {});
    if (!result.ok) throw new Error(result.error.code);
    expect(result.value.inactiveCustomers).toEqual([]);
    expect(statistics.lastOrderQueries).toEqual([]);
  });
});

describe("getOrderHighlights", () => {
  const useCase = () => makeGetOrderHighlights({ statistics, clock, timeZone });

  it("is for admins only", async () => {
    const forbidden = await useCase()(customerSession);
    expect(!forbidden.ok && forbidden.error.code).toBe("ADMIN_ROLE_REQUIRED");
  });

  it("counts today's work and compares this week with the last one", async () => {
    statistics.counts = { pending: 3, forDate: 5 };
    statistics.weeks = [
      { weekStart: day("2026-11-30"), net: Money.fromCents(20_000), orderCount: 4 },
      { weekStart: day("2026-12-07"), net: Money.fromCents(25_000), orderCount: 5 },
    ];
    const result = await useCase()(admin);
    if (!result.ok) throw new Error(result.error.code);
    expect(statistics.countDates.map(String)).toEqual(["2026-12-09"]);
    expect(statistics.ranges.map((range) => `${range.from.toString()}..${range.to.toString()}`)).toEqual(["2026-11-30..2026-12-13"]);
    expect(result.value).toMatchObject({ pendingOrders: 3, ordersToday: 5, changeBasisPoints: 2500 });
    expect(result.value.today.toString()).toBe("2026-12-09");
    expect(result.value.thisWeek.cents).toBe(25_000n);
    expect(result.value.lastWeek.cents).toBe(20_000n);
  });

  it("gives no change when last week had nothing", async () => {
    statistics.weeks = [{ weekStart: day("2026-12-07"), net: Money.fromCents(1_000), orderCount: 1 }];
    const result = await useCase()(admin);
    if (!result.ok) throw new Error(result.error.code);
    expect(result.value.lastWeek.isZero()).toBe(true);
    expect(result.value.changeBasisPoints).toBeNull();
  });
});
