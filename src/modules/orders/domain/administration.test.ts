import { describe, expect, it } from "vitest";
import { consolidate, preparationStatuses, type ConsolidationRow } from "./consolidation";
import { nextStatuses } from "./order-status";

describe("nextStatuses (ADR-0010)", () => {
  it("offers an admin the next step and cancellation while the order is open", () => {
    expect(nextStatuses("PENDING", "ADMIN")).toEqual(["CONFIRMED", "CANCELLED"]);
    expect(nextStatuses("READY_FOR_DELIVERY", "ADMIN")).toEqual(["IN_DELIVERY", "CANCELLED"]);
    expect(nextStatuses("IN_DELIVERY", "ADMIN")).toEqual(["DELIVERED", "CANCELLED"]);
  });

  it("offers nothing from a terminal status, and customers only cancellation while PENDING", () => {
    expect(nextStatuses("DELIVERED", "ADMIN")).toEqual([]);
    expect(nextStatuses("CANCELLED", "ADMIN")).toEqual([]);
    expect(nextStatuses("PENDING", "CUSTOMER")).toEqual(["CANCELLED"]);
    expect(nextStatuses("CONFIRMED", "CUSTOMER")).toEqual([]);
  });
});

describe("preparation consolidation", () => {
  it("includes CONFIRMED, PREPARING and READY_FOR_DELIVERY, and PENDING only on request", () => {
    expect(preparationStatuses(false)).toEqual(["CONFIRMED", "PREPARING", "READY_FOR_DELIVERY"]);
    expect(preparationStatuses(true)).toEqual(["PENDING", "CONFIRMED", "PREPARING", "READY_FOR_DELIVERY"]);
  });

  const row = (over: Partial<ConsolidationRow>): ConsolidationRow => ({
    orderId: "o1",
    orderNumber: "PED-2026-000001",
    customerBusinessName: "Asadero",
    status: "CONFIRMED",
    formatId: "kilo",
    productName: "Chorizo",
    sku: "CHO-1",
    formatName: "Kilo",
    unit: "KILOGRAM",
    decimals: 2,
    quantityMilli: 1500,
    ...over,
  });

  it("sums quantities per format, never across formats, and counts orders", () => {
    const result = consolidate([
      row({}),
      row({ orderId: "o2", orderNumber: "PED-2026-000002", customerBusinessName: "Panadería", quantityMilli: 2250 }),
      row({ orderId: "o2", orderNumber: "PED-2026-000002", formatId: "pack", formatName: "Paquete 5", unit: "PACKAGE", decimals: 0, quantityMilli: 3000 }),
      row({ orderId: "o3", productName: "Arepa", sku: "ARE-1", formatId: "arepa", formatName: "Paquete", unit: "PACKAGE", decimals: 0, quantityMilli: 1000 }),
    ]);
    expect(result.map((line) => [line.productName, line.formatName, line.totalMilli, line.orderCount])).toEqual([
      ["Arepa", "Paquete", 1000, 1],
      ["Chorizo", "Kilo", 3750, 2],
      ["Chorizo", "Paquete 5", 3000, 1],
    ]);
    expect(result[1]?.orders.map((o) => [o.orderNumber, o.customerBusinessName, o.quantityMilli])).toEqual([
      ["PED-2026-000001", "Asadero", 1500],
      ["PED-2026-000002", "Panadería", 2250],
    ]);
  });

  it("counts an order once per format even with repeated lines", () => {
    const [line] = consolidate([row({}), row({ quantityMilli: 500 })]);
    expect([line?.totalMilli, line?.orderCount, line?.orders.length]).toEqual([2000, 1, 1]);
  });

  it("is empty without rows", () => {
    expect(consolidate([])).toEqual([]);
  });
});
