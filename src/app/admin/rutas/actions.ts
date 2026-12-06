"use server";

import { refresh } from "next/cache";
import { DELIVERY_MESSAGES } from "@/modules/delivery/presentation/labels";
import { getContainer } from "@/server/container";
import { getSession } from "@/server/session";
import { formDataToObject, formValues } from "@/shared/ui/lib/form-data";
import { failure, success, type FormState } from "@/shared/ui/lib/form-state";

export async function createRouteAction(_state: FormState, formData: FormData): Promise<FormState> {
  const result = await getContainer().delivery.createRoute(await getSession(), formDataToObject(formData));
  if (!result.ok) return failure(result.error, DELIVERY_MESSAGES, formValues(formData));
  refresh();
  return success(`Ruta «${String(formData.get("name")).trim()}» creada.`);
}

export async function updateRouteAction(routeId: string, _state: FormState, formData: FormData): Promise<FormState> {
  const result = await getContainer().delivery.updateRoute(await getSession(), routeId, formDataToObject(formData));
  if (!result.ok) return failure(result.error, DELIVERY_MESSAGES, formValues(formData));
  refresh();
  return success("Ruta guardada.");
}
