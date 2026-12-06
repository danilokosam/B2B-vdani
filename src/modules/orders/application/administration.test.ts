import { beforeEach, describe, expect, it } from "vitest";
import type { Session } from "@/modules/identity";
import type { Clock } from "@/shared/kernel/clock";
import { LocalDate } from "@/shared/kernel/local-date";
import { Money } from "@/shared/kernel/money";
import type { OrderStatus } from "../domain/order-status";
import { ADMIN_ORDER_PAGE_SIZE, makeGetConsolidation, makeGetOrderForAdmin, makeListOrders } from "./administration";
import type { OrderDetail } from "./ports";
import { FakeCartRepository, FakeOrderRepository, FakeRouteCustomers, fakeUuid } from "./testing/fakes";

// Monday 7 Dec 2026, 00:30 in Madrid (23:30 UTC on the 6th): "today" is the 7th in the business time zone.
const NOW = new Date("2026-12-06T23:30:00Z");
const clock: Clock = { now: () => NOW };
const timeZone = "Europe/Madrid";
const admin: Session = { userId: fakeUuid("ad00", 1), email: "a@x.es", fullName: "A", role: "ADMIN", customer: null };
const customerSession: Session = {
  userId: fakeUuid("b000", 1),
  email: "c@x.es",
  fullName: "C",
  role: "CUSTOMER",
  customer: { id: fakeUuid("c000", 1), status: "ACTIVE", businessName: "Asadero" },
};
const ROUTE = fakeUuid("0d00", 1);
const KILO = fakeUuid("f000", 1);
const PACK = fakeUuid("f000", 2);

let orders: FakeOrderRepository;
let routes: FakeRouteCustomers;
let sequence = 0;

function seedOrder(over: { status?: OrderStatus; date?: string; customer?: number; business?: string } = {}): OrderDetail {
  sequence += 1;
  const date = LocalDate.parse(over.date ?? "2026-12-07");
  if (!date.ok) throw new Error("bad test date");
  const customerId = fakeUuid("c000", over.customer ?? 1);
  const order: OrderDetail = {
    id: fakeUuid("a000", sequence),
    orderNumber: `PED-2026-${String(sequence).padStart(6, "0")}`,
    status: over.status ?? "CONFIRMED",
    placedAt: new Date(`2026-12-0${(sequence % 5) + 1}T09:00:00Z`),
    requestedDeliveryDate: date.value,
    total: Money.fromCents(1100),
    itemCount: 2,
    customerId,
    customerBusinessName: over.business ?? "Asadero El Fogón",
    customerTaxId: "B12345674",
    deliveryAddress: { addressLine: "Calle Mayor 1", city: "Madrid", postalCode: "28001", province: "Madrid", instructions: null },
    notes: null,
    taxBase: Money.fromCents(1000),
    vatTotal: Money.fromCents(100),
    items: [
      { id: fakeUuid("i000", sequence * 10 + 1), productId: fakeUuid("e000", 1), formatId: KILO, productName: "Chorizo", sku: "CHO-1", formatName: "Kilo", unit: "KILOGRAM", decimals: 2, nominalWeightMilli: null, quantityMilli: 500, unitPrice: Money.fromCents(1000), vatRateBp: 1000, lineNet: Money.fromCents(500) },
      { id: fakeUuid("i000", sequence * 10 + 2), productId: fakeUuid("e000", 2), formatId: PACK, productName: "Arepa", sku: "ARE-1", formatName: "Paquete", unit: "PACKAGE", decimals: 0, nominalWeightMilli: 500, quantityMilli: 1000, unitPrice: Money.fromCents(500), vatRateBp: 1000, lineNet: Money.fromCents(500) },
    ],
    history: [{ fromStatus: null, toStatus: "PENDING", changedByRole: "CUSTOMER", reason: null, changedAt: NOW }],
  };
  orders.orders.set(order.id, order);
  return order;
}

beforeEach(() => {
  orders = new FakeOrderRepository(new FakeCartRepository());
  routes = new FakeRouteCustomers();
  sequence = 0;
});

const code = (result: { ok: boolean; error?: { code: string } }) => (result.ok ? null : (result.error?.code ?? null));
const details = (result: { ok: boolean; error?: { details?: unknown } }) => (result.ok ? null : result.error?.details);
const numbers = (result: { ok: boolean; value?: { items: readonly { orderNumber: string }[] } }) =>
  result.ok ? result.value?.items.map((o) => o.orderNumber) : null;

