import { requireActiveCustomer, requireAdmin, type Session } from "@/modules/identity";
import type { Actor } from "@/shared/kernel/actor";
import { businessRuleError, notFoundError, type AppError } from "@/shared/kernel/errors";
import { parseInput } from "@/shared/kernel/parse-input";
import { err, ok, type Result } from "@/shared/kernel/result";
import { imageEtag, isImageUnchanged, validateImageUpload } from "../domain/product-image";
import { imageAltSchema } from "./inputs";
import type { CatalogRepository, FileStorage, IdGenerator } from "./ports";
import { isUuid } from "./validation";

const imageNotFound = () => err(notFoundError("IMAGE_NOT_FOUND", "Image not found"));

export function makeUploadProductImage(deps: { catalog: CatalogRepository; storage: FileStorage; newId: IdGenerator }) {
  return async (
    session: Session | null,
    productId: string,
    input: { readonly bytes: Uint8Array; readonly altText: unknown },
  ): Promise<Result<{ imageId: string }, AppError>> => {
    const admin = requireAdmin(session);
    if (!admin.ok) return admin;
    const altText = parseInput(imageAltSchema, input.altText);
    if (!altText.ok) return err({ ...altText.error, details: { altText: "too_long" } });

    const detail = isUuid(productId) ? await deps.catalog.findProduct(admin.value, productId) : null;
    if (!detail) return err(notFoundError("PRODUCT_NOT_FOUND", "Product not found"));
    if (detail.product.archivedAt) return err(businessRuleError("PRODUCT_ARCHIVED", "Restore the product before adding images"));
    const upload = validateImageUpload({ bytes: input.bytes, existingCount: detail.images.length });
    if (!upload.ok) return upload;

    // Random key: never derived from user input (no path traversal, no guessable names).
    const storageKey = `products/${productId}/${deps.newId()}`;
    await deps.storage.put(storageKey, input.bytes, upload.value.contentType);
    try {
      return ok(
        await deps.catalog.addImage(admin.value, {
          productId,
          storageKey,
          contentType: upload.value.contentType,
          altText: altText.value,
        }),
      );
    } catch (error) {
      await deps.storage.remove(storageKey).catch(() => undefined);
      throw error;
    }
  };
}

export function makeDeleteProductImage(deps: { catalog: CatalogRepository; storage: FileStorage }) {
  return async (session: Session | null, imageId: string): Promise<Result<void, AppError>> => {
    const admin = requireAdmin(session);
    if (!admin.ok) return admin;
    const image = isUuid(imageId) ? await deps.catalog.findImage(admin.value, imageId) : null;
    if (!image) return imageNotFound();
    await deps.catalog.removeImage(admin.value, imageId);
    // After the record is gone the file is unreachable; a failed delete only leaves an orphan object.
    await deps.storage.remove(image.storageKey).catch(() => undefined);
    return ok(undefined);
  };
}

export type ProductImageResponse =
  | { readonly notModified: true; readonly etag: string }
  | { readonly notModified: false; readonly etag: string; readonly bytes: Uint8Array; readonly contentType: string };

/**
 * Image bytes for admins and active customers (RLS hides images of archived
 * products from customers). When the browser already has the image
 * (If-None-Match), it answers «unchanged» without downloading the file from
 * storage: that download is the bucket bandwidth the hosting plan limits.
 * Who asks and whether the image still exists are checked either way.
 */
export function makeGetProductImage(deps: { catalog: CatalogRepository; storage: FileStorage }) {
  return async (
    session: Session | null,
    imageId: string,
    options: { readonly ifNoneMatch?: string | null } = {},
  ): Promise<Result<ProductImageResponse, AppError>> => {
    const actor = authorizeViewer(session);
    if (!actor.ok) return actor;
    const image = isUuid(imageId) ? await deps.catalog.findImage(actor.value, imageId) : null;
    if (!image) return imageNotFound();
    const etag = imageEtag(image.id);
    if (isImageUnchanged(options.ifNoneMatch, etag)) return ok({ notModified: true, etag });
    const file = await deps.storage.get(image.storageKey);
    return file ? ok({ notModified: false, etag, bytes: file.bytes, contentType: image.contentType }) : imageNotFound();
  };
}

function authorizeViewer(session: Session | null): Result<Actor, AppError> {
  if (session?.role === "ADMIN") return requireAdmin(session);
  return requireActiveCustomer(session);
}
