import { beforeEach, describe, expect, it } from "vitest";
import type { Session } from "@/modules/identity";
import type { Clock } from "@/shared/kernel/clock";
import { LocalDate } from "@/shared/kernel/local-date";
import { Money } from "@/shared/kernel/money";
import type { OrderableFormat } from "../domain/order";
import { makeAddToCart, makeGetCart, makeRemoveCartLine, makeUpdateCartLine } from "./cart";
import { makeGetCheckout, makePlaceOrder } from "./checkout";
import {
  makeCancelMyOrder,
  makeChangeOrderStatus,
  makeGetMyOrder,
  makeListCustomerOrders,
  makeListMyOrders,
  makeRepeatOrder,
} from "./order-history";
import { makeAddBlackoutDate, makeGetDeliverySettings, makeRemoveBlackoutDate, makeUpdateDeliverySettings } from "./delivery-settings";
import {
  FakeCartRepository,
  FakeDeliverySettings,
  FakeOrderableFormats,
  FakeOrderingCustomers,
  FakeOrderingPrices,
  FakeOrderNotifier,
  FakeOrderRepository,
  fakeUuid,
} from "./testing/fakes";

// Monday 7 Dec 2026, 09:00 in Madrid (08:00 UTC): before the 12:00 cutoff.
const NOW = new Date("2026-12-07T08:00:00Z");
const clock: Clock = { now: () => NOW };
const timeZone = "Europe/Madrid";

const CUSTOMER_ID = fakeUuid("c000", 1);
const OTHER_CUSTOMER_ID = fakeUuid("c000", 2);
const customerSession = (customerId = CUSTOMER_ID, status: "ACTIVE" | "PENDING_APPROVAL" = "ACTIVE"): Session => ({
  userId: fakeUuid("b000", customerId === CUSTOMER_ID ? 1 : 2),
  email: "c@x.es",
  fullName: "C",
  role: "CUSTOMER",
  customer: { id: customerId, status, businessName: "Asadero" },
});
const admin: Session = { userId: fakeUuid("ad00", 1), email: "a@x.es", fullName: "A", role: "ADMIN", customer: null };
const customer = customerSession();

const KILO = fakeUuid("f000", 1);
const PACK = fakeUuid("f000", 2);
const OFF = fakeUuid("f000", 3);
const format = (formatId: string, over: Partial<OrderableFormat> = {}): OrderableFormat => ({
  formatId,
  productId: fakeUuid("e000", 1),
  productName: "Chorizo",
  sku: "CHO-1",
  formatName: "Kilo",
  unit: "KILOGRAM",
  decimals: 2,
  minimumMilli: 500,
  stepMilli: 250,
  vatRateBp: 1000,
  nominalWeightMilli: null,
  orderable: true,
  ...over,
});

let carts: FakeCartRepository;
let formats: FakeOrderableFormats;
let prices: FakeOrderingPrices;
let customers: FakeOrderingCustomers;
let settings: FakeDeliverySettings;
let orders: FakeOrderRepository;
let notifier: FakeOrderNotifier;

beforeEach(() => {
  notifier = new FakeOrderNotifier();
  carts = new FakeCartRepository();
  formats = new FakeOrderableFormats();
  prices = new FakeOrderingPrices();
  customers = new FakeOrderingCustomers();
  settings = new FakeDeliverySettings();
  orders = new FakeOrderRepository(carts);
  formats.formats.set(KILO, format(KILO));
  formats.formats.set(PACK, format(PACK, { productName: "Arepa", sku: "ARE-1", formatName: "Paquete 5", unit: "PACKAGE", decimals: 0, minimumMilli: 1000, stepMilli: 1000, vatRateBp: 400, nominalWeightMilli: 500 }));
  formats.formats.set(OFF, format(OFF, { orderable: false }));
  prices.prices.set(KILO, Money.fromCents(1250));
  prices.prices.set(PACK, Money.fromCents(450));
  prices.prices.set(OFF, Money.fromCents(100));
  customers.customers.set(CUSTOMER_ID, {
    id: CUSTOMER_ID,
    businessName: "Asadero El Fogón",
    taxId: "B12345674",
    priceListId: fakeUuid("d000", 1),
    deliveryAddress: { addressLine: "Calle Mayor 1", city: "Madrid", postalCode: "28001", province: "Madrid", instructions: "Puerta trasera" },
  });
});

