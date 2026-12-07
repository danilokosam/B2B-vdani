import { sql } from "drizzle-orm";
import { check, index, integer, jsonb, pgEnum, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

/** Repeated from the domain; notifications.schema.test.ts keeps both lists equal. */
export const notificationKind = pgEnum("notification_kind", [
  "REGISTRATION_RECEIVED",
  "NEW_REGISTRATION",
  "ACCOUNT_APPROVED",
  "ACCOUNT_REJECTED",
  "ORDER_RECEIVED",
  "NEW_ORDER",
  "ORDER_CONFIRMED",
  "ORDER_CANCELLED",
  "ORDER_IN_DELIVERY",
]);
export const notificationStatus = pgEnum("notification_status", ["PENDING", "SENT", "FAILED", "SKIPPED"]);

/**
 * Every e-mail the application tried to send (ADR-0011): what, to whom, and
 * how it went, so failures are visible and can be retried. The payload keeps
 * the data the e-mail is rendered from. Admin-only (RLS); error codes never
 * contain provider messages or personal data.
 */
export const notificationLog = pgTable(
  "notification_log",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    kind: notificationKind("kind").notNull(),
    recipient: text("recipient"),
    payload: jsonb("payload").$type<Record<string, string>>().notNull(),
    status: notificationStatus("status").notNull().default("PENDING"),
    attempts: integer("attempts").notNull().default(0),
    lastErrorCode: text("last_error_code"),
    providerMessageId: text("provider_message_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    lastAttemptAt: timestamp("last_attempt_at", { withTimezone: true }),
    sentAt: timestamp("sent_at", { withTimezone: true }),
  },
  (table) => [
    index("notification_log_created_at_idx").on(table.createdAt),
    index("notification_log_status_idx").on(table.status, table.createdAt),
    check("notification_log_attempts", sql`${table.attempts} >= 0`),
    check("notification_log_error_code", sql`${table.lastErrorCode} ~ '^[A-Z0-9_]{1,60}$'`),
    check("notification_log_sent", sql`(${table.status} = 'SENT') = (${table.sentAt} is not null)`),
  ],
).enableRLS();
