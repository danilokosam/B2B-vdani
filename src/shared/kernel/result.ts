/**
 * Outcome of an operation that can fail for an expected, business-level reason.
 *
 * Expected failures (validation, business rules, not found, forbidden) are
 * returned as values so callers must handle them. Unexpected failures (bugs,
 * infrastructure outages) are thrown instead. See ADR-0006.
 */
export type Ok<T> = { readonly ok: true; readonly value: T };
export type Err<E> = { readonly ok: false; readonly error: E };
export type Result<T, E> = Ok<T> | Err<E>;

export const ok = <T>(value: T): Ok<T> => ({ ok: true, value });
export const err = <E>(error: E): Err<E> => ({ ok: false, error });
