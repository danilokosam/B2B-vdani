import { describe, expect, it } from "vitest";
import { requireActiveCustomer, requireAdmin, requireCustomer } from "./authorization";
import type { Session } from "./session";

const admin: Session = {
  userId: "00000000-0000-4000-8000-0000000000ad",
  email: "admin@example.com",
  fullName: "Admin",
  role: "ADMIN",
  customer: null,
};

const customer = (status: NonNullable<Session["customer"]>["status"]): Session => ({
  userId: "00000000-0000-4000-8000-00000000u001",
  email: "ana@elfogon.es",
  fullName: "Ana",
  role: "CUSTOMER",
  customer: { id: "00000000-0000-4000-8000-00000000c001", status, businessName: "El Fogón" },
});

const failure = (result: { ok: boolean; error?: { kind: string; code: string } }) =>
  result.ok ? null : [result.error?.kind, result.error?.code];

describe("requireAdmin", () => {
  it("accepts an admin session", () => {
    const result = requireAdmin(admin);
    expect(result.ok && result.value.userId).toBe(admin.userId);
  });

  it("rejects anonymous visitors as unauthenticated", () => {
    expect(failure(requireAdmin(null))).toEqual(["unauthenticated", "AUTHENTICATION_REQUIRED"]);
  });

  it("rejects customers as forbidden", () => {
    expect(failure(requireAdmin(customer("ACTIVE")))).toEqual(["forbidden", "ADMIN_ROLE_REQUIRED"]);
  });
});

describe("requireCustomer", () => {
  it("accepts any linked customer regardless of status", () => {
    const result = requireCustomer(customer("PENDING_APPROVAL"));
    expect(result.ok && result.value.customerId).toBe("00000000-0000-4000-8000-00000000c001");
  });

  it("rejects admins and anonymous visitors", () => {
    expect(failure(requireCustomer(admin))).toEqual(["forbidden", "CUSTOMER_ROLE_REQUIRED"]);
    expect(failure(requireCustomer(null))).toEqual(["unauthenticated", "AUTHENTICATION_REQUIRED"]);
  });

  it("rejects a customer-role user without a linked customer", () => {
    expect(failure(requireCustomer({ ...customer("ACTIVE"), customer: null }))).toEqual([
      "forbidden",
      "CUSTOMER_ROLE_REQUIRED",
    ]);
  });
});

describe("requireActiveCustomer", () => {
  it("accepts an active customer", () => {
    expect(requireActiveCustomer(customer("ACTIVE")).ok).toBe(true);
  });

  it.each(["PENDING_APPROVAL", "REJECTED", "DEACTIVATED"] as const)("rejects a %s customer", (status) => {
    expect(failure(requireActiveCustomer(customer(status)))).toEqual(["forbidden", "CUSTOMER_NOT_ACTIVE"]);
  });
});
