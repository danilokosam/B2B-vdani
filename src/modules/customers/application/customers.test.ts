import { beforeEach, describe, expect, it } from "vitest";
import type { Session } from "@/modules/identity";
import type { Clock } from "@/shared/kernel/clock";
import type { Customer } from "../domain/customer";
import {
  makeApproveCustomer,
  makeDeactivateCustomer,
  makeReactivateCustomer,
  makeRejectCustomer,
} from "./change-customer-status";
import { makeGetCustomerForAdmin, makeListCustomers } from "./admin-queries";
import { makeGetMyCustomerProfile, makeUpdateMyCustomerProfile } from "./my-profile";
import { makeRegisterCustomer } from "./register-customer";
import { FakeAccountProvisioner, FakeCustomerNotifier, FakeCustomerRepository, FakePriceListDirectory } from "./testing/fakes";
import { makeUpdateCustomerByAdmin } from "./update-customer-by-admin";

const NOW = new Date("2026-12-06T10:00:00Z");
const clock: Clock = { now: () => NOW };
const PRICE_LIST = "00000000-0000-4000-8000-0000000011a1";

const adminSession: Session = {
  userId: "00000000-0000-4000-8000-0000000000ad",
  email: "admin@example.com",
  fullName: "Admin",
  role: "ADMIN",
  customer: null,
};

const validRegistration = {
  businessName: "Restaurante El Fogón",
  taxId: "b-12345674",
  businessType: "RESTAURANT",
  contactName: "Ana Pérez",
  email: "  Ana@ElFogon.es ",
  phone: "+34 600 000 000",
  billingAddress: { line: "Calle Mayor 1", city: "Madrid", postalCode: "28001", province: "Madrid" },
  estimatedOrderVolume: "300 € / semana",
  password: "una-clave-segura",
};

let customers: FakeCustomerRepository;
let accounts: FakeAccountProvisioner;
let priceLists: FakePriceListDirectory;
let notifier: FakeCustomerNotifier;

beforeEach(() => {
  customers = new FakeCustomerRepository();
  accounts = new FakeAccountProvisioner();
  priceLists = new FakePriceListDirectory(new Set([PRICE_LIST]));
  notifier = new FakeCustomerNotifier();
});

const register = (input: unknown) => makeRegisterCustomer({ customers, accounts, notifier })(input);

async function registeredCustomer(overrides: Record<string, unknown> = {}): Promise<Customer> {
  const result = await register({ ...validRegistration, ...overrides });
  if (!result.ok) throw new Error(result.error.code);
  return customers.customers.get(result.value.customerId)!;
}

function sessionFor(customer: Customer): Session {
  const userId = [...customers.userLinks.entries()].find(([, id]) => id === customer.id)![0];
  const current = customers.customers.get(customer.id)!;
  return {
    userId,
    email: current.email,
    fullName: current.contactName,
    role: "CUSTOMER",
    customer: { id: current.id, status: current.status, businessName: current.businessName },
  };
}

