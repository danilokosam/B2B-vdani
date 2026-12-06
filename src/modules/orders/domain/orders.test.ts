import { describe, expect, it } from "vitest";
import { LocalDate } from "@/shared/kernel/local-date";
import { Money } from "@/shared/kernel/money";
import { Quantity } from "@/shared/kernel/quantity";
import { addToCartQuantity, MAX_CART_LINES } from "./cart";
import { availableDeliveryDates, checkDeliveryDate, createDeliverySchedule, type DeliverySchedule } from "./delivery-date-policy";
import { checkMinimumOrder, formatOrderNumber, priceCart, type OrderableFormat } from "./order";
import { checkStatusTransition, isTerminal, ORDER_STATUSES, type OrderStatus } from "./order-status";

const code = (result: { ok: boolean; error?: { code: string } }) => (result.ok ? null : (result.error?.code ?? null));
const d = (iso: string) => {
  const parsed = LocalDate.parse(iso);
  if (!parsed.ok) throw new Error(iso);
  return parsed.value;
};

describe("order status transitions (ADR-0010)", () => {
  const MAIN_FLOW: [OrderStatus, OrderStatus][] = [
    ["PENDING", "CONFIRMED"],
    ["CONFIRMED", "PREPARING"],
    ["PREPARING", "READY_FOR_DELIVERY"],
    ["READY_FOR_DELIVERY", "IN_DELIVERY"],
    ["IN_DELIVERY", "DELIVERED"],
  ];
  const ADMIN_CANCELLABLE: OrderStatus[] = ["PENDING", "CONFIRMED", "PREPARING", "READY_FOR_DELIVERY", "IN_DELIVERY"];

  it("lets an admin follow the main flow one step at a time", () => {
    for (const [from, to] of MAIN_FLOW) expect(code(checkStatusTransition({ from, to, role: "ADMIN" }))).toBeNull();
  });

  it("lets an admin cancel any non-terminal order, with a reason", () => {
    for (const from of ADMIN_CANCELLABLE) {
      expect(code(checkStatusTransition({ from, to: "CANCELLED", role: "ADMIN", reason: "Sin stock" }))).toBeNull();
      expect(code(checkStatusTransition({ from, to: "CANCELLED", role: "ADMIN" }))).toBe("CANCELLATION_REASON_REQUIRED");
      expect(code(checkStatusTransition({ from, to: "CANCELLED", role: "ADMIN", reason: "   " }))).toBe("CANCELLATION_REASON_REQUIRED");
    }
  });

  it("lets a customer cancel only a PENDING order, reason optional", () => {
    expect(code(checkStatusTransition({ from: "PENDING", to: "CANCELLED", role: "CUSTOMER" }))).toBeNull();
    for (const from of ADMIN_CANCELLABLE.filter((s) => s !== "PENDING")) {
      expect(code(checkStatusTransition({ from, to: "CANCELLED", role: "CUSTOMER" }))).toBe("STATUS_CHANGE_NOT_ALLOWED");
    }
    for (const [from, to] of MAIN_FLOW) {
      expect(code(checkStatusTransition({ from, to, role: "CUSTOMER" }))).toBe("STATUS_CHANGE_NOT_ALLOWED");
    }
  });

  it("refuses every other pair, including skips, moving backwards and leaving terminal states", () => {
    const allowed = new Set([...MAIN_FLOW.map(([f, t]) => `${f}>${t}`), ...ADMIN_CANCELLABLE.map((f) => `${f}>CANCELLED`)]);
    for (const from of ORDER_STATUSES) {
      for (const to of ORDER_STATUSES) {
        if (allowed.has(`${from}>${to}`)) continue;
        expect(code(checkStatusTransition({ from, to, role: "ADMIN", reason: "x" })), `${from}>${to}`).toBe("INVALID_STATUS_TRANSITION");
      }
    }
  });

  it("marks DELIVERED and CANCELLED as terminal", () => {
    expect(ORDER_STATUSES.filter(isTerminal)).toEqual(["DELIVERED", "CANCELLED"]);
  });
});

