# ADR-0008: Integer-thousandth quantities and per-format quantity rules

- **Status:** Accepted
- **Date:** 2026-12-06

## Context
Products are sold in different formats (units, packages, boxes, kilograms…).
Some formats allow decimals (5.15 kg), others do not (12 packages). Each format
has its own minimum and increment. Preparation consolidation must never add
incompatible units.

## Decision
- `Quantity` stores an integer number of **thousandths** of the format's unit
  (`milli`): 5.15 kg → 5150, 12 packages → 12000. Stored as `integer`.
- Each **product format** defines its own `QuantityRule`:
  `unit` (UNIT | PACKAGE | BOX | KILOGRAM | LITER), `decimals` (0–3),
  `minimum` and `step` (increment). Invariants: step representable with the
  allowed decimals; minimum positive and a multiple of step.
- Validation order: precision → minimum → step, each with a stable error code.
- **Consolidation groups by `product_format_id`**, never by product or by unit
  name, so two formats are never summed together.
- Format names ("Caja 6 paquetes", "Bandeja 500 g") are free text; the unit is
  a closed list. Conversions between formats (box → packages) are **not** done
  automatically.

## Alternatives considered
- `numeric(12,3)`: correct in Postgres but drivers return strings/floats; easy to
  misuse in TypeScript.
- Grams/units as base units: forces per-unit scales and conversion logic.

## Consequences
Rules are data, so new formats need no code changes.

## Trade-offs
UI must convert user decimals to thousandths (`Quantity.parse`) and back.

## Future considerations
Unit conversions (e.g. box = 6 packages) could be modeled as explicit
conversion factors on formats if consolidation needs it.
