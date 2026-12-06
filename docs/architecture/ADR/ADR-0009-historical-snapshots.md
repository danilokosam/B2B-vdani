# ADR-0009: Orders and delivery notes preserve historical data as snapshots

- **Status:** Accepted (implemented in Milestones 3–4)
- **Date:** 2026-12-06

## Context
Prices, VAT rates, product names, customer data and addresses change over time.
Past orders and delivery notes must never change as a consequence. For
weight-based products, the delivered quantity may differ from the requested one.

## Decision
- **Order items** copy at creation: product name, format name, unit, decimals,
  requested quantity, net unit price (cents), VAT rate (bp) and line net.
  Foreign keys to product/format remain for reporting (with `ON DELETE RESTRICT`;
  products are archived, never deleted).
- **Orders** copy the customer's business name, tax id and delivery address and
  store their computed totals (tax base, VAT, total) and the price list applied.
- **Prices are computed server-side** from the customer's current price list at
  order time. Client-submitted prices or totals are ignored.
- **Delivery notes** are immutable once ISSUED. They store a full snapshot
  (supplier, customer, lines, observations, valued/non-valued flag) and their
  own lines with `requested_quantity` and `delivered_quantity`. The admin
  records the delivered quantity while the note is DRAFT. The order item's
  requested quantity is **never** overwritten.
- Corrections are made by voiding a note and issuing a new one (new number);
  documents are never edited in place.
- Repeat-order copies products and quantities only; prices are recalculated.

## Alternatives considered
- Reading current product/price data when displaying history: history changes;
  rejected.
- Event sourcing: excessive for the MVP.

## Consequences
Some duplication of data, intentionally.

## Trade-offs
Storage over correctness risk: acceptable.

## Future considerations
**Pending business confirmation:** whether totals should be adjusted to the
delivered weight (catch-weight pricing). The model already keeps both quantities
and the unit price, so an adjustment can be computed later without migration of
history.