describe("delivery date policy (ADR-0013)", () => {
  // Monday 7 Dec 2026. Weekdays Mon–Fri, cutoff 12:00, 1 lead day, 14-day horizon.
  const schedule = (over: Partial<Parameters<typeof createDeliverySchedule>[0]> = {}): DeliverySchedule => {
    const result = createDeliverySchedule({ deliveryWeekdays: [1, 2, 3, 4, 5], cutoffMinutes: 12 * 60, leadDays: 1, horizonDays: 14, ...over });
    if (!result.ok) throw new Error(result.error.code);
    return result.value;
  };
  const monday = (minutes: number) => ({ date: d("2026-12-07"), minutesOfDay: minutes });

  it("offers the next day before the cutoff and the day after at or past it", () => {
    expect(availableDeliveryDates(schedule(), monday(11 * 60 + 59), [])[0]?.toString()).toBe("2026-12-08");
    expect(availableDeliveryDates(schedule(), monday(12 * 60), [])[0]?.toString()).toBe("2026-12-09");
  });

  it("skips non-delivery weekdays and blackout dates, and stops at the horizon", () => {
    const dates = availableDeliveryDates(schedule(), monday(9 * 60), [d("2026-12-08")]).map(String);
    expect(dates[0]).toBe("2026-12-09");
    expect(dates).not.toContain("2026-12-12");
    expect(dates).not.toContain("2026-12-13");
    expect(dates.at(-1)).toBe("2026-12-21");
  });

  it("rolls past the cutoff on a Friday to the next delivery weekday", () => {
    const friday = { date: d("2026-12-11"), minutesOfDay: 15 * 60 };
    expect(availableDeliveryDates(schedule(), friday, [])[0]?.toString()).toBe("2026-12-14");
  });

  it("allows same-day delivery with 0 lead days before the cutoff", () => {
    expect(availableDeliveryDates(schedule({ leadDays: 0 }), monday(8 * 60), [])[0]?.toString()).toBe("2026-12-07");
  });

  it("validates a requested date against the same rules", () => {
    expect(code(checkDeliveryDate(schedule(), monday(9 * 60), [], d("2026-12-08")))).toBeNull();
    for (const bad of ["2026-12-07", "2026-12-12", "2026-12-22", "2026-12-01"]) {
      expect(code(checkDeliveryDate(schedule(), monday(9 * 60), [], d(bad))), bad).toBe("DELIVERY_DATE_NOT_AVAILABLE");
    }
    expect(code(checkDeliveryDate(schedule(), monday(9 * 60), [d("2026-12-08")], d("2026-12-08")))).toBe("DELIVERY_DATE_NOT_AVAILABLE");
  });

  it("rejects invalid schedules with field-specific codes", () => {
    const create = (over: Partial<Parameters<typeof createDeliverySchedule>[0]>) =>
      code(createDeliverySchedule({ deliveryWeekdays: [1], cutoffMinutes: 0, leadDays: 0, horizonDays: 1, ...over }));
    expect(create({ deliveryWeekdays: [] })).toBe("INVALID_DELIVERY_WEEKDAYS");
    expect(create({ deliveryWeekdays: [0] })).toBe("INVALID_DELIVERY_WEEKDAYS");
    expect(create({ deliveryWeekdays: [8] })).toBe("INVALID_DELIVERY_WEEKDAYS");
    expect(create({ cutoffMinutes: 1440 })).toBe("INVALID_CUTOFF_TIME");
    expect(create({ leadDays: 15 })).toBe("INVALID_LEAD_DAYS");
    expect(create({ horizonDays: 0 })).toBe("INVALID_HORIZON_DAYS");
    expect(create({ leadDays: 5, horizonDays: 4 })).toBe("INVALID_HORIZON_DAYS");
    expect(create({ horizonDays: 91 })).toBe("INVALID_HORIZON_DAYS");
    // Duplicates are folded and sorted.
    const ok = createDeliverySchedule({ deliveryWeekdays: [5, 1, 1], cutoffMinutes: 0, leadDays: 0, horizonDays: 1 });
    expect(ok.ok && ok.value.deliveryWeekdays).toEqual([1, 5]);
  });
});

