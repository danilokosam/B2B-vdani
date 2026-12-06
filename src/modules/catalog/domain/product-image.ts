import { businessRuleError, validationError, type AppError } from "@/shared/kernel/errors";
import { err, ok, type Result } from "@/shared/kernel/result";

// 4 MB keeps an upload (plus form overhead) under Vercel's 4.5 MB request body limit.
export const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
export const MAX_IMAGES_PER_PRODUCT = 8;

export type ImageContentType = "image/jpeg" | "image/png" | "image/webp";

export interface ProductImage {
  readonly id: string;
  readonly productId: string;
  /** Object key in the private bucket; never exposed to the browser. */
  readonly storageKey: string;
  readonly contentType: ImageContentType;
  readonly altText: string | null;
  readonly sortOrder: number;
}

const startsWith = (bytes: Uint8Array, signature: readonly number[], offset = 0) =>
  bytes.length >= offset + signature.length && signature.every((byte, i) => bytes[offset + i] === byte);

/** Identifies the image type from its leading bytes; the file name and declared type are not trusted. */
export function detectImageType(bytes: Uint8Array): ImageContentType | null {
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return "image/jpeg";
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png";
  if (startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) && startsWith(bytes, [0x57, 0x45, 0x42, 0x50], 8)) return "image/webp";
  return null;
}

export function validateImageUpload(input: {
  readonly bytes: Uint8Array;
  readonly existingCount: number;
}): Result<{ contentType: ImageContentType }, AppError> {
  if (input.existingCount >= MAX_IMAGES_PER_PRODUCT) {
    return err(businessRuleError("IMAGE_LIMIT_REACHED", `A product can have at most ${MAX_IMAGES_PER_PRODUCT} images`));
  }
  const contentType = detectImageType(input.bytes);
  if (!contentType) return err(validationError("IMAGE_TYPE_NOT_ALLOWED", "Only JPEG, PNG and WebP images are allowed"));
  if (input.bytes.length > MAX_IMAGE_BYTES) return err(validationError("IMAGE_TOO_LARGE", "Image exceeds 4 MB"));
  return ok({ contentType });
}
