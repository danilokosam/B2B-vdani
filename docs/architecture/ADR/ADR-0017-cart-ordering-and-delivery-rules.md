# ADR-0017: Cart, order placement, numbering and delivery rules

- **Status:** Accepted
- **Date:** 2026-12-06
- **Refines:** ADR-0007 (money and VAT), ADR-0009 (snapshots), ADR-0010 (order lifecycle), ADR-0013 (configurable business rules)

## Context
Milestone 3 lets active customers order. Several points were open:
- where the cart lives and whether it stores prices;
- how one order is created atomically, and how double submission is
  prevented;
- how order numbers are assigned safely under concurrency;
- how delivery rules are evaluated without hard-coding the business's
  schedule, which is not known yet;
- how far the database enforces the lifecycle and snapshot rules.

## Decision
1. **Module ownership.** `orders` owns `carts`, `cart_items`, `orders`,
   `order_items`, `order_status_history`, `delivery_settings`,
   `delivery_blackout_dates` and `document_counters`. It reaches other
   modules only through ports wired in the container:
   - `OrderableFormatSource` (catalog: rule, VAT, availability; archived
     formats are absent);
   - `OrderingPriceSource` (pricing: the current customer's net prices);
   - `OrderingCustomerSource` (customers: the snapshot data of an ACTIVE
     customer).
   The catalog page gets its "add to cart" control from the route through a
   render slot, so catalog presentation does not depend on orders.
2. **Persistent cart without prices.** One cart per customer in the database
   (works across devices). Lines hold only format and quantity. Prices,
   line nets and totals are recalculated on every read and again at
   placement. A cart line is checked against the format's **current** rule,
   availability and price; lines that fail are flagged and block checkout
   (`CART_HAS_INVALID_LINES`). Limits: 200 lines, 99,999 units per line.
3. **Atomic placement.** `OrderRepository.place` runs one transaction under
   the customer's RLS context:
   1. bump the cart version only if it still equals the version the customer
      saw (`CART_CHANGED` otherwise; this also stops double submission);
   2. take the next number from `app.next_document_number('PED', year)`;
   3. insert the order (snapshots and totals), its items and the first
      history row (→ PENDING);
   4. empty the cart.
   The year is the business-time-zone year of placement. Numbers are
   `PED-YYYY-NNNNNN`. A rolled-back transaction may leave a gap; orders are
   not invoices.
4. **Numbering function.** `document_counters` has no grants. The
   `SECURITY DEFINER` function upserts the counter row (the row lock
   serializes concurrent orders) and allows the `PED` series to active
   customers and every series to admins. M4 delivery notes reuse it.
5. **Delivery-date policy** is a pure domain service over a `LocalDate`
   value (calendar date, no time zone) and the business-local time
   (`zonedNow`, `BUSINESS_TIMEZONE`):
   - earliest = today + lead days, + 1 when the current local time is at or
     after the cutoff;
   - dates must be allowed weekdays, not blackout dates, and within the
     horizon;
   - the server offers the dates and re-validates the chosen one.
6. **Delivery rules are data** (ADR-0013): a single `delivery_settings` row
   (weekdays, cutoff, lead days, horizon, minimum order in net cents) and
   `delivery_blackout_dates`, edited at `/admin/ajustes`. The migration
   inserts **invented** starting values (Monday–Friday, 12:00, 1 day, 30
   days, no minimum), as the product owner asked on 2026-12-06; the business
   replaces them. Per-customer overrides are deferred.
7. **Minimum order** compares with the **net** total; 0 disables it.
8. **Lifecycle in the domain, guarded in the database.** The ADR-0010
   transition table lives in `orders/domain/order-status.ts` and is tested
   exhaustively. Admin cancellations require a reason; customer
   cancellations accept an optional one. In the database:
   - the trigger `app.protect_order_columns` freezes every column except
     `status` and `updated_at` for every role, and lets a non-admin only move
     PENDING → CANCELLED;
   - `order_items` and `order_status_history` are insert-only (no UPDATE or
     DELETE grants);
   - status updates check the expected current status
     (`ORDER_STATUS_CHANGED`).
9. **Repeat order** adds a past order's formats and quantities to the cart,
   summing with existing lines and validating each against the current rule;
   items that can no longer be ordered are skipped and reported by name.
   Prices are always current (ADR-0009).
10. **Address snapshot.** The order copies the customer's business name, tax
    id and default delivery address, plus notes of up to 500 characters.

## Alternatives considered
- **Cart in the browser (cookie or local storage):** lost across devices and
  invites trusting client data; rejected.
- **Storing prices in the cart:** stale prices at checkout; rejected.
- **A Postgres sequence per year:** sequences cannot be created per year
  without DDL at runtime, and they are not transactional; rejected in favour
  of a counter row.
- **Placing orders with `withPrivilegedTransaction`:** would bypass RLS for
  a customer action; rejected. The only privileged piece is the narrow
  numbering function.
- **Idempotency keys:** the cart version already gives the same protection
  for this flow.

## Consequences
- Prices may change between viewing the cart and confirming; the order uses
  the prices at confirmation, which the page states.
- Order numbers can have gaps.
- `persistence` table definitions cannot import the domain, so the status
  enum is repeated in the schema; a unit test keeps both lists equal.

## Future considerations
- Admin order dashboard and status-change UI (M4); delivery-note numbering
  through the same function.
- Order emails after commit (M5, ADR-0011).
- Per-customer delivery rules and per-route delivery days if the business
  needs them.
