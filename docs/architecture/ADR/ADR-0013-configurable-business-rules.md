# ADR-0013: Business schedules and commercial settings are data, not code

- **Status:** Accepted (implemented progressively from Milestone 3)
- **Date:** 2026-12-06

## Context
Delivery days, cutoff times, minimum order amounts, holidays and customer
restrictions are not yet confirmed with the first customer.

## Decision
Store these rules as configuration in the database, editable by admins:
- `company_settings` (single row): supplier identity for documents, price
  presentation mode (net / gross first), default valued/non-valued delivery
  notes, default minimum order amount, order cutoff time and lead days.
- `delivery_weekdays` (or a column on settings): allowed delivery weekdays.
- `delivery_blackout_dates`: holidays / unavailable dates with a reason.
- `customer_delivery_rules`: optional per-customer overrides (allowed weekdays,
  minimum order amount).
- A pure domain service (`orders/domain/delivery-date-policy`) evaluates these
  rules with an injected `Clock` in the `BUSINESS_TIMEZONE` (Europe/Madrid).

No schedule values are hard-coded. Seeds provide neutral defaults for
development only.

## Consequences
Rules can change without deployments; the policy remains unit-testable.

## Future considerations
Per-route delivery days if routes run on specific weekdays.
