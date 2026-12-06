"use server";

import { refresh } from "next/cache";
import { PRICING_MESSAGES } from "@/modules/pricing/presentation/labels";
import { getContainer } from "@/server/container";
import { getSession } from "@/server/session";
import { formDataToObject, formValues } from "@/shared/ui/lib/form-data";
import { failure, success, type FormState } from "@/shared/ui/lib/form-state";

const done = (message: string): FormState => {
  refresh();
  return success(message);
};

export async function updatePriceListAction(priceListId: string, _state: FormState, formData: FormData): Promise<FormState> {
  const result = await getContainer().pricing.updatePriceList(await getSession(), priceListId, formDataToObject(formData));
  return result.ok ? done("Tarifa guardada.") : failure(result.error, PRICING_MESSAGES, formValues(formData));
}

export async function archivePriceListAction(priceListId: string): Promise<FormState> {
  const result = await getContainer().pricing.archivePriceList(await getSession(), priceListId);
  return result.ok ? done("Tarifa archivada.") : failure(result.error, PRICING_MESSAGES);
}

export async function restorePriceListAction(priceListId: string): Promise<FormState> {
  const result = await getContainer().pricing.restorePriceList(await getSession(), priceListId);
  return result.ok ? done("Tarifa restaurada.") : failure(result.error, PRICING_MESSAGES);
}

export async function savePricesAction(priceListId: string, _state: FormState, formData: FormData): Promise<FormState> {
  const result = await getContainer().pricing.savePrices(await getSession(), priceListId, formDataToObject(formData));
  if (!result.ok) {
    return failure(result.error, PRICING_MESSAGES, formValues(formData));
  }
  const { changed } = result.value;
  return done(changed === 0 ? "No había cambios que guardar." : changed === 1 ? "1 precio actualizado." : `${changed} precios actualizados.`);
}
