# ADR-0010: Order lifecycle, cancellation rules and preparation inclusion

- **Status:** Accepted (implemented in Milestone 3–4)
- **Date:** 2026-12-06

## Decision
Main flow:
`PENDING → CONFIRMED → PREPARING → READY_FOR_DELIVERY → IN_DELIVERY → DELIVERED`

`CANCELLED` is an alternative terminal state. `DELIVERED` and `CANCELLED` are
terminal: no transition leaves them.

| From | Allowed to | Who |
|---|---|---|
| PENDING | CONFIRMED | Admin |
| PENDING | CANCELLED | Owning customer (any customer user) or admin |
| CONFIRMED | PREPARING | Admin |
| PREPARING | READY_FOR_DELIVERY | Admin |
| READY_FOR_DELIVERY | IN_DELIVERY | Admin |
| IN_DELIVERY | DELIVERED | Admin |
| CONFIRMED, PREPARING, READY_FOR_DELIVERY, IN_DELIVERY | CANCELLED | Admin only |

- New customer orders start as PENDING.
- Every change inserts an `order_status_history` row: from, to, user, role,
  timestamp and optional reason (reason expected for cancellations).
- The transition table lives in the `orders` domain as data and is unit tested
  exhaustively; use cases check the actor's role against it.
- Skipping states (e.g. CONFIRMED → DELIVERED) is not allowed in the MVP.

**Preparation consolidation** includes CONFIRMED, PREPARING and
READY_FOR_DELIVERY by default; PENDING can be included through an explicit
filter; CANCELLED is always excluded. IN_DELIVERY and DELIVERED are excluded
(already prepared).

## Alternatives considered
Free status editing: no audit, invalid states; rejected.

## Consequences
Operational mistakes are corrected through cancellation, not by moving backwards.

## Future considerations
Backward transitions (e.g. READY → PREPARING) can be added to the table if the
business needs them, with a new ADR.
