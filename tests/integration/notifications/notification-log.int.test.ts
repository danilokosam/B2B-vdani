import { inArray, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { DrizzleNotificationLog } from "@/modules/notifications/infrastructure/drizzle-notification-log";
import { notificationLog } from "@/modules/notifications/infrastructure/persistence/notifications.schema";
import type { DatabaseHandle } from "@/shared/infrastructure/db/client";
import { withPrivilegedTransaction, withUserContext } from "@/shared/infrastructure/db/rls";
import { TestData } from "../support/fixtures";
import { createTestDatabase } from "../support/test-database";

/** The e-mail log on the real table (ADR-0011, ADR-0022): admin-only reads, system writes. */
let handle: DatabaseHandle;
let data: TestData;
let log: DrizzleNotificationLog;
let customer: { customerId: string; userId: string };
let adminId: string;
const created: string[] = [];

const failure = async (work: Promise<unknown>): Promise<string> => {
  try {
    await work;
    return "no error";
  } catch (error) {
    const cause = (error as { cause?: { message?: string } }).cause;
    return cause?.message ?? String(error);
  }
};

beforeAll(async () => {
  handle = createTestDatabase(2);
  data = new TestData(handle.db);
  log = new DrizzleNotificationLog(handle.db);
  customer = await data.activeCustomer(await data.priceList());
  adminId = await data.admin();
});

afterAll(async () => {
  if (created.length > 0) await withPrivilegedTransaction(handle.db, (tx) => tx.delete(notificationLog).where(inArray(notificationLog.id, created)));
  await data.cleanup();
  await handle.close();
});

describe("notification log", () => {
  it("records, fails and resends an entry, and lists it for the admin", async () => {
    const at = new Date("2095-01-02T10:00:00Z");
    const id = await log.record({ kind: "ORDER_RECEIVED", recipient: "int@test.example", payload: { orderNumber: "PED-9" }, status: "PENDING", skipCode: null, at });
    created.push(id);
    await log.markFailed(id, at, "RESEND_HTTP_500");
    const failed = await log.findById({ userId: adminId }, id);
    expect(failed).toMatchObject({ status: "FAILED", attempts: 1, lastErrorCode: "RESEND_HTTP_500", payload: { orderNumber: "PED-9" } });
    expect(await log.countFailed({ userId: adminId })).toBeGreaterThanOrEqual(1);

    await log.markSent(id, at, "re-1");
    expect(await log.findById({ userId: adminId }, id)).toMatchObject({ status: "SENT", attempts: 2, lastErrorCode: null, sentAt: at });
    const page = await log.list({ userId: adminId }, { status: "SENT", page: 1, pageSize: 500 });
    expect(page.items.some((e) => e.id === id)).toBe(true);
    expect(page.items.every((e) => e.status === "SENT")).toBe(true);
  });

  it("records skipped entries with their reason and no recipient", async () => {
    const id = await log.record({ kind: "NEW_ORDER", recipient: null, payload: {}, status: "SKIPPED", skipCode: "OFFICE_EMAIL_MISSING", at: new Date() });
    created.push(id);
    expect(await log.findById({ userId: adminId }, id)).toMatchObject({ status: "SKIPPED", recipient: null, lastErrorCode: "OFFICE_EMAIL_MISSING" });
  });
});

describe("RLS: notification log", () => {
  it("is hidden from customers and cannot be written by any user", async () => {
    const id = await log.record({ kind: "ACCOUNT_APPROVED", recipient: "x@test.example", payload: {}, status: "SKIPPED", skipCode: "EMAIL_NOT_CONFIGURED", at: new Date() });
    created.push(id);
    expect(await log.findById({ userId: customer.userId }, id)).toBeNull();
    expect(await log.countFailed({ userId: customer.userId })).toBe(0);
    expect((await log.list({ userId: customer.userId }, { page: 1, pageSize: 10 })).total).toBe(0);

    expect(
      await failure(
        withUserContext(handle.db, { userId: adminId }, (tx) =>
          tx.execute(sql`insert into public.notification_log (kind, payload, status) values ('NEW_ORDER', '{}'::jsonb, 'SKIPPED')`),
        ),
      ),
    ).toMatch(/permission denied/);
    expect(
      await failure(
        withUserContext(handle.db, { userId: adminId }, (tx) => tx.execute(sql`update public.notification_log set attempts = 9 where id = ${id}`)),
      ),
    ).toMatch(/permission denied/);
  });

  it("refuses provider messages as error codes", async () => {
    expect(
      await failure(
        withPrivilegedTransaction(handle.db, (tx) =>
          tx.execute(sql`insert into public.notification_log (kind, payload, status, last_error_code) values ('NEW_ORDER', '{}'::jsonb, 'FAILED', 'invalid to: a@b.c')`),
        ),
      ),
    ).toMatch(/notification_log_error_code/);
  });
});
