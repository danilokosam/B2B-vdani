"use server";

import { refresh } from "next/cache";
import { CUSTOMER_MESSAGES } from "@/modules/customers/presentation/labels";
import { DELIVERY_MESSAGES } from "@/modules/delivery/presentation/labels";
import { getContainer } from "@/server/container";
import { getSession } from "@/server/session";
import { formDataToObject, formValues } from "@/shared/ui/lib/form-data";
import { failure, success, type FormState } from "@/shared/ui/lib/form-state";

/*
 * The customer id is bound on the server page; authorization and validation
 * happen in the use cases (a forged id or a non-admin session is rejected there).
 */

export async function approveAction(customerId: string, _state: FormState, formData: FormData): Promise<FormState> {
  const result = await getContainer().customers.approve(await getSession(), { customerId, priceListId: formData.get("priceListId") });
  if (!result.ok) return failure(result.error, CUSTOMER_MESSAGES);
  refresh();
  return success("Cliente aprobado.");
}

export async function rejectAction(customerId: string, _state: FormState, formData: FormData): Promise<FormState> {
  const result = await getContainer().customers.reject(await getSession(), { customerId, reason: formData.get("reason") });
  if (!result.ok) return failure(result.error, CUSTOMER_MESSAGES);
  refresh();
  return success("Solicitud rechazada.");
}

export async function deactivateAction(customerId: string): Promise<FormState> {
  const result = await getContainer().customers.deactivate(await getSession(), { customerId });
  if (!result.ok) return failure(result.error, CUSTOMER_MESSAGES);
  refresh();
  return success("Cliente desactivado.");
}

export async function reactivateAction(customerId: string): Promise<FormState> {
  const result = await getContainer().customers.reactivate(await getSession(), { customerId });
  if (!result.ok) return failure(result.error, CUSTOMER_MESSAGES);
  refresh();
  return success("Cliente reactivado.");
}

export async function assignRouteAction(customerId: string, _state: FormState, formData: FormData): Promise<FormState> {
  const result = await getContainer().delivery.assignCustomerRoute(await getSession(), customerId, formDataToObject(formData));
  if (!result.ok) return failure(result.error, DELIVERY_MESSAGES, formValues(formData));
  refresh();
  return success("Ruta guardada.");
}

export async function updateCustomerAction(customerId: string, _state: FormState, formData: FormData): Promise<FormState> {
  const result = await getContainer().customers.updateByAdmin(await getSession(), customerId, formDataToObject(formData));
  if (!result.ok) return failure(result.error, CUSTOMER_MESSAGES, formValues(formData));
  refresh();
  return success("Datos guardados.");
}
