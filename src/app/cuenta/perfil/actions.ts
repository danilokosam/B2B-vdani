"use server";

import { refresh } from "next/cache";
import { CUSTOMER_MESSAGES } from "@/modules/customers/presentation/labels";
import { getContainer } from "@/server/container";
import { getSession } from "@/server/session";
import { formDataToObject, formValues } from "@/shared/ui/lib/form-data";
import { failure, success, type FormState } from "@/shared/ui/lib/form-state";

export async function updateProfileAction(_state: FormState, formData: FormData): Promise<FormState> {
  const session = await getSession();
  const result = await getContainer().customers.updateMyProfile(session, formDataToObject(formData));
  if (!result.ok) return failure(result.error, CUSTOMER_MESSAGES, formValues(formData));
  refresh();
  return success("Perfil actualizado.");
}
