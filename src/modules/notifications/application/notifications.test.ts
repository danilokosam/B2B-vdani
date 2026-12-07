import { beforeEach, describe, expect, it } from "vitest";
import type { Session } from "@/modules/identity";
import { makeCountFailedNotifications, makeListNotifications, makeRetryNotification } from "./admin";
import { makeNotifications } from "./notifications";
import { FakeCustomerContacts, FakeEmailSender, FakeNotificationLog, FakeOfficeDirectory } from "./testing/fakes";

const clock = { now: () => new Date("2026-12-07T10:00:00Z") };
const admin: Session = { userId: "00000000-0000-4000-8000-0000000000a1", email: "a@x.example", fullName: "Admin", role: "ADMIN", customer: null };
const buyer: Session = {
  userId: "00000000-0000-4000-8000-0000000000b1",
  email: "b@x.example",
  fullName: "Buyer",
  role: "CUSTOMER",
  customer: { id: "c-1", status: "ACTIVE", businessName: "El Fogón" },
};

let log: FakeNotificationLog;
let sender: FakeEmailSender;
let office: FakeOfficeDirectory;
let contacts: FakeCustomerContacts;
const reports: string[] = [];

function service(over: { sender?: FakeEmailSender | null } = {}) {
  return makeNotifications({
    log,
    sender: over.sender === undefined ? sender : over.sender,
    office,
    contacts,
    clock,
    appUrl: "https://portal.example",
    report: (event) => reports.push(event),
  });
}

const registration = { customerId: "c-9", businessName: "Arepera", contactName: "Katherine", email: "k@arepera.example", city: "Torrejón" };
const order = { orderId: "o-1", orderNumber: "PED-2026-000001", customerId: "c-1", businessName: "El Fogón", deliveryDate: "2026-12-10", total: "152.71" };

beforeEach(() => {
  log = new FakeNotificationLog();
  sender = new FakeEmailSender();
  office = new FakeOfficeDirectory({ email: "pedidos@empresa.example", companyName: "La Montaña Paisa" });
  contacts = new FakeCustomerContacts();
  contacts.set("c-1", { email: "compras@fogon.example", contactName: "Luz Marina", businessName: "El Fogón" });
  reports.length = 0;
});