describe("cart quantities", () => {
  const rule = { unit: "KILOGRAM" as const, decimals: 2, minimumMilli: 500, stepMilli: 250 };

  it("adds to an existing quantity and validates the sum against the format rule", () => {
    const result = addToCartQuantity({ rule, existingMilli: 500, add: "0,25" });
    expect(result.ok && result.value.milli).toBe(750);
  });

  it("validates a new line on its own", () => {
    expect(code(addToCartQuantity({ rule, existingMilli: null, add: "0,25" }))).toBe("QUANTITY_BELOW_MINIMUM");
    expect(code(addToCartQuantity({ rule, existingMilli: null, add: "0,6" }))).toBe("QUANTITY_STEP_MISMATCH");
    expect(code(addToCartQuantity({ rule, existingMilli: null, add: "0,555" }))).toBe("QUANTITY_PRECISION_EXCEEDED");
    expect(code(addToCartQuantity({ rule, existingMilli: null, add: "abc" }))).toBe("INVALID_QUANTITY_FORMAT");
    expect(code(addToCartQuantity({ rule, existingMilli: null, add: "0" }))).toBe("QUANTITY_BELOW_MINIMUM");
  });

  it("caps a single line", () => {
    expect(code(addToCartQuantity({ rule, existingMilli: null, add: "100000" }))).toBe("QUANTITY_TOO_LARGE");
  });

  it("limits the number of lines", () => {
    expect(MAX_CART_LINES).toBe(200);
  });
});

describe("cart pricing and totals (ADR-0007)", () => {
  const format = (id: string, over: Partial<OrderableFormat> = {}): OrderableFormat => ({
    formatId: id,
    productId: `p-${id}`,
    productName: `Producto ${id}`,
    sku: `SKU-${id}`,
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

  it("prices valid lines and computes VAT per rate group", () => {
    const formats = new Map([
      ["a", format("a")],
      ["b", format("b", { unit: "PACKAGE", decimals: 0, minimumMilli: 1000, stepMilli: 1000, vatRateBp: 2100 })],
    ]);
    const prices = new Map([
      ["a", Money.fromCents(1250)],
      ["b", Money.fromCents(333)],
    ]);
    const cart = priceCart(
      [
        { formatId: "a", quantityMilli: 750 },
        { formatId: "b", quantityMilli: 3000 },
      ],
      formats,
      prices,
    );
    expect(cart.hasProblems).toBe(false);
    // 12,50 × 0,75 = 9,375 → 9,38 ; 3,33 × 3 = 9,99
    expect(cart.lines.map((l) => l.lineNet?.cents)).toEqual([938n, 999n]);
    expect(cart.totals.taxBase.cents).toBe(1937n);
    // VAT 10 % of 9,38 = 0,938 → 0,94 ; 21 % of 9,99 = 2,0979 → 2,10
    expect(cart.totals.vatTotal.cents).toBe(304n);
    expect(cart.totals.total.cents).toBe(2241n);
  });

  it("flags unavailable, unpriced, missing and rule-breaking lines and leaves them out of the totals", () => {
    const formats = new Map([
      ["ok", format("ok")],
      ["off", format("off", { orderable: false })],
      ["nop", format("nop")],
      ["bad", format("bad", { stepMilli: 500 })],
    ]);
    const prices = new Map([
      ["ok", Money.fromCents(100)],
      ["off", Money.fromCents(100)],
      ["bad", Money.fromCents(100)],
    ]);
    const cart = priceCart(
      [
        { formatId: "ok", quantityMilli: 1000 },
        { formatId: "off", quantityMilli: 1000 },
        { formatId: "nop", quantityMilli: 1000 },
        { formatId: "gone", quantityMilli: 1000 },
        { formatId: "bad", quantityMilli: 750 },
      ],
      formats,
      prices,
    );
    expect(cart.lines.map((l) => l.problem)).toEqual([null, "NOT_AVAILABLE", "NOT_PRICED", "NOT_IN_CATALOG", "INVALID_QUANTITY"]);
    expect(cart.hasProblems).toBe(true);
    expect(cart.totals.taxBase.cents).toBe(100n);
  });

  it("checks the minimum order against the net total; 0 means no minimum", () => {
    expect(code(checkMinimumOrder(Money.fromCents(4999), Money.fromCents(5000)))).toBe("MINIMUM_ORDER_NOT_REACHED");
    expect(code(checkMinimumOrder(Money.fromCents(5000), Money.fromCents(5000)))).toBeNull();
    expect(code(checkMinimumOrder(Money.fromCents(1), Money.zero()))).toBeNull();
  });

  it("formats order numbers per year", () => {
    expect(formatOrderNumber(2026, 42)).toBe("PED-2026-000042");
    expect(formatOrderNumber(2027, 1234567)).toBe("PED-2027-1234567");
  });

  it("keeps quantities exact (no floats)", () => {
    expect(Quantity.fromMilli(750).toDecimalString()).toBe("0.75");
  });
});
