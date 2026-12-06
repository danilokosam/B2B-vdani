"use server";

import { refresh } from "next/cache";
import { ORDERS_MESSAGES } from "@/modules/orders/presentation/labels";
import { getContainer } from "@/server/container";
import { getSession } from "@/server/session";
import { formDataToObject, formValues } from "@/shared/ui/lib/form-data";
import { failure, success, type FormState } from "@/shared/ui/lib/form-state";

// The order id is bound on the server page; the use cases check ownership again.
export async function cancelOrderAction(orderId: string, _state: FormState, formData: FormData): Promise<FormState> {
  const result = await getContainer().orders.cancelMyOrder(await getSession(), orderId, formDataToObject(formData));
  if (!result.ok) return failure(result.error, ORDERS_MESSAGES, formValues(formData));
  refresh();
  return success("Pedido cancelado.");
}

export async function repeatOrderAction(orderId: string): Promise<FormState> {
  const result = await getContainer().orders.repeatOrder(await getSession(), orderId);
  if (!result.ok) return failure(result.error, ORDERS_MESSAGES);
  const { added, skipped } = result.value;
  const addedText = added === 0 ? "No se ha añadido ningún producto." : added === 1 ? "1 producto añadido al carrito." : `${added} productos añadidos al carrito.`;
  const skippedText = skipped.length > 0 ? ` No disponibles ahora: ${skipped.join(", ")}.` : "";
  refresh();
  return added === 0 ? { status: "error", message: `${addedText}${skippedText}` } : success(`${addedText}${skippedText}`);
}
