import { businessRuleError, type AppError } from "@/shared/kernel/errors";
import { validateImageBytes, type ImageContentType } from "@/shared/kernel/image-type";
import { err, type Result } from "@/shared/kernel/result";

export { detectImageType, MAX_IMAGE_BYTES, type ImageContentType } from "@/shared/kernel/image-type";

export const MAX_IMAGES_PER_PRODUCT = 8;

export interface ProductImage {
  readonly id: string;
  readonly productId: string;
  /** Object key in the private bucket; never exposed to the browser. */
  readonly storageKey: string;
  readonly contentType: ImageContentType;
  readonly altText: string | null;
  readonly sortOrder: number;
}

export function validateImageUpload(input: {
  readonly bytes: Uint8Array;
  readonly existingCount: number;
}): Result<{ contentType: ImageContentType }, AppError> {
  if (input.existingCount >= MAX_IMAGES_PER_PRODUCT) {
    return err(businessRuleError("IMAGE_LIMIT_REACHED", `A product can have at most ${MAX_IMAGES_PER_PRODUCT} images`));
  }
  return validateImageBytes(input.bytes);
}

/**
 * HTTP validator of an image. An image never changes under the same id (each
 * upload gets a new id and a new storage key), so the id is a strong ETag.
 */
export const imageEtag = (imageId: string): string => `"${imageId}"`;

/** True when the browser's If-None-Match already names this image (lists, weak form and "*" included). */
export function isImageUnchanged(ifNoneMatch: string | null | undefined, etag: string): boolean {
  if (!ifNoneMatch) return false;
  return ifNoneMatch
    .split(",")
    .map((tag) => tag.trim().replace(/^W\//, ""))
    .some((tag) => tag === "*" || tag === etag);
}
