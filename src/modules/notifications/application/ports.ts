import type { Actor } from "@/shared/kernel/actor";
import type { NotificationKind, NotificationPayload, NotificationStatus } from "../domain/notification";

export interface OutgoingEmail {
  readonly to: string;
  /** Display name of the sender (the company); the address comes from configuration. */
  readonly fromName: string;
  readonly subject: string;
  readonly text: string;
  readonly html: string;
}

/** Outcome codes are stable and contain no personal data (stored in the log). */
export type SendOutcome = { readonly ok: true; readonly providerId: string | null } | { readonly ok: false; readonly code: string };

export interface EmailSender {
  send(email: OutgoingEmail): Promise<SendOutcome>;
}

export interface NotificationEntry {
  readonly id: string;
  readonly kind: NotificationKind;
  /** Null when there was nobody to send to (no office e-mail). */
  readonly recipient: string | null;
  readonly payload: NotificationPayload;
  readonly status: NotificationStatus;
  readonly attempts: number;
  readonly lastErrorCode: string | null;
  readonly createdAt: Date;
  readonly lastAttemptAt: Date | null;
  readonly sentAt: Date | null;
}

export interface NewNotification {
  readonly kind: NotificationKind;
  readonly recipient: string | null;
  readonly payload: NotificationPayload;
  readonly status: "PENDING" | "SKIPPED";
  readonly skipCode: string | null;
  readonly at: Date;
}

export interface NotificationFilter {
  readonly status?: NotificationStatus | undefined;
  readonly page: number;
  readonly pageSize: number;
}

/**
 * Writes are system operations: notifications follow actions by anonymous
 * visitors (registration) and by any role, and the log is admin-only.
 * Reads run as the admin under RLS.
 */
export interface NotificationLog {
  record(entry: NewNotification): Promise<string>;
  markSent(id: string, at: Date, providerId: string | null): Promise<void>;
  markFailed(id: string, at: Date, code: string): Promise<void>;
  list(actor: Actor, filter: NotificationFilter): Promise<{ items: readonly NotificationEntry[]; total: number }>;
  findById(actor: Actor, id: string): Promise<NotificationEntry | null>;
  countFailed(actor: Actor): Promise<number>;
}

/** The company's e-mail (office recipient) and name (sender name), read as a system operation. */
export interface OfficeDirectory {
  get(): Promise<{ email: string | null; companyName: string | null }>;
}

export interface CustomerContact {
  readonly email: string;
  readonly contactName: string;
  readonly businessName: string;
}

/** The customer account's contact, read as the acting user (RLS applies). */
export interface CustomerContacts {
  find(actor: Actor, customerId: string): Promise<CustomerContact | null>;
}
