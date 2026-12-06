import { validationError, type AppError } from "./errors";
import { err, ok, type Result } from "./result";

// 4 MB keeps an upload (plus form overhead) under Vercel's 4.5 MB request body limit.
export const MAX_IMAGE_BYTES = 4 * 1024 * 1024;

export type ImageContentType = "image/jpeg" | "image/png" | "image/webp";

const startsWith = (bytes: Uint8Array, signature: readonly number[], offset = 0) =>
  bytes.length >= offset + signature.length && signature.every((byte, i) => bytes[offset + i] === byte);

/** Identifies the image type from its leading bytes; the file name and declared type are not trusted. */
export function detectImageType(bytes: Uint8Array): ImageContentType | null {
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return "image/jpeg";
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png";
  if (startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) && startsWith(bytes, [0x57, 0x45, 0x42, 0x50], 8)) return "image/webp";
  return null;
}

/** JPEG, PNG or WebP (by signature) of at most 4 MB. */
export function validateImageBytes(bytes: Uint8Array): Result<{ contentType: ImageContentType }, AppError> {
  const contentType = detectImageType(bytes);
  if (!contentType) return err(validationError("IMAGE_TYPE_NOT_ALLOWED", "Only JPEG, PNG and WebP images are allowed"));
  if (bytes.length > MAX_IMAGE_BYTES) return err(validationError("IMAGE_TOO_LARGE", "Image exceeds 4 MB"));
  return ok({ contentType });
}
