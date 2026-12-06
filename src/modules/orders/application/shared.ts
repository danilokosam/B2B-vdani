import { validationError, type AppError } from "@/shared/kernel/errors";
import { err, type Err } from "@/shared/kernel/result";

/** Turns a domain validation error into a field error, like `parseInput` does. */
export function fieldError(field: string, error: AppError): Err<AppError> {
  return err(validationError("INVALID_INPUT", "Input validation failed", { [field]: error.code.toLowerCase() }));
}

export const isUuid = (value: unknown): value is string =>
  typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