const code = (result: { ok: boolean; error?: { code: string } }) => (result.ok ? null : (result.error?.code ?? null));
const details = (result: { ok: boolean; error?: { details?: unknown } }) => (result.ok ? null : result.error?.details);
const cartDeps = () => ({ carts, formats, prices });
const checkoutDeps = () => ({ carts, formats, prices, settings, customers, orders, clock, timeZone, notifier });

async function fillCart() {
  const add = makeAddToCart(cartDeps());
  expect((await add(customer, { formatId: KILO, quantity: "0,75" })).ok).toBe(true);
  expect((await add(customer, { formatId: PACK, quantity: "3" })).ok).toBe(true);
}

async function placeOrder(over: Record<string, unknown> = {}) {
  const cart = await carts.find({ userId: customer.userId }, CUSTOMER_ID);
  return makePlaceOrder(checkoutDeps())(customer, { deliveryDate: "2026-12-08", notes: "Antes de las 10", cartVersion: cart.version, ...over });
}

describe("cart", () => {
  it("is for active customers only", async () => {
    expect(code(await makeGetCart(cartDeps())(null))).toBe("AUTHENTICATION_REQUIRED");
    expect(code(await makeGetCart(cartDeps())(admin))).toBe("CUSTOMER_ROLE_REQUIRED");
    expect(code(await makeAddToCart(cartDeps())(customerSession(CUSTOMER_ID, "PENDING_APPROVAL"), { formatId: KILO, quantity: "1" }))).toBe(
      "CUSTOMER_NOT_ACTIVE",
    );
  });

  it("adds lines, sums repeated additions and prices them on the server", async () => {
    await fillCart();
    await makeAddToCart(cartDeps())(customer, { formatId: KILO, quantity: "0,25" });
    const result = await makeGetCart(cartDeps())(customer);
    if (!result.ok) throw new Error(result.error.code);
    expect(result.value.priced.lines.map((l) => [l.formatId, l.quantity.milli, l.lineNet?.cents])).toEqual([
      [KILO, 1000, 1250n],
      [PACK, 3000, 1350n],
    ]);
    // VAT 10 % of 12,50 = 1,25 ; 4 % of 13,50 = 0,54
    expect(result.value.priced.totals.total.cents).toBe(2600n + 179n);
  });

  it("explains quantities that break the format rule on the quantity field", async () => {
    const result = await makeAddToCart(cartDeps())(customer, { formatId: KILO, quantity: "0,3" });
    expect(code(result)).toBe("INVALID_INPUT");
    expect(details(result)).toEqual({ quantity: "quantity_below_minimum" });
    expect(details(await makeAddToCart(cartDeps())(customer, { formatId: KILO, quantity: "x" }))).toEqual({ quantity: "invalid_quantity_format" });
  });

  it("refuses formats that are unavailable, unpriced or unknown", async () => {
    prices.prices.delete(PACK);
    const add = makeAddToCart(cartDeps());
    expect(code(await add(customer, { formatId: OFF, quantity: "1" }))).toBe("FORMAT_NOT_ORDERABLE");
    expect(code(await add(customer, { formatId: PACK, quantity: "1" }))).toBe("FORMAT_NOT_ORDERABLE");
    expect(code(await add(customer, { formatId: fakeUuid("f000", 99), quantity: "1" }))).toBe("FORMAT_NOT_ORDERABLE");
    expect(code(await add(customer, { formatId: "nope", quantity: "1" }))).toBe("INVALID_INPUT");
  });

  it("limits the cart to 200 lines", async () => {
    carts.carts.set(CUSTOMER_ID, {
      customerId: CUSTOMER_ID,
      version: 1,
      lines: Array.from({ length: 200 }, (_, i) => ({ formatId: fakeUuid("9000", i + 100), quantityMilli: 1000 })),
    });
    expect(code(await makeAddToCart(cartDeps())(customer, { formatId: KILO, quantity: "1" }))).toBe("CART_FULL");
  });

  it("replaces a line's quantity and removes lines", async () => {
    await fillCart();
    expect((await makeUpdateCartLine(cartDeps())(customer, { formatId: KILO, quantity: "2" })).ok).toBe(true);
    expect((await carts.find({ userId: "" }, CUSTOMER_ID)).lines.find((l) => l.formatId === KILO)?.quantityMilli).toBe(2000);
    expect(code(await makeUpdateCartLine(cartDeps())(customer, { formatId: OFF, quantity: "1" }))).toBe("CART_LINE_NOT_FOUND");
    expect((await makeRemoveCartLine({ carts })(customer, KILO)).ok).toBe(true);
    expect((await carts.find({ userId: "" }, CUSTOMER_ID)).lines.map((l) => l.formatId)).toEqual([PACK]);
  });

  it("flags lines that stopped being orderable", async () => {
    await fillCart();
    formats.formats.set(PACK, format(PACK, { orderable: false }));
    const result = await makeGetCart(cartDeps())(customer);
    expect(result.ok && result.value.priced.lines.map((l) => l.problem)).toEqual([null, "NOT_AVAILABLE"]);
    expect(result.ok && result.value.priced.hasProblems).toBe(true);
  });
});