describe("registerCustomer", () => {
  it("creates a pending customer linked to a new account, with normalized data", async () => {
    const result = await register(validRegistration);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const customer = customers.customers.get(result.value.customerId)!;
    expect(customer.status).toBe("PENDING_APPROVAL");
    expect(customer.taxId).toBe("B12345674");
    expect(customer.email).toBe("ana@elfogon.es");
    expect(customer.priceListId).toBeNull();
    // Without an explicit delivery address, deliveries go to the billing address.
    expect(customer.deliveryAddress).toEqual({ ...validRegistration.billingAddress, instructions: null });
    const [userId, account] = [...accounts.accounts.entries()][0]!;
    expect(account).toEqual({ email: "ana@elfogon.es", fullName: "Ana Pérez" });
    expect(customers.userLinks.get(userId)).toBe(customer.id);
  });

  it("keeps a separate delivery address when given", async () => {
    const deliveryAddress = { line: "Polígono 3", city: "Getafe", postalCode: "28901", province: "Madrid", instructions: "Muelle 2" };
    const customer = await registeredCustomer({ deliveryAddress });
    expect(customer.deliveryAddress).toEqual(deliveryAddress);
  });

  it("reports field-level validation codes", async () => {
    const result = await register({
      ...validRegistration,
      taxId: "B12345675",
      phone: "abc",
      password: "short",
      businessType: "SPACESHIP",
      billingAddress: { ...validRegistration.billingAddress, postalCode: "123" },
    });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error.code).toBe("INVALID_INPUT");
    expect(result.error.details).toMatchObject({
      taxId: "invalid_tax_id",
      phone: "invalid_phone",
      password: "too_short",
      businessType: "invalid_option",
      "billingAddress.postalCode": "invalid_postal_code",
    });
    expect(accounts.accounts.size).toBe(0);
  });

  it("rejects an already registered tax id before creating any account", async () => {
    await registeredCustomer();
    const result = await register({ ...validRegistration, email: "otro@example.com" });
    expect(!result.ok && result.error.code).toBe("TAX_ID_ALREADY_REGISTERED");
    expect(accounts.accounts.size).toBe(1);
  });

  it("passes through an already registered email", async () => {
    await registeredCustomer();
    const result = await register({ ...validRegistration, taxId: "12345678Z" });
    expect(!result.ok && result.error.code).toBe("EMAIL_ALREADY_REGISTERED");
  });

  it("removes the new account when the customer cannot be stored", async () => {
    customers.failOnCreate = true;
    await expect(register(validRegistration)).rejects.toThrow("database unavailable");
    expect(accounts.accounts.size).toBe(0);
  });
});

describe("e-mail notifications (ADR-0022)", () => {
  it("tells the applicant and the office once the registration is saved", async () => {
    const customer = await registeredCustomer();
    expect(notifier.events).toEqual([
      {
        type: "registrationReceived",
        notice: { customerId: customer.id, businessName: "Restaurante El Fogón", contactName: "Ana Pérez", email: "ana@elfogon.es", city: "Madrid" },
      },
    ]);
  });

  it("sends nothing when the registration is refused", async () => {
    await registeredCustomer();
    notifier.events.length = 0;
    expect((await register(validRegistration)).ok).toBe(false);
    expect(notifier.events).toEqual([]);
  });

  it("tells the customer when the account is approved or rejected, with the reason", async () => {
    const approved = await registeredCustomer();
    const rejected = await registeredCustomer({ taxId: "12345678Z", email: "otro@example.com" });
    notifier.events.length = 0;
    await makeApproveCustomer({ customers, priceLists, clock, notifier })(adminSession, { customerId: approved.id, priceListId: PRICE_LIST });
    await makeRejectCustomer({ customers, clock, notifier })(adminSession, { customerId: rejected.id, reason: "Fuera de zona" });
    expect(notifier.events.map((e) => [e.type, e.notice.email, "reason" in e.notice ? e.notice.reason : null])).toEqual([
      ["accountApproved", "ana@elfogon.es", null],
      ["accountRejected", "otro@example.com", "Fuera de zona"],
    ]);
  });

  it("sends nothing when the status change is not saved", async () => {
    const customer = await registeredCustomer();
    notifier.events.length = 0;
    customers.simulateConcurrentStatusChange = true;
    await makeApproveCustomer({ customers, priceLists, clock, notifier })(adminSession, { customerId: customer.id, priceListId: PRICE_LIST });
    expect(notifier.events).toEqual([]);
  });
});

