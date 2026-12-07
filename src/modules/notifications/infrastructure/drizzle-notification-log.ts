import { and, count, desc, eq, sql } from "drizzle-orm";
import type { Database } from "@/shared/infrastructure/db/client";
import { withPrivilegedTransaction, withUserContext } from "@/shared/infrastructure/db/rls";
import type { Actor } from "@/shared/kernel/actor";
import type { NewNotification, NotificationEntry, NotificationFilter, NotificationLog } from "../application/ports";
import { notificationLog } from "./persistence/notifications.schema";

type Row = typeof notificationLog.$inferSelect;

const toEntry = (row: Row): NotificationEntry => ({
  id: row.id,
  kind: row.kind,
  recipient: row.recipient,
  payload: row.payload,
  status: row.status,
  attempts: row.attempts,
  lastErrorCode: row.lastErrorCode,
  createdAt: row.createdAt,
  lastAttemptAt: row.lastAttemptAt,
  sentAt: row.sentAt,
});

/**
 * Writes use withPrivilegedTransaction: they are system bookkeeping after
 * actions by anonymous visitors (registration) and by every role, while the
 * table is admin-only. The calling use cases decide what is written; nothing
 * here is reachable from user input except through them. Reads run as the
 * admin under RLS.
 */
export class DrizzleNotificationLog implements NotificationLog {
  constructor(private readonly db: Database) {}

  async record(entry: NewNotification): Promise<string> {
    const [row] = await withPrivilegedTransaction(this.db, (tx) =>
      tx
        .insert(notificationLog)
        .values({
          kind: entry.kind,
          recipient: entry.recipient,
          payload: { ...entry.payload },
          status: entry.status,
          lastErrorCode: entry.skipCode,
          createdAt: entry.at,
        })
        .returning({ id: notificationLog.id }),
    );
    if (!row) throw new Error("Notification log insert returned no row");
    return row.id;
  }

  async markSent(id: string, at: Date, providerId: string | null): Promise<void> {
    await withPrivilegedTransaction(this.db, (tx) =>
      tx
        .update(notificationLog)
        .set({ status: "SENT", attempts: sql`${notificationLog.attempts} + 1`, lastAttemptAt: at, sentAt: at, lastErrorCode: null, providerMessageId: providerId })
        .where(eq(notificationLog.id, id)),
    );
  }

  async markFailed(id: string, at: Date, code: string): Promise<void> {
    await withPrivilegedTransaction(this.db, (tx) =>
      tx
        .update(notificationLog)
        .set({ status: "FAILED", attempts: sql`${notificationLog.attempts} + 1`, lastAttemptAt: at, lastErrorCode: code })
        .where(eq(notificationLog.id, id)),
    );
  }

  async list(actor: Actor, filter: NotificationFilter): Promise<{ items: readonly NotificationEntry[]; total: number }> {
    const where = filter.status ? eq(notificationLog.status, filter.status) : undefined;
    return withUserContext(this.db, actor, async (tx) => {
      const rows = await tx
        .select()
        .from(notificationLog)
        .where(where)
        .orderBy(desc(notificationLog.createdAt), desc(notificationLog.id))
        .limit(filter.pageSize)
        .offset((filter.page - 1) * filter.pageSize);
      const [total] = await tx.select({ n: count() }).from(notificationLog).where(where);
      return { items: rows.map(toEntry), total: total?.n ?? 0 };
    });
  }

  async findById(actor: Actor, id: string): Promise<NotificationEntry | null> {
    const [row] = await withUserContext(this.db, actor, (tx) => tx.select().from(notificationLog).where(eq(notificationLog.id, id)));
    return row ? toEntry(row) : null;
  }

  async countFailed(actor: Actor): Promise<number> {
    const [row] = await withUserContext(this.db, actor, (tx) =>
      tx.select({ n: count() }).from(notificationLog).where(and(eq(notificationLog.status, "FAILED"))),
    );
    return row?.n ?? 0;
  }
}