describe("checkout", () => {
  it("offers delivery dates from the configured schedule and blackout dates", async () => {
    await fillCart();
    await settings.addBlackoutDate({ userId: "" }, { date: LocalDate.fromParts(2026, 12, 8), reason: "Festivo" });
    const result = await makeGetCheckout(checkoutDeps())(customer);
    if (!result.ok) throw new Error(result.error.code);
    expect(result.value.deliveryDates.map(String).slice(0, 2)).toEqual(["2026-12-09", "2026-12-10"]);
    expect(result.value.minimumReached).toBe(true);
  });

  it("reports when the minimum order is not reached (net total)", async () => {
    await fillCart();
    settings.settings = { ...settings.settings, minimumOrder: Money.fromCents(5000) };
    const result = await makeGetCheckout(checkoutDeps())(customer);
    expect(result.ok && result.value.minimumReached).toBe(false);
  });
});

describe("placing an order", () => {
  it("creates a PENDING order priced on the server, with snapshots and totals, and empties the cart", async () => {
    await fillCart();
    const result = await placeOrder();
    if (!result.ok) throw new Error(result.error.code);
    expect(result.value.orderNumber).toBe("PED-2026-000001");
    const [order] = orders.placed;
    expect(order).toMatchObject({
      customerId: CUSTOMER_ID,
      placedByUserId: customer.userId,
      numberYear: 2026,
      customerBusinessName: "Asadero El Fogón",
      customerTaxId: "B12345674",
      notes: "Antes de las 10",
      priceListId: fakeUuid("d000", 1),
      placedAt: NOW,
    });
    expect(order?.requestedDeliveryDate.toString()).toBe("2026-12-08");
    expect(order?.deliveryAddress.instructions).toBe("Puerta trasera");
    expect(order?.items.map((i) => [i.productName, i.formatName, i.quantityMilli, i.unitPrice.cents, i.vatRateBp, i.lineNet.cents])).toEqual([
      ["Chorizo", "Kilo", 750, 1250n, 1000, 938n],
      ["Arepa", "Paquete 5", 3000, 450n, 400, 1350n],
    ]);
    // The nominal weight is copied as it was at checkout (ADR-0019 §2).
    expect(order?.items.map((i) => i.nominalWeightMilli)).toEqual([null, 500]);
    // Base 22,88 ; VAT 0,94 + 0,54 = 1,48 ; total 24,36
    expect([order?.taxBase.cents, order?.vatTotal.cents, order?.total.cents]).toEqual([2288n, 148n, 2436n]);
    expect((await carts.find({ userId: "" }, CUSTOMER_ID)).lines).toEqual([]);
  });

  it("ignores any price or total sent by the client", async () => {
    await fillCart();
    await placeOrder({ total: "0,01", unitPrice: "0", prices: { [KILO]: "0" } });
    expect(orders.placed[0]?.total.cents).toBe(2436n);
  });

  it("refuses an empty cart, invalid lines, unavailable dates and a minimum not reached", async () => {
    expect(code(await placeOrder())).toBe("CART_EMPTY");
    await fillCart();
    expect(code(await placeOrder({ deliveryDate: "2026-12-07" }))).toBe("DELIVERY_DATE_NOT_AVAILABLE");
    expect(code(await placeOrder({ deliveryDate: "2026-12-12" }))).toBe("DELIVERY_DATE_NOT_AVAILABLE");
    expect(code(await placeOrder({ deliveryDate: "mañana" }))).toBe("DELIVERY_DATE_NOT_AVAILABLE");
    settings.settings = { ...settings.settings, minimumOrder: Money.fromCents(5000) };
    expect(code(await placeOrder())).toBe("MINIMUM_ORDER_NOT_REACHED");
    settings.settings = { ...settings.settings, minimumOrder: Money.zero() };
    formats.formats.set(PACK, format(PACK, { orderable: false }));
    expect(code(await placeOrder())).toBe("CART_HAS_INVALID_LINES");
    expect(orders.placed).toEqual([]);
  });

  it("refuses a stale cart version (double submission or another tab)", async () => {
    await fillCart();
    expect(code(await placeOrder({ cartVersion: 1 }))).toBe("CART_CHANGED");
    expect((await placeOrder()).ok).toBe(true);
    // The same submission again: the cart was emptied.
    expect(code(await placeOrder({ cartVersion: 2 }))).toBe("CART_EMPTY");
  });

  it("validates notes length", async () => {
    await fillCart();
    expect(details(await placeOrder({ notes: "x".repeat(501) }))).toEqual({ notes: "too_long" });
  });
});

