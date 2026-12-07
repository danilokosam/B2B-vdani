/**
 * E-mail notifications (ADR-0011) and who receives them (ADR-0022 §1).
 * Customer kinds go to the customer account's e-mail; office kinds go to the
 * company e-mail configured in /admin/ajustes.
 */
export const NOTIFICATION_KINDS = [
  "REGISTRATION_RECEIVED",
  "NEW_REGISTRATION",
  "ACCOUNT_APPROVED",
  "ACCOUNT_REJECTED",
  "ORDER_RECEIVED",
  "NEW_ORDER",
  "ORDER_CONFIRMED",
  "ORDER_CANCELLED",
  "ORDER_IN_DELIVERY",
] as const;
export type NotificationKind = (typeof NOTIFICATION_KINDS)[number];

export const OFFICE_KINDS: ReadonlySet<NotificationKind> = new Set(["NEW_REGISTRATION", "NEW_ORDER"]);

/**
 * PENDING while being sent; SENT or FAILED afterwards; SKIPPED when nothing
 * could be sent on purpose (sending not configured, no office e-mail).
 */
export const NOTIFICATION_STATUSES = ["PENDING", "SENT", "FAILED", "SKIPPED"] as const;
export type NotificationStatus = (typeof NOTIFICATION_STATUSES)[number];

/** Stable reasons stored in the log; never provider messages or personal data. */
export const SKIP_REASONS = { notConfigured: "EMAIL_NOT_CONFIGURED", officeEmailMissing: "OFFICE_EMAIL_MISSING" } as const;

/**
 * The data an e-mail is rendered from, kept as plain strings so a failed
 * e-mail can be rendered again on retry. Amounts are exact decimal strings
 * ("152.71") and dates ISO ("2026-12-10").
 */
export type NotificationPayload = Readonly<Record<string, string>>;

export interface EmailContent {
  readonly subject: string;
  readonly text: string;
  readonly html: string;
}
