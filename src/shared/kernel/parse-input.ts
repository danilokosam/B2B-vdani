import { validationError, type AppError } from "./errors";
import { err, ok, type Result } from "./result";

/**
 * Structural view of a schema validator (zod's `safeParse` matches it), so the
 * kernel stays free of third-party imports.
 */
export interface SafeParser<T> {
  safeParse(
    input: unknown,
  ):
    | { success: true; data: T }
    | { success: false; error: { issues: readonly { path: readonly PropertyKey[]; message: string }[] } };
}

/** Key used for issues that do not belong to a specific field. */
export const FORM_LEVEL_FIELD = "_form";

/**
 * Validates untrusted input. On failure returns `INVALID_INPUT` whose details
 * map each field path ("billingAddress.postalCode") to a stable issue code
 * (the schema's message), which presentation translates to Spanish.
 */
export function parseInput<T>(schema: SafeParser<T>, input: unknown): Result<T, AppError> {
  const result = schema.safeParse(input);
  if (result.success) return ok(result.data);

  const fields: Record<string, string> = {};
  for (const issue of result.error.issues) {
    const key = issue.path.length > 0 ? issue.path.map(String).join(".") : FORM_LEVEL_FIELD;
    fields[key] ??= issue.message;
  }
  return err(validationError("INVALID_INPUT", "Input validation failed", fields));
}