describe("order history, repeat and cancel", () => {
  async function placed() {
    await fillCart();
    const result = await placeOrder();
    if (!result.ok) throw new Error(result.error.code);
    return result.value.orderId;
  }

  it("lists and shows only the customer's own orders, with the VAT breakdown", async () => {
    const orderId = await placed();
    const list = await makeListMyOrders({ orders })(customer, {});
    expect(list.ok && list.value.items.map((o) => o.orderNumber)).toEqual(["PED-2026-000001"]);
    const detail = await makeGetMyOrder({ orders })(customer, orderId);
    if (!detail.ok) throw new Error(detail.error.code);
    expect(detail.value.breakdown.map((b) => [b.vatRate.basisPoints, b.taxBase.cents, b.vatAmount.cents])).toEqual([
      [1000, 938n, 94n],
      [400, 1350n, 54n],
    ]);
    expect(detail.value.canCancel).toBe(true);
    const other = customerSession(OTHER_CUSTOMER_ID);
    expect(code(await makeGetMyOrder({ orders })(other, orderId))).toBe("ORDER_NOT_FOUND");
    expect(code(await makeGetMyOrder({ orders })(customer, "nope"))).toBe("ORDER_NOT_FOUND");
  });

  it("lets the customer cancel a PENDING order once, recording history", async () => {
    const orderId = await placed();
    const cancel = makeCancelMyOrder({ orders, clock });
    expect((await cancel(customer, orderId, { reason: "Me equivoqué" })).ok).toBe(true);
    const order = orders.orders.get(orderId);
    expect(order?.status).toBe("CANCELLED");
    expect(order?.history.at(-1)).toMatchObject({ fromStatus: "PENDING", toStatus: "CANCELLED", changedByRole: "CUSTOMER", reason: "Me equivoqué" });
    expect(code(await cancel(customer, orderId, {}))).toBe("INVALID_STATUS_TRANSITION");
    expect(code(await cancel(customerSession(OTHER_CUSTOMER_ID), orderId, {}))).toBe("ORDER_NOT_FOUND");
  });

  it("does not let the customer cancel once the order is confirmed", async () => {
    const orderId = await placed();
    expect((await makeChangeOrderStatus({ orders, clock, notifier })(admin, orderId, { to: "CONFIRMED" })).ok).toBe(true);
    expect(code(await makeCancelMyOrder({ orders, clock })(customer, orderId, {}))).toBe("STATUS_CHANGE_NOT_ALLOWED");
  });

  it("lets admins move orders along ADR-0010, requiring a reason to cancel", async () => {
    const orderId = await placed();
    const change = makeChangeOrderStatus({ orders, clock, notifier });
    expect(code(await change(customer, orderId, { to: "CONFIRMED" }))).toBe("ADMIN_ROLE_REQUIRED");
    expect(code(await change(admin, orderId, { to: "DELIVERED" }))).toBe("INVALID_STATUS_TRANSITION");
    expect(code(await change(admin, orderId, { to: "NOPE" }))).toBe("INVALID_INPUT");
    expect(code(await change(admin, orderId, { to: "CANCELLED" }))).toBe("CANCELLATION_REASON_REQUIRED");
    expect((await change(admin, orderId, { to: "CANCELLED", reason: "Sin stock" })).ok).toBe(true);
    expect(code(await change(admin, fakeUuid("a000", 99), { to: "CONFIRMED" }))).toBe("ORDER_NOT_FOUND");
  });

  it("repeats an order into the cart with current prices, skipping what can no longer be ordered", async () => {
    const orderId = await placed();
    await makeAddToCart(cartDeps())(customer, { formatId: KILO, quantity: "0,5" });
    formats.formats.set(PACK, format(PACK, { productName: "Arepa", formatName: "Paquete 5", orderable: false }));
    const result = await makeRepeatOrder({ orders, carts, formats, prices })(customer, orderId);
    expect(result.ok && result.value).toEqual({ added: 1, skipped: ["Arepa · Paquete 5"] });
    const cart = await carts.find({ userId: "" }, CUSTOMER_ID);
    expect(cart.lines).toEqual([{ formatId: KILO, quantityMilli: 1250 }]);
    expect(code(await makeRepeatOrder({ orders, carts, formats, prices })(customerSession(OTHER_CUSTOMER_ID), orderId))).toBe("ORDER_NOT_FOUND");
  });

  it("lets admins list a customer's orders", async () => {
    await placed();
    expect(code(await makeListCustomerOrders({ orders })(customer, CUSTOMER_ID, {}))).toBe("ADMIN_ROLE_REQUIRED");
    const result = await makeListCustomerOrders({ orders })(admin, CUSTOMER_ID, {});
    expect(result.ok && result.value.total).toBe(1);
  });
});

