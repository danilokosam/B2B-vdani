# ADR-0007: Integer-cent money, basis-point VAT and documented rounding rules

- **Status:** Accepted
- **Date:** 2026-12-06

## Context
Prices differ per customer, products have different VAT (IVA) rates (e.g. 4%,
10%, 21%), and some products are sold by weight. Floating-point arithmetic
produces errors such as 0.1 + 0.2 ≠ 0.3.

## Decision
- **Currency:** EUR only (constant `Money.CURRENCY`).
- **Representation:** `Money` holds an integer number of **cents as `bigint`**;
  stored in Postgres as `bigint`. Never `number` floats, never `numeric` parsed
  into floats.
- **VAT rate:** integer **basis points** (2100 = 21%, 1000 = 10%), 0–10000,
  configured **per product** and copied onto each order item (ADR-0009).
- **Prices are stored excluding VAT.**
- **Rounding:** half away from zero (`divideRoundHalfUp`), to the cent.
- **Calculation rules:**
  1. Line net = net unit price × quantity, rounded to the cent **per line**.
  2. Tax base per VAT rate = sum of line nets with that rate.
  3. VAT per rate = tax base × rate, rounded **once per rate group**.
  4. Total = Σ tax bases + Σ VAT amounts.
  Implemented in `src/shared/kernel/vat.ts` (`calculateLineNet`,
  `calculateTaxTotals`) and covered by unit tests.
- **Parsing:** user input is parsed from decimal strings ("12,34" or "12.34")
  directly to integers; no float conversion.
- **Presentation** (with/without VAT shown first) is a configurable setting
  (ADR-0013); the stored values are always net + rate.

## Alternatives considered
- `number` cents: safe up to 9e15 but invites accidental float math with
  quantities; `bigint` makes mixing impossible at compile time.
- Decimal libraries (decimal.js, big.js): extra dependency; integer math is
  sufficient for our fixed scales.
- VAT per line: accumulates rounding differences and differs from the per-rate
  breakdown used on Spanish invoices.

## Consequences
- `bigint` must be serialized explicitly (e.g. strings) in JSON APIs.
- Totals are reproducible and stored with the order for history.

## Trade-offs
Slightly more verbose arithmetic in exchange for correctness.

## Future considerations
- **Pending confirmation with the customer:** whether their B2B prices are
  communicated with or without VAT (affects presentation only).
- Recargo de equivalencia (equivalence surcharge) for some retailers is NOT
  modeled yet; if required it will be added as an additional rate per customer.
- Invoicing is out of scope; any future invoicing module must apply legal rules.
