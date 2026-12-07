import type { Actor } from "@/shared/kernel/actor";
import type {
  CustomerContact,
  CustomerContacts,
  EmailSender,
  NewNotification,
  NotificationEntry,
  NotificationFilter,
  NotificationLog,
  OfficeDirectory,
  OutgoingEmail,
  SendOutcome,
} from "../ports";

/** In-memory test doubles for the notifications ports. */
export class FakeNotificationLog implements NotificationLog {
  entries: NotificationEntry[] = [];
  failOnRecord = false;
  private sequence = 0;

  async record(entry: NewNotification): Promise<string> {
    if (this.failOnRecord) throw new Error("database unavailable");
    this.sequence += 1;
    const id = `00000000-0000-4000-8000-${String(this.sequence).padStart(12, "0")}`;
    this.entries.push({
      id,
      kind: entry.kind,
      recipient: entry.recipient,
      payload: entry.payload,
      status: entry.status,
      attempts: 0,
      lastErrorCode: entry.skipCode,
      createdAt: entry.at,
      lastAttemptAt: null,
      sentAt: null,
    });
    return id;
  }

  private update(id: string, change: (entry: NotificationEntry) => NotificationEntry) {
    this.entries = this.entries.map((entry) => (entry.id === id ? change(entry) : entry));
  }

  async markSent(id: string, at: Date): Promise<void> {
    this.update(id, (e) => ({ ...e, status: "SENT", attempts: e.attempts + 1, lastAttemptAt: at, sentAt: at, lastErrorCode: null }));
  }

  async markFailed(id: string, at: Date, code: string): Promise<void> {
    this.update(id, (e) => ({ ...e, status: "FAILED", attempts: e.attempts + 1, lastAttemptAt: at, lastErrorCode: code }));
  }

  async list(_actor: Actor, filter: NotificationFilter) {
    const items = this.entries.filter((e) => !filter.status || e.status === filter.status);
    return { items, total: items.length };
  }

  async findById(_actor: Actor, id: string) {
    return this.entries.find((e) => e.id === id) ?? null;
  }

  async countFailed(): Promise<number> {
    return this.entries.filter((e) => e.status === "FAILED").length;
  }
}

export class FakeEmailSender implements EmailSender {
  readonly sent: OutgoingEmail[] = [];
  failWith: string | null = null;

  async send(email: OutgoingEmail): Promise<SendOutcome> {
    if (this.failWith) return { ok: false, code: this.failWith };
    this.sent.push(email);
    return { ok: true, providerId: `msg-${this.sent.length}` };
  }
}

export class FakeOfficeDirectory implements OfficeDirectory {
  constructor(public contact: { email: string | null; companyName: string | null }) {}
  async get() {
    return this.contact;
  }
}

export class FakeCustomerContacts implements CustomerContacts {
  private readonly contacts = new Map<string, CustomerContact>();
  set(customerId: string, contact: CustomerContact) {
    this.contacts.set(customerId, contact);
  }
  async find(_actor: Actor, customerId: string) {
    return this.contacts.get(customerId) ?? null;
  }
}