describe("e-mail notifications (ADR-0022)", () => {
  async function placedOrder() {
    await makeAddToCart(cartDeps())(customer, { formatId: KILO, quantity: "0,75" });
    await makeAddToCart(cartDeps())(customer, { formatId: PACK, quantity: "3" });
    const result = await placeOrder();
    if (!result.ok) throw new Error(result.error.code);
    return result.value;
  }

  it("announces a placed order with its number, date and total", async () => {
    const { orderId, orderNumber } = await placedOrder();
    const order = await orders.findById({ userId: "" }, orderId);
    expect(notifier.events).toEqual([
      {
        type: "orderPlaced",
        actor: customer.userId,
        notice: {
          orderId,
          orderNumber,
          customerId: CUSTOMER_ID,
          businessName: order?.customerBusinessName,
          deliveryDate: "2026-12-08",
          total: order?.total.toDecimalString(),
        },
      },
    ]);
  });

  it("sends nothing when the order is not placed", async () => {
    expect((await placeOrder()).ok).toBe(false);
    expect(notifier.events).toEqual([]);
  });

  it("tells the customer when the office confirms, sends out or cancels the order, and not for internal steps", async () => {
    const { orderId } = await placedOrder();
    notifier.events.length = 0;
    const change = makeChangeOrderStatus({ orders, clock, notifier });
    for (const to of ["CONFIRMED", "PREPARING", "READY_FOR_DELIVERY", "IN_DELIVERY"]) {
      expect((await change(admin, orderId, { to })).ok).toBe(true);
    }
    expect(notifier.events.map((e) => ("status" in e.notice ? e.notice.status : null))).toEqual(["CONFIRMED", "IN_DELIVERY"]);

    const other = await placedOrder();
    notifier.events.length = 0;
    await change(admin, other.orderId, { to: "CANCELLED", reason: "Cierre por obras" });
    expect(notifier.events[0]?.notice).toMatchObject({ status: "CANCELLED", reason: "Cierre por obras", orderId: other.orderId });
  });

  it("sends nothing when the customer cancels their own order or the change is refused", async () => {
    const { orderId } = await placedOrder();
    notifier.events.length = 0;
    await makeCancelMyOrder({ orders, clock })(customer, orderId, {});
    await makeChangeOrderStatus({ orders, clock, notifier })(admin, orderId, { to: "CONFIRMED" });
    expect(notifier.events).toEqual([]);
  });
});

