import { describe, expect, it } from "vitest";
import {
  approveCustomer,
  canPlaceOrders,
  deactivateCustomer,
  reactivateCustomer,
  rejectCustomer,
  type Customer,
  type CustomerStatus,
} from "./customer";

const ADMIN = "00000000-0000-4000-8000-0000000000ad";
const LIST = "00000000-0000-4000-8000-00000000011a";
const AT = new Date("2026-12-06T10:00:00Z");

function aCustomer(overrides: Partial<Customer> = {}): Customer {
  return {
    id: "00000000-0000-4000-8000-00000000c001",
    businessName: "Restaurante El Fogón",
    taxId: "B12345674",
    businessType: "RESTAURANT",
    contactName: "Ana Pérez",
    email: "ana@elfogon.es",
    phone: "+34 600 000 000",
    billingAddress: { line: "Calle Mayor 1", city: "Madrid", postalCode: "28001", province: "Madrid" },
    deliveryAddress: {
      line: "Calle Mayor 1",
      city: "Madrid",
      postalCode: "28001",
      province: "Madrid",
      instructions: null,
    },
    estimatedOrderVolume: null,
    notes: null,
    status: "PENDING_APPROVAL",
    priceListId: null,
    approvedAt: null,
    approvedByUserId: null,
    rejectedAt: null,
    rejectedByUserId: null,
    rejectionReason: null,
    deactivatedAt: null,
    createdAt: new Date("2026-12-01T09:00:00Z"),
    ...overrides,
  };
}

const errorCode = (result: { ok: boolean; error?: { code: string } }) => (result.ok ? null : result.error?.code);

describe("approveCustomer", () => {
  it("activates a pending customer with a price list and records who approved it", () => {
    const result = approveCustomer(aCustomer(), { priceListId: LIST, actorUserId: ADMIN, at: AT });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.status).toBe("ACTIVE");
    expect(result.value.priceListId).toBe(LIST);
    expect(result.value.approvedAt).toEqual(AT);
    expect(result.value.approvedByUserId).toBe(ADMIN);
  });

  it("requires a price list", () => {
    expect(errorCode(approveCustomer(aCustomer(), { priceListId: "", actorUserId: ADMIN, at: AT }))).toBe(
      "PRICE_LIST_REQUIRED",
    );
  });

  it.each<CustomerStatus>(["ACTIVE", "REJECTED", "DEACTIVATED"])("cannot approve a %s customer", (status) => {
    const result = approveCustomer(aCustomer({ status }), { priceListId: LIST, actorUserId: ADMIN, at: AT });
    expect(errorCode(result)).toBe("INVALID_STATUS_TRANSITION");
  });
});

describe("rejectCustomer", () => {
  it("rejects a pending customer with a trimmed reason", () => {
    const result = rejectCustomer(aCustomer(), { reason: "  Fuera de zona de reparto ", actorUserId: ADMIN, at: AT });
    expect(result.ok && result.value.status).toBe("REJECTED");
    expect(result.ok && result.value.rejectionReason).toBe("Fuera de zona de reparto");
    expect(result.ok && result.value.rejectedByUserId).toBe(ADMIN);
  });

  it("requires a reason", () => {
    expect(errorCode(rejectCustomer(aCustomer(), { reason: "   ", actorUserId: ADMIN, at: AT }))).toBe(
      "REJECTION_REASON_REQUIRED",
    );
  });

  it("limits the reason length", () => {
    expect(errorCode(rejectCustomer(aCustomer(), { reason: "x".repeat(501), actorUserId: ADMIN, at: AT }))).toBe(
      "REJECTION_REASON_TOO_LONG",
    );
  });

  it("cannot reject an active customer", () => {
    const result = rejectCustomer(aCustomer({ status: "ACTIVE" }), { reason: "x", actorUserId: ADMIN, at: AT });
    expect(errorCode(result)).toBe("INVALID_STATUS_TRANSITION");
  });
});

describe("deactivateCustomer / reactivateCustomer", () => {
  const active = aCustomer({ status: "ACTIVE", priceListId: LIST });

  it("deactivates an active customer", () => {
    const result = deactivateCustomer(active, { actorUserId: ADMIN, at: AT });
    expect(result.ok && result.value.status).toBe("DEACTIVATED");
    expect(result.ok && result.value.deactivatedAt).toEqual(AT);
  });

  it.each<CustomerStatus>(["PENDING_APPROVAL", "REJECTED", "DEACTIVATED"])("cannot deactivate a %s customer", (status) => {
    expect(errorCode(deactivateCustomer(aCustomer({ status }), { actorUserId: ADMIN, at: AT }))).toBe(
      "INVALID_STATUS_TRANSITION",
    );
  });

  it("reactivates a deactivated customer", () => {
    const result = reactivateCustomer(aCustomer({ status: "DEACTIVATED", priceListId: LIST, deactivatedAt: AT }), {
      actorUserId: ADMIN,
      at: AT,
    });
    expect(result.ok && result.value.status).toBe("ACTIVE");
    expect(result.ok && result.value.deactivatedAt).toBeNull();
  });

  it("cannot reactivate without a price list", () => {
    const result = reactivateCustomer(aCustomer({ status: "DEACTIVATED", priceListId: null }), {
      actorUserId: ADMIN,
      at: AT,
    });
    expect(errorCode(result)).toBe("PRICE_LIST_REQUIRED");
  });

  it.each<CustomerStatus>(["PENDING_APPROVAL", "REJECTED", "ACTIVE"])("cannot reactivate a %s customer", (status) => {
    expect(
      errorCode(reactivateCustomer(aCustomer({ status, priceListId: LIST }), { actorUserId: ADMIN, at: AT })),
    ).toBe("INVALID_STATUS_TRANSITION");
  });
});

describe("canPlaceOrders", () => {
  it.each<[CustomerStatus, boolean]>([
    ["ACTIVE", true],
    ["PENDING_APPROVAL", false],
    ["REJECTED", false],
    ["DEACTIVATED", false],
  ])("%s → %s", (status, expected) => {
    expect(canPlaceOrders(aCustomer({ status }))).toBe(expected);
  });
});
