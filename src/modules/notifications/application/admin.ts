import { z } from "zod";
import { requireAdmin, type Session } from "@/modules/identity";
import { businessRuleError, notFoundError, type AppError } from "@/shared/kernel/errors";
import { err, ok, type Result } from "@/shared/kernel/result";
import { NOTIFICATION_STATUSES } from "../domain/notification";
import { attempt, type DeliveryDeps } from "./delivery";
import type { NotificationEntry, NotificationLog } from "./ports";

export const NOTIFICATION_PAGE_SIZE = 30;

const blankToUndefined = (value: unknown) => (value === "" || value === null ? undefined : value);

const listSchema = z.object({
  status: z.preprocess(blankToUndefined, z.enum(NOTIFICATION_STATUSES).optional()).catch(undefined),
  page: z.preprocess(blankToUndefined, z.coerce.number().int().min(1).catch(1).default(1)),
});

const isUuid = (value: string) => z.uuid().safeParse(value).success;

export function makeListNotifications(deps: { readonly log: NotificationLog }) {
  return async (session: Session | null, input: unknown): Promise<Result<{ items: readonly NotificationEntry[]; total: number; page: number }, AppError>> => {
    const admin = requireAdmin(session);
    if (!admin.ok) return admin;
    const { status, page } = listSchema.parse(input ?? {});
    const found = await deps.log.list(admin.value, { status, page, pageSize: NOTIFICATION_PAGE_SIZE });
    return ok({ ...found, page });
  };
}

/** For the admin home: how many e-mails need attention. */
export function makeCountFailedNotifications(deps: { readonly log: NotificationLog }) {
  return async (session: Session | null): Promise<Result<number, AppError>> => {
    const admin = requireAdmin(session);
    if (!admin.ok) return admin;
    return ok(await deps.log.countFailed(admin.value));
  };
}

/** An admin retries a failed e-mail; it is rendered again from its stored data. */
export function makeRetryNotification(deps: DeliveryDeps) {
  return async (session: Session | null, id: string): Promise<Result<{ sent: boolean }, AppError>> => {
    const admin = requireAdmin(session);
    if (!admin.ok) return admin;
    const entry = isUuid(id) ? await deps.log.findById(admin.value, id) : null;
    if (!entry) return err(notFoundError("NOTIFICATION_NOT_FOUND", "Notification not found"));
    if (entry.status !== "FAILED" || !entry.recipient) {
      return err(businessRuleError("NOTIFICATION_NOT_RETRYABLE", "Only failed e-mails can be retried"));
    }
    if (!deps.sender) return err(businessRuleError("EMAIL_NOT_CONFIGURED", "E-mail sending is not configured"));
    const sent = await attempt({ ...deps, sender: deps.sender }, { id: entry.id, kind: entry.kind, recipient: entry.recipient, payload: entry.payload });
    return ok({ sent });
  };
}
