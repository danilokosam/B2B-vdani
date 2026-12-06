# ADR-0006: Result values for expected failures, exceptions for unexpected ones

- **Status:** Accepted
- **Date:** 2026-12-06

## Context
Business operations fail for expected reasons (invalid quantity, product
unavailable, forbidden status transition) and for unexpected ones (database
down, bugs). Users need clear Spanish messages; logs must not contain secrets
or personal data; clients must never see stack traces.

## Decision
- `Result<T, AppError>` (`src/shared/kernel/result.ts`) for expected failures.
- `AppError` = `{ kind, code, message, details? }` (`errors.ts`):
  - `kind`: validation | business_rule | not_found | conflict |
    unauthenticated | forbidden, mapped by presentation to HTTP status / UI state.
  - `code`: stable identifier (e.g. `QUANTITY_BELOW_MINIMUM`) mapped by
    presentation to a Spanish message. `message` is English, for developers.
- Adapters throw `InfrastructureError` (with `cause`) for technical failures.
  The presentation boundary catches it, logs it server-side without personal
  data, and returns a generic Spanish error.
- Domain code never throws for business outcomes; it throws only for
  programming errors (e.g. `RangeError` on impossible values).

## Alternatives considered
- Exceptions everywhere: failures become invisible in signatures.
- A functional library (neverthrow, Effect): extra dependency and learning cost
  for a ~10-line type.

## Consequences
Callers must handle the error branch; TypeScript enforces it.

## Trade-offs
Slightly more verbose call sites.

## Future considerations
A shared `code → Spanish message` catalog in presentation (Milestone 1) is the
first step towards i18n.
