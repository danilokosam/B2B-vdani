"use server";

import { redirect } from "next/navigation";
import { IDENTITY_MESSAGES } from "@/modules/identity/presentation/messages";
import { getContainer } from "@/server/container";
import { homeFor } from "@/server/session";
import { formDataToObject, formValues } from "@/shared/ui/lib/form-data";
import { failure, type FormState } from "@/shared/ui/lib/form-state";

export async function signInAction(_state: FormState, formData: FormData): Promise<FormState> {
  const result = await getContainer().identity.signIn(formDataToObject(formData));
  if (!result.ok) return failure(result.error, IDENTITY_MESSAGES, formValues(formData));
  redirect(homeFor(result.value));
}
