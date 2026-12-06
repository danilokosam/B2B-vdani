"use server";

import { refresh } from "next/cache";
import { CATALOG_MESSAGES } from "@/modules/catalog/presentation/labels";
import { getContainer } from "@/server/container";
import { getSession } from "@/server/session";
import { formDataToObject, formValues } from "@/shared/ui/lib/form-data";
import { failure, success, type FormState } from "@/shared/ui/lib/form-state";

/*
 * Ids are bound on the server page; every use case re-authorizes the admin
 * and checks that the format or image belongs to the product.
 */
const done = (message: string): FormState => {
  refresh();
  return success(message);
};

export async function updateProductAction(productId: string, _state: FormState, formData: FormData): Promise<FormState> {
  const result = await getContainer().catalog.updateProduct(await getSession(), productId, formDataToObject(formData));
  return result.ok ? done("Producto guardado.") : failure(result.error, CATALOG_MESSAGES, formValues(formData));
}

export async function archiveProductAction(productId: string): Promise<FormState> {
  const result = await getContainer().catalog.archiveProduct(await getSession(), productId);
  return result.ok ? done("Producto archivado.") : failure(result.error, CATALOG_MESSAGES);
}

export async function restoreProductAction(productId: string): Promise<FormState> {
  const result = await getContainer().catalog.restoreProduct(await getSession(), productId);
  return result.ok ? done("Producto restaurado.") : failure(result.error, CATALOG_MESSAGES);
}

export async function createFormatAction(productId: string, _state: FormState, formData: FormData): Promise<FormState> {
  const input = formDataToObject(formData);
  const result = await getContainer().catalog.createFormat(await getSession(), productId, input);
  return result.ok ? done(`Formato «${String(input.name ?? "")}» añadido.`) : failure(result.error, CATALOG_MESSAGES, formValues(formData));
}

export async function updateFormatAction(productId: string, formatId: string, _state: FormState, formData: FormData): Promise<FormState> {
  const result = await getContainer().catalog.updateFormat(await getSession(), productId, formatId, formDataToObject(formData));
  return result.ok ? done("Formato guardado.") : failure(result.error, CATALOG_MESSAGES, formValues(formData));
}

export async function archiveFormatAction(productId: string, formatId: string): Promise<FormState> {
  const result = await getContainer().catalog.archiveFormat(await getSession(), productId, formatId);
  return result.ok ? done("Formato archivado.") : failure(result.error, CATALOG_MESSAGES);
}

export async function restoreFormatAction(productId: string, formatId: string): Promise<FormState> {
  const result = await getContainer().catalog.restoreFormat(await getSession(), productId, formatId);
  return result.ok ? done("Formato restaurado.") : failure(result.error, CATALOG_MESSAGES);
}

export async function uploadImageAction(productId: string, _state: FormState, formData: FormData): Promise<FormState> {
  const file = formData.get("image");
  if (!(file instanceof File) || file.size === 0) {
    return { status: "error", message: "Selecciona una imagen.", fieldErrors: { image: "Selecciona una imagen." } };
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  const result = await getContainer().catalog.uploadImage(await getSession(), productId, { bytes, altText: formData.get("altText") });
  return result.ok ? done(`Imagen «${file.name}» subida.`) : failure(result.error, CATALOG_MESSAGES);
}

export async function deleteImageAction(imageId: string): Promise<FormState> {
  const result = await getContainer().catalog.deleteImage(await getSession(), imageId);
  return result.ok ? done("Imagen eliminada.") : failure(result.error, CATALOG_MESSAGES);
}
