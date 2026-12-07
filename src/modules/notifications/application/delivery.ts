import type { Clock } from "@/shared/kernel/clock";
import type { NotificationKind, NotificationPayload } from "../domain/notification";
import { renderNotification } from "../domain/templates";
import type { EmailSender, NotificationLog, OfficeDirectory } from "./ports";

export interface DeliveryDeps {
  readonly log: NotificationLog;
  readonly sender: EmailSender | null;
  readonly office: OfficeDirectory;
  readonly clock: Clock;
  readonly appUrl: string;
}

/** Used as sender name when the company name is not configured yet. */
export const DEFAULT_SENDER_NAME = "Portal mayorista";

export async function senderName(office: OfficeDirectory): Promise<string> {
  const { companyName } = await office.get();
  return companyName?.trim() || DEFAULT_SENDER_NAME;
}

/** Renders and sends a logged entry, then records the outcome. Returns whether it was sent. */
export async function attempt(
  deps: DeliveryDeps & { readonly sender: EmailSender },
  entry: { readonly id: string; readonly kind: NotificationKind; readonly recipient: string; readonly payload: NotificationPayload },
): Promise<boolean> {
  const fromName = await senderName(deps.office);
  const content = renderNotification(entry.kind, entry.payload, { appUrl: deps.appUrl, senderName: fromName });
  const outcome = await deps.sender.send({ to: entry.recipient, fromName, ...content });
  const at = deps.clock.now();
  if (outcome.ok) await deps.log.markSent(entry.id, at, outcome.providerId);
  else await deps.log.markFailed(entry.id, at, outcome.code);
  return outcome.ok;
}
