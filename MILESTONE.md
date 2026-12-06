# MILESTONE.md — Current milestone

Previous milestones: [Milestone 0](docs/milestones/milestone-0.md) ·
[Milestone 1](docs/milestones/milestone-1.md) ·
[Milestone 2](docs/milestones/milestone-2.md) ·
[Milestone 3](docs/milestones/milestone-3.md) ·
[Milestone 4](docs/milestones/milestone-4.md) (all approved 2026-12-06).

## Between Milestone 4 and Milestone 5 — Visual design and in-app guidance

**Status:** 🚧 IN PROGRESS (requested by the product owner, 2026-12-06).
Milestone 5 does **not** start until the product owner approves it.

### Objectives
- A colour palette and typeface that suit the business (an artisan
  sausage manufacturer) and stay readable and accessible.
- Short, plain-language guidance on every page, section and main button,
  so a non-technical person knows what each part does.
- Keep it brief: the detailed user manual (one page per screen, viewable
  and downloadable as PDF) comes later and will reuse the same help texts.

### Pending manufacturer confirmation (unchanged, ADR-0019)
1. Pricing basis for variable weight: ordered quantity, delivered quantity or
   actual weight? The same for every product?
2. Which products are sold by weight, which are packages with a nominal
   weight, and which are fixed units?
3. Is there a permitted weight tolerance?
4. Should customers see the delivered quantities, actual weights and
   amounts?
5. Recargo de equivalencia: needed? where? which rates?
6. Which legal or sanitary data do delivery notes need?
7. Wholesale prices with or without VAT? This sets the default display mode.
8. Delivery notes valued or non-valued by default?

### Definition of Done
- [ ] Tests green (unit, integration, E2E); `pnpm check` green
- [ ] Green in CI (pull request)
- [ ] Docs updated; product owner review
