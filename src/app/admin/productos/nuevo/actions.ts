"use server";

import { redirect } from "next/navigation";
import { CATALOG_MESSAGES } from "@/modules/catalog/presentation/labels";
import { getContainer } from "@/server/container";
import { getSession } from "@/server/session";
import { formDataToObject, formValues } from "@/shared/ui/lib/form-data";
import { failure, type FormState } from "@/shared/ui/lib/form-state";

export async function createProductAction(_state: FormState, formData: FormData): Promise<FormState> {
  const result = await getContainer().catalog.createProduct(await getSession(), formDataToObject(formData));
  if (!result.ok) return failure(result.error, CATALOG_MESSAGES, formValues(formData));
  redirect(`/admin/productos/${result.value.productId}`);
}
