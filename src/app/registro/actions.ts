"use server";

import { redirect } from "next/navigation";
import { CUSTOMER_MESSAGES } from "@/modules/customers/presentation/labels";
import { getContainer } from "@/server/container";
import { formDataToObject, formValues } from "@/shared/ui/lib/form-data";
import { failure, type FormState } from "@/shared/ui/lib/form-state";

export async function registerAction(_state: FormState, formData: FormData): Promise<FormState> {
  const input = formDataToObject(formData);
  // Without the checkbox the delivery address defaults to the billing address.
  if (formData.get("separateDelivery") !== "on") delete input.deliveryAddress;

  const result = await getContainer().customers.register(input);
  if (!result.ok) return failure(result.error, CUSTOMER_MESSAGES, formValues(formData));
  redirect("/registro/enviada");
}