describe("admin order list", () => {
  it("is for admins only", async () => {
    expect(code(await makeListOrders({ orders, routes })(customerSession, {}))).toBe("ADMIN_ROLE_REQUIRED");
    expect(code(await makeListOrders({ orders, routes })(null, {}))).toBe("AUTHENTICATION_REQUIRED");
  });

  it("filters by status, delivery date, customer or number, and route", async () => {
    const pending = seedOrder({ status: "PENDING" });
    const tomorrow = seedOrder({ date: "2026-12-08", customer: 2, business: "Panadería Sol" });
    seedOrder({ status: "CANCELLED" });
    routes.routes.set(ROUTE, [fakeUuid("c000", 2)]);
    const list = makeListOrders({ orders, routes });

    expect(numbers(await list(admin, {}))).toHaveLength(3);
    expect(numbers(await list(admin, { status: "PENDING" }))).toEqual([pending.orderNumber]);
    expect(numbers(await list(admin, { date: "2026-12-08" }))).toEqual([tomorrow.orderNumber]);
    expect(numbers(await list(admin, { search: "panadería" }))).toEqual([tomorrow.orderNumber]);
    expect(numbers(await list(admin, { search: pending.orderNumber.toLowerCase() }))).toEqual([pending.orderNumber]);
    expect(numbers(await list(admin, { route: ROUTE }))).toEqual([tomorrow.orderNumber]);
    // An unknown route shows nothing rather than everything.
    expect(numbers(await list(admin, { route: fakeUuid("0d00", 9) }))).toEqual([]);
    // Empty filters from a GET form are ignored.
    expect(numbers(await list(admin, { status: "", date: "", search: "", route: "", page: "" }))).toHaveLength(3);
  });

  it("explains invalid filters", async () => {
    const list = makeListOrders({ orders, routes });
    expect(details(await list(admin, { date: "mañana" }))).toEqual({ date: "invalid_date" });
    expect(details(await list(admin, { status: "LOST" }))).toEqual({ status: "invalid_option" });
  });

  it("pages results", async () => {
    for (let i = 0; i < ADMIN_ORDER_PAGE_SIZE + 3; i += 1) seedOrder();
    const second = await makeListOrders({ orders, routes })(admin, { page: "2" });
    expect(second.ok && [second.value.items.length, second.value.total]).toEqual([3, ADMIN_ORDER_PAGE_SIZE + 3]);
  });
});

describe("admin order detail", () => {
  it("returns the order with its VAT breakdown and the allowed next statuses", async () => {
    const order = seedOrder({ status: "PREPARING" });
    const result = await makeGetOrderForAdmin({ orders })(admin, order.id);
    expect(result.ok && result.value.nextStatuses).toEqual(["READY_FOR_DELIVERY", "CANCELLED"]);
    expect(result.ok && result.value.breakdown.map((entry) => entry.vatAmount.cents)).toEqual([100n]);
  });

  it("treats unknown and malformed ids alike, and is for admins only", async () => {
    expect(code(await makeGetOrderForAdmin({ orders })(admin, "x"))).toBe("ORDER_NOT_FOUND");
    expect(code(await makeGetOrderForAdmin({ orders })(admin, fakeUuid("a000", 99)))).toBe("ORDER_NOT_FOUND");
    expect(code(await makeGetOrderForAdmin({ orders })(customerSession, seedOrder().id))).toBe("ADMIN_ROLE_REQUIRED");
  });
});

describe("preparation consolidation", () => {
  const deps = () => ({ orders, clock, timeZone });

  it("defaults to today in the business time zone and excludes PENDING", async () => {
    seedOrder({ status: "CONFIRMED" });
    seedOrder({ status: "READY_FOR_DELIVERY" });
    seedOrder({ status: "PENDING" });
    seedOrder({ status: "DELIVERED" });
    seedOrder({ status: "CONFIRMED", date: "2026-12-08" });
    const result = await makeGetConsolidation(deps())(admin, {});
    if (!result.ok) throw new Error(result.error.code);
    expect(result.value.date.toString()).toBe("2026-12-07");
    expect(result.value.includePending).toBe(false);
    expect(result.value.lines.map((line) => [line.formatName, line.totalMilli, line.orderCount])).toEqual([
      ["Paquete", 2000, 2],
      ["Kilo", 1000, 2],
    ]);
  });

  it("includes PENDING on request, for a chosen date", async () => {
    seedOrder({ status: "PENDING", date: "2026-12-09" });
    const result = await makeGetConsolidation(deps())(admin, { date: "2026-12-09", includePending: "on" });
    expect(result.ok && result.value.lines.map((line) => line.orderCount)).toEqual([1, 1]);
    const without = await makeGetConsolidation(deps())(admin, { date: "2026-12-09" });
    expect(without.ok && without.value.lines).toEqual([]);
  });

  it("explains an invalid date and is for admins only", async () => {
    expect(details(await makeGetConsolidation(deps())(admin, { date: "31/12" }))).toEqual({ date: "invalid_date" });
    expect(code(await makeGetConsolidation(deps())(customerSession, {}))).toBe("ADMIN_ROLE_REQUIRED");
  });
});