describe("notifications", () => {
  it("sends the registration e-mails to the applicant and to the office, and logs both as sent", async () => {
    await service().registrationReceived(registration);
    expect(sender.sent.map((m) => [m.to, m.subject])).toEqual([
      ["k@arepera.example", "Hemos recibido tu solicitud de cuenta"],
      ["pedidos@empresa.example", "Nueva solicitud de cuenta: Arepera"],
    ]);
    expect(sender.sent[0]?.fromName).toBe("La Montaña Paisa");
    expect(log.entries.map((e) => [e.kind, e.status, e.attempts])).toEqual([
      ["REGISTRATION_RECEIVED", "SENT", 1],
      ["NEW_REGISTRATION", "SENT", 1],
    ]);
  });

  it("records office e-mails as skipped when the company has no e-mail", async () => {
    office.contact = { email: null, companyName: null };
    await service().registrationReceived(registration);
    expect(sender.sent).toHaveLength(1);
    expect(log.entries.find((e) => e.kind === "NEW_REGISTRATION")).toMatchObject({ status: "SKIPPED", lastErrorCode: "OFFICE_EMAIL_MISSING", recipient: null });
  });

  it("records everything as skipped when sending is not configured", async () => {
    await service({ sender: null }).registrationReceived(registration);
    expect(log.entries.map((e) => [e.status, e.lastErrorCode])).toEqual([
      ["SKIPPED", "EMAIL_NOT_CONFIGURED"],
      ["SKIPPED", "EMAIL_NOT_CONFIGURED"],
    ]);
  });

  it("marks a rejected send as failed with the provider code, without throwing", async () => {
    sender.failWith = "RESEND_HTTP_422";
    await expect(service().accountApproved(registration)).resolves.toBeUndefined();
    expect(log.entries[0]).toMatchObject({ kind: "ACCOUNT_APPROVED", status: "FAILED", lastErrorCode: "RESEND_HTTP_422", attempts: 1 });
  });

  it("never throws when the log or the provider breaks, and reports without personal data", async () => {
    log.failOnRecord = true;
    await expect(service().registrationReceived(registration)).resolves.toBeUndefined();
    expect(reports.length).toBeGreaterThan(0);
    expect(reports.join(" ")).not.toContain("arepera");
  });

  it("looks up the customer for order e-mails and also tells the office", async () => {
    await service().orderPlaced(buyer, order);
    expect(sender.sent.map((m) => m.to)).toEqual(["compras@fogon.example", "pedidos@empresa.example"]);
    expect(log.entries[0]?.payload).toMatchObject({ contactName: "Luz Marina", orderNumber: "PED-2026-000001", total: "152.71" });
  });

  it("maps status changes to their e-mail and passes the reason", async () => {
    await service().orderStatusChanged(admin, { ...order, status: "CANCELLED", reason: "Cierre por obras" });
    await service().orderStatusChanged(admin, { ...order, status: "IN_DELIVERY", reason: null });
    expect(log.entries.map((e) => e.kind)).toEqual(["ORDER_CANCELLED", "ORDER_IN_DELIVERY"]);
    expect(sender.sent[0]?.text).toContain("Cierre por obras");
  });

  it("skips order e-mails when the customer cannot be found", async () => {
    await service().orderStatusChanged(admin, { ...order, customerId: "missing", status: "CONFIRMED", reason: null });
    expect(sender.sent).toHaveLength(0);
    expect(reports).toContain("notification_customer_not_found");
  });
});

describe("administration", () => {
  it("lists entries and counts failures for admins only", async () => {
    sender.failWith = "RESEND_UNREACHABLE";
    await service().accountApproved(registration);
    const list = makeListNotifications({ log });
    expect((await list(buyer, {})).ok).toBe(false);
    const page = await list(admin, { status: "FAILED" });
    expect(page.ok && page.value.items.map((e) => e.kind)).toEqual(["ACCOUNT_APPROVED"]);
    const count = await makeCountFailedNotifications({ log })(admin);
    expect(count.ok && count.value).toBe(1);
  });

  it("retries a failed e-mail and marks it as sent", async () => {
    sender.failWith = "RESEND_UNREACHABLE";
    await service().accountApproved(registration);
    sender.failWith = null;
    const retry = makeRetryNotification({ log, sender, office, clock, appUrl: "https://portal.example" });
    const id = log.entries[0]?.id ?? "";
    expect((await retry(buyer, id)).ok).toBe(false);
    const result = await retry(admin, id);
    expect(result.ok && result.value.sent).toBe(true);
    expect(log.entries[0]).toMatchObject({ status: "SENT", attempts: 2 });
  });

  it("refuses to retry what did not fail, or when sending is not configured", async () => {
    await service().accountApproved(registration);
    const id = log.entries[0]?.id ?? "";
    const retry = makeRetryNotification({ log, sender, office, clock, appUrl: "https://portal.example" });
    const sent = await retry(admin, id);
    expect(!sent.ok && sent.error.code).toBe("NOTIFICATION_NOT_RETRYABLE");
    log.entries[0] = { ...log.entries[0]!, status: "FAILED" };
    const off = await makeRetryNotification({ log, sender: null, office, clock, appUrl: "x" })(admin, id);
    expect(!off.ok && off.error.code).toBe("EMAIL_NOT_CONFIGURED");
    const missing = await retry(admin, "00000000-0000-4000-8000-000000000999");
    expect(!missing.ok && missing.error.code).toBe("NOTIFICATION_NOT_FOUND");
  });
});
