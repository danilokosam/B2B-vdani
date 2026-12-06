"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { DELIVERY_MESSAGES } from "@/modules/delivery/presentation/labels";
import { getContainer } from "@/server/container";
import { getSession } from "@/server/session";
import { formDataToObject, formValues } from "@/shared/ui/lib/form-data";
import { failure, success, type FormState } from "@/shared/ui/lib/form-state";

/* The note id is bound on the server page; the use cases authorize and validate. */

export async function saveDraftAction(noteId: string, _state: FormState, formData: FormData): Promise<FormState> {
  // Line fields are named "delivered.<lineId>": kept flat on purpose (not nested objects).
  const values = formValues(formData);
  const result = await getContainer().delivery.saveDraft(await getSession(), noteId, values);
  if (!result.ok) return failure(result.error, DELIVERY_MESSAGES, values);
  refresh();
  return success("Borrador guardado.");
}

export async function discardDraftAction(noteId: string, orderId: string): Promise<FormState> {
  const result = await getContainer().delivery.discardDraft(await getSession(), noteId);
  if (!result.ok) return failure(result.error, DELIVERY_MESSAGES);
  redirect(`/admin/pedidos/${orderId}`);
}

export async function issueAction(noteId: string, _state: FormState, formData: FormData): Promise<FormState> {
  const result = await getContainer().delivery.issue(await getSession(), noteId, formDataToObject(formData));
  if (!result.ok) return failure(result.error, DELIVERY_MESSAGES, formValues(formData));
  refresh();
  return success(`Albarán ${result.value.number} emitido.`);
}

export async function voidAction(noteId: string, _state: FormState, formData: FormData): Promise<FormState> {
  const result = await getContainer().delivery.void(await getSession(), noteId, formDataToObject(formData));
  if (!result.ok) return failure(result.error, DELIVERY_MESSAGES, formValues(formData));
  refresh();
  return success("Albarán anulado.");
}