describe("admin customer management", () => {
  const approve = (session: Session | null, input: unknown) =>
    makeApproveCustomer({ customers, priceLists, clock, notifier })(session, input);

  it("lists and reads customers only for admins", async () => {
    const customer = await registeredCustomer();
    const list = await makeListCustomers({ customers })(adminSession, { status: "PENDING_APPROVAL" });
    expect(list.ok && list.value.items.map((c) => c.id)).toEqual([customer.id]);
    const forbidden = await makeListCustomers({ customers })(sessionFor(customer), {});
    expect(!forbidden.ok && forbidden.error.code).toBe("ADMIN_ROLE_REQUIRED");
    const detail = await makeGetCustomerForAdmin({ customers })(adminSession, customer.id);
    expect(detail.ok && detail.value.id).toBe(customer.id);
    const missing = await makeGetCustomerForAdmin({ customers })(adminSession, "00000000-0000-4000-8000-00000000beef");
    expect(!missing.ok && missing.error.code).toBe("CUSTOMER_NOT_FOUND");
  });

  it("approves a pending customer with an existing price list", async () => {
    const customer = await registeredCustomer();
    const result = await approve(adminSession, { customerId: customer.id, priceListId: PRICE_LIST });
    expect(result.ok).toBe(true);
    expect(customers.customers.get(customer.id)).toMatchObject({
      status: "ACTIVE",
      priceListId: PRICE_LIST,
      approvedByUserId: adminSession.userId,
      approvedAt: NOW,
    });
  });

  it("refuses approval by non-admins", async () => {
    const customer = await registeredCustomer();
    const result = await approve(sessionFor(customer), { customerId: customer.id, priceListId: PRICE_LIST });
    expect(!result.ok && result.error.kind).toBe("forbidden");
    expect(customers.customers.get(customer.id)?.status).toBe("PENDING_APPROVAL");
  });

  it("refuses unknown price lists and unknown customers", async () => {
    const customer = await registeredCustomer();
    const unknownList = await approve(adminSession, { customerId: customer.id, priceListId: "00000000-0000-4000-8000-000000000bad" });
    expect(!unknownList.ok && unknownList.error.code).toBe("PRICE_LIST_NOT_FOUND");
    const unknownCustomer = await approve(adminSession, { customerId: "00000000-0000-4000-8000-000000000bad", priceListId: PRICE_LIST });
    expect(!unknownCustomer.ok && unknownCustomer.error.code).toBe("CUSTOMER_NOT_FOUND");
  });

  it("reports a conflict when the status changed concurrently", async () => {
    const customer = await registeredCustomer();
    customers.simulateConcurrentStatusChange = true;
    const result = await approve(adminSession, { customerId: customer.id, priceListId: PRICE_LIST });
    expect(!result.ok && result.error.code).toBe("CUSTOMER_STATUS_CHANGED");
  });

  it("rejects with a reason, deactivates and reactivates", async () => {
    const pending = await registeredCustomer();
    const rejected = await makeRejectCustomer({ customers, clock, notifier })(adminSession, { customerId: pending.id, reason: "Fuera de zona" });
    expect(rejected.ok).toBe(true);
    expect(customers.customers.get(pending.id)?.status).toBe("REJECTED");

    const other = await registeredCustomer({ taxId: "12345678Z", email: "otro@example.com" });
    await approve(adminSession, { customerId: other.id, priceListId: PRICE_LIST });
    expect((await makeDeactivateCustomer({ customers, clock })(adminSession, { customerId: other.id })).ok).toBe(true);
    expect(customers.customers.get(other.id)?.status).toBe("DEACTIVATED");
    expect((await makeReactivateCustomer({ customers, clock })(adminSession, { customerId: other.id })).ok).toBe(true);
    expect(customers.customers.get(other.id)?.status).toBe("ACTIVE");
  });

  it("validates status-change input", async () => {
    const result = await makeRejectCustomer({ customers, clock, notifier })(adminSession, { customerId: "nope", reason: "" });
    expect(!result.ok && result.error.code).toBe("INVALID_INPUT");
  });
});

