import { validationError, type AppError } from "@/shared/kernel/errors";
import { LocalDate, zonedNow } from "@/shared/kernel/local-date";
import { err, ok, type Err, type Result } from "@/shared/kernel/result";

export const isUuid = (value: unknown): value is string =>
  typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);

/** Turns domain errors into field errors, like `parseInput` does. */
export function fieldErrors(fields: Readonly<Record<string, AppError>>): Err<AppError> {
  return err(
    validationError(
      "INVALID_INPUT",
      "Input validation failed",
      Object.fromEntries(Object.entries(fields).map(([field, error]) => [field, error.code.toLowerCase()])),
    ),
  );
}

/** An optional ISO date, defaulting to today in the business time zone. */
export function dateOrToday(raw: string | undefined, now: Date, timeZone: string): Result<LocalDate, AppError> {
  if (raw === undefined) return ok(zonedNow(now, timeZone).date);
  const date = LocalDate.parse(raw);
  return date.ok ? date : fieldErrors({ date: date.error });
}
