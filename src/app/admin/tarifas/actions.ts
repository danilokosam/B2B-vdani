"use server";

import { redirect } from "next/navigation";
import { PRICING_MESSAGES } from "@/modules/pricing/presentation/labels";
import { getContainer } from "@/server/container";
import { getSession } from "@/server/session";
import { formDataToObject, formValues } from "@/shared/ui/lib/form-data";
import { failure, type FormState } from "@/shared/ui/lib/form-state";

export async function createPriceListAction(_state: FormState, formData: FormData): Promise<FormState> {
  const result = await getContainer().pricing.createPriceList(await getSession(), formDataToObject(formData));
  if (!result.ok) return failure(result.error, PRICING_MESSAGES, formValues(formData));
  redirect(`/admin/tarifas/${result.value.priceListId}`);
}
