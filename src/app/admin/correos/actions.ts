"use server";

import { refresh } from "next/cache";
import { NOTIFICATION_MESSAGES } from "@/modules/notifications/presentation/labels";
import { getContainer } from "@/server/container";
import { getSession } from "@/server/session";
import { failure, type FormState } from "@/shared/ui/lib/form-state";

export async function retryNotificationAction(notificationId: string, _state: FormState): Promise<FormState> {
  const result = await getContainer().notifications.retry(await getSession(), notificationId);
  if (!result.ok) return failure(result.error, NOTIFICATION_MESSAGES);
  refresh();
  return result.value.sent
    ? { status: "success", message: "Correo enviado." }
    : { status: "error", message: "Ha vuelto a fallar. Revisa el motivo e inténtalo más tarde." };
}
