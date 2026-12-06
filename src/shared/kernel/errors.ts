/**
 * Error vocabulary shared by every module. See ADR-0006.
 *
 * - `AppError` values describe expected failures and travel inside `Result`.
 *   `code` is a stable, machine-readable identifier that presentation maps to a
 *   Spanish user message; `message` is an English developer description.
 * - `InfrastructureError` is thrown by adapters for unexpected technical
 *   failures. It is logged server-side and shown to users as a generic error.
 */
export type AppErrorKind =
  | "validation"
  | "business_rule"
  | "not_found"
  | "conflict"
  | "unauthenticated"
  | "forbidden";

export type AppErrorDetails = Readonly<Record<string, string | number | boolean>>;

export interface AppError {
  readonly kind: AppErrorKind;
  readonly code: string;
  readonly message: string;
  readonly details?: AppErrorDetails;
}

const makeError =
  (kind: AppErrorKind) =>
  (code: string, message: string, details?: AppErrorDetails): AppError =>
    details === undefined ? { kind, code, message } : { kind, code, message, details };

export const validationError = makeError("validation");
export const businessRuleError = makeError("business_rule");
export const notFoundError = makeError("not_found");
export const conflictError = makeError("conflict");
export const unauthenticatedError = makeError("unauthenticated");
export const forbiddenError = makeError("forbidden");

export class InfrastructureError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "InfrastructureError";
  }
}
