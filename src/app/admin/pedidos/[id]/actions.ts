"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { DELIVERY_MESSAGES } from "@/modules/delivery/presentation/labels";
import { ORDERS_MESSAGES } from "@/modules/orders/presentation/labels";
import { getContainer } from "@/server/container";
import { getSession } from "@/server/session";
import { formDataToObject, formValues } from "@/shared/ui/lib/form-data";
import { failure, success, type FormState } from "@/shared/ui/lib/form-state";

/* The order id is bound on the server page; the use cases authorize and validate. */

export async function changeStatusAction(orderId: string, _state: FormState, formData: FormData): Promise<FormState> {
  const result = await getContainer().orders.changeStatus(await getSession(), orderId, formDataToObject(formData));
  if (!result.ok) return failure(result.error, ORDERS_MESSAGES, formValues(formData));
  refresh();
  return success("Estado actualizado.");
}

export async function createDeliveryNoteAction(orderId: string): Promise<FormState> {
  const result = await getContainer().delivery.createDraft(await getSession(), orderId);
  if (!result.ok) return failure(result.error, DELIVERY_MESSAGES);
  redirect(`/admin/albaranes/${result.value.noteId}`);
}