describe("delivery settings", () => {
  const deps = () => ({ settings, clock, timeZone });

  it("is admin-only", async () => {
    expect(code(await makeGetDeliverySettings(deps())(customer))).toBe("ADMIN_ROLE_REQUIRED");
    expect(code(await makeUpdateDeliverySettings(deps())(customer, {}))).toBe("ADMIN_ROLE_REQUIRED");
  });

  it("saves a valid schedule and minimum", async () => {
    const result = await makeUpdateDeliverySettings(deps())(admin, {
      deliveryWeekdays: ["2", "4"],
      cutoffTime: "14:30",
      leadDays: "2",
      horizonDays: "21",
      minimumOrder: "60,50",
    });
    expect(result.ok).toBe(true);
    expect(settings.settings.schedule).toEqual({ deliveryWeekdays: [2, 4], cutoffMinutes: 14 * 60 + 30, leadDays: 2, horizonDays: 21 });
    expect(settings.settings.minimumOrder.cents).toBe(6050n);
  });

  it("reports schedule and amount errors per field", async () => {
    const update = makeUpdateDeliverySettings(deps());
    const base = { deliveryWeekdays: ["1"], cutoffTime: "12:00", leadDays: "1", horizonDays: "30", minimumOrder: "" };
    expect(details(await update(admin, { ...base, deliveryWeekdays: undefined }))).toEqual({ deliveryWeekdays: "invalid_delivery_weekdays" });
    expect(details(await update(admin, { ...base, cutoffTime: "25:00" }))).toEqual({ cutoffTime: "invalid_time" });
    expect(details(await update(admin, { ...base, horizonDays: "0" }))).toEqual({ horizonDays: "invalid_horizon_days" });
    expect(details(await update(admin, { ...base, minimumOrder: "-5" }))).toEqual({ minimumOrder: "invalid_amount" });
    expect(details(await update(admin, { ...base, minimumOrder: "abc" }))).toEqual({ minimumOrder: "invalid_amount" });
  });

  it("adds and removes blackout dates, refusing past or duplicate dates", async () => {
    const add = makeAddBlackoutDate(deps());
    expect((await add(admin, { date: "2026-12-25", reason: "Navidad" })).ok).toBe(true);
    expect(code(await add(admin, { date: "2026-12-25" }))).toBe("BLACKOUT_DATE_EXISTS");
    expect(code(await add(admin, { date: "2026-12-06" }))).toBe("BLACKOUT_DATE_IN_PAST");
    expect(details(await add(admin, { date: "25/12/2026" }))).toEqual({ date: "invalid_date" });
    const view = await makeGetDeliverySettings(deps())(admin);
    expect(view.ok && view.value.blackoutDates.map((b) => [b.date.toString(), b.reason])).toEqual([["2026-12-25", "Navidad"]]);
    expect((await makeRemoveBlackoutDate(deps())(admin, "2026-12-25")).ok).toBe(true);
    expect(settings.blackouts.size).toBe(0);
  });
});