describe("updateCustomerByAdmin", () => {
  const update = (session: Session | null, customerId: string, input: unknown) =>
    makeUpdateCustomerByAdmin({ customers, priceLists })(session, customerId, input);

  const editable = (customer: Customer) => ({
    businessName: customer.businessName,
    taxId: customer.taxId,
    businessType: customer.businessType,
    contactName: customer.contactName,
    email: customer.email,
    phone: customer.phone,
    billingAddress: customer.billingAddress,
    deliveryAddress: customer.deliveryAddress,
    estimatedOrderVolume: customer.estimatedOrderVolume,
    notes: customer.notes,
    priceListId: customer.priceListId,
  });

  it("updates all business data and assigns a price list", async () => {
    const customer = await registeredCustomer();
    const result = await update(adminSession, customer.id, {
      ...editable(customer),
      businessName: "El Fogón S.L.",
      notes: "Cliente preferente",
      priceListId: PRICE_LIST,
    });
    expect(result.ok).toBe(true);
    expect(customers.customers.get(customer.id)).toMatchObject({
      businessName: "El Fogón S.L.",
      notes: "Cliente preferente",
      priceListId: PRICE_LIST,
      status: "PENDING_APPROVAL",
    });
  });

  it("does not allow removing the price list of an active customer", async () => {
    const customer = await registeredCustomer();
    await makeApproveCustomer({ customers, priceLists, clock, notifier })(adminSession, { customerId: customer.id, priceListId: PRICE_LIST });
    const result = await update(adminSession, customer.id, { ...editable(customers.customers.get(customer.id)!), priceListId: null });
    expect(!result.ok && result.error.code).toBe("PRICE_LIST_REQUIRED");
  });

  it("rejects unknown price lists, duplicate tax ids and non-admins", async () => {
    const customer = await registeredCustomer();
    const other = await registeredCustomer({ taxId: "12345678Z", email: "otro@example.com" });
    const badList = await update(adminSession, customer.id, { ...editable(customer), priceListId: "00000000-0000-4000-8000-000000000bad" });
    expect(!badList.ok && badList.error.code).toBe("PRICE_LIST_NOT_FOUND");
    const duplicate = await update(adminSession, customer.id, { ...editable(customer), taxId: other.taxId });
    expect(!duplicate.ok && duplicate.error.code).toBe("TAX_ID_ALREADY_REGISTERED");
    const forbidden = await update(sessionFor(customer), customer.id, editable(customer));
    expect(!forbidden.ok && forbidden.error.kind).toBe("forbidden");
  });
});

describe("customer profile", () => {
  const profileUpdate = {
    contactName: "Ana María Pérez",
    phone: "+34 611 111 111",
    deliveryAddress: { line: "Calle Nueva 5", city: "Madrid", postalCode: "28002", province: "Madrid", instructions: "Timbre 2B" },
  };

  it("lets a customer read its own profile", async () => {
    const customer = await registeredCustomer();
    const result = await makeGetMyCustomerProfile({ customers })(sessionFor(customer));
    expect(result.ok && result.value.id).toBe(customer.id);
  });

  it("updates only the permitted fields", async () => {
    const customer = await registeredCustomer();
    const result = await makeUpdateMyCustomerProfile({ customers })(sessionFor(customer), {
      ...profileUpdate,
      businessName: "Hacked S.L.",
      status: "ACTIVE",
      priceListId: PRICE_LIST,
    });
    expect(result.ok).toBe(true);
    const stored = customers.customers.get(customer.id)!;
    expect(stored).toMatchObject(profileUpdate);
    expect(stored.businessName).toBe("Restaurante El Fogón");
    expect(stored.status).toBe("PENDING_APPROVAL");
    expect(stored.priceListId).toBeNull();
  });

  it("does not allow rejected or deactivated customers to edit their profile", async () => {
    const customer = await registeredCustomer();
    await makeRejectCustomer({ customers, clock, notifier })(adminSession, { customerId: customer.id, reason: "No" });
    const result = await makeUpdateMyCustomerProfile({ customers })(sessionFor(customer), profileUpdate);
    expect(!result.ok && result.error.code).toBe("PROFILE_NOT_EDITABLE");
  });

  it("is not available to admins", async () => {
    const result = await makeGetMyCustomerProfile({ customers })(adminSession);
    expect(!result.ok && result.error.code).toBe("CUSTOMER_ROLE_REQUIRED");
  });
});
