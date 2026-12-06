"use server";

import { refresh } from "next/cache";
import { COMPANY_MESSAGES } from "@/modules/company/presentation/labels";
import { ORDERS_MESSAGES } from "@/modules/orders/presentation/labels";
import { getContainer } from "@/server/container";
import { getSession } from "@/server/session";
import { formDataToObject, formValues } from "@/shared/ui/lib/form-data";
import { failure, success, type FormState } from "@/shared/ui/lib/form-state";

export async function updateCompanySettingsAction(_state: FormState, formData: FormData): Promise<FormState> {
  const result = await getContainer().company.updateSettings(await getSession(), formDataToObject(formData));
  if (!result.ok) return failure(result.error, COMPANY_MESSAGES, formValues(formData));
  refresh();
  return success("Datos de la empresa guardados.");
}

export async function uploadLogoAction(_state: FormState, formData: FormData): Promise<FormState> {
  const file = formData.get("logo");
  if (!(file instanceof File) || file.size === 0) {
    return { status: "error", message: "Selecciona una imagen.", fieldErrors: { logo: "Selecciona una imagen." } };
  }
  const result = await getContainer().company.uploadLogo(await getSession(), new Uint8Array(await file.arrayBuffer()));
  if (!result.ok) return failure(result.error, COMPANY_MESSAGES);
  refresh();
  return success("Logotipo actualizado.");
}

export async function removeLogoAction(): Promise<FormState> {
  const result = await getContainer().company.removeLogo(await getSession());
  if (!result.ok) return failure(result.error, COMPANY_MESSAGES);
  refresh();
  return success("Logotipo quitado de los nuevos albaranes.");
}

export async function updateDeliverySettingsAction(_state: FormState, formData: FormData): Promise<FormState> {
  const result = await getContainer().orders.updateDeliverySettings(await getSession(), formDataToObject(formData));
  if (!result.ok) return failure(result.error, ORDERS_MESSAGES, formValues(formData));
  refresh();
  return success("Ajustes de reparto guardados.");
}

export async function addBlackoutDateAction(_state: FormState, formData: FormData): Promise<FormState> {
  const result = await getContainer().orders.addBlackoutDate(await getSession(), formDataToObject(formData));
  if (!result.ok) return failure(result.error, ORDERS_MESSAGES, formValues(formData));
  refresh();
  return success(`Fecha ${String(formData.get("date"))} bloqueada.`);
}

export async function removeBlackoutDateAction(date: string): Promise<FormState> {
  const result = await getContainer().orders.removeBlackoutDate(await getSession(), date);
  if (!result.ok) return failure(result.error, ORDERS_MESSAGES);
  refresh();
  return success("Fecha desbloqueada.");
}
