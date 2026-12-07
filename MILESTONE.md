# MILESTONE.md — Current milestone

Previous milestones: [Milestone 0](docs/milestones/milestone-0.md) ·
[Milestone 1](docs/milestones/milestone-1.md) ·
[Milestone 2](docs/milestones/milestone-2.md) ·
[Milestone 3](docs/milestones/milestone-3.md) ·
[Milestone 4](docs/milestones/milestone-4.md) (all approved 2026-12-06).

## Between Milestone 4 and Milestone 5 — Visual design and in-app guidance

**Status:** ✅ APPROVED by the product owner on 2026-12-07 (requested
2026-12-06; merged in PR #9). The product owner approved starting Milestone 5
the same day.

### Objectives
- A colour palette and typeface that suit the business (an artisan
  sausage manufacturer) and stay readable and accessible.
- Short, plain-language guidance on every page, section and main button,
  so a non-technical person knows what each part does.
- Keep it brief: the detailed user manual (one page per screen, viewable
  and downloadable as PDF) comes later and will reuse the same help texts.

### Tasks and acceptance criteria
| # | Task | Acceptance criteria | Status |
|---|---|---|---|
| 1 | Palette, status colours and typeface | Tokens only; WCAG AA text contrast; no new dependency | ✅ |
| 2 | Help registry for every page | Unit test: every page covered, none stale, texts short | ✅ |
| 3 | `PageHeader`, `SectionHeader`, `HelpTip` (tap and hover) | Applied to every page; key sections explained | ✅ |
| 4 | Home screens and menu | `/admin/inicio` (admin landing), cards on `/cuenta`; icons and current section | ✅ |
| 5 | E2E | `guidance.spec.ts`; existing journeys updated for the new landing page and menu | ✅ |
| 6 | Docs | ADR-0021, FEATURES, ARCHITECTURE, TESTING, DECISIONS, CLAUDE.md | ✅ |
| 7 | Responsive header | One row aligned with the content; side menu below 1280 px; no overflow from 375 px | ✅ |
| 8 | Realistic demo data (brought forward at the owner's request, 2026-12-06) | `pnpm demo:seed`: coherent invented business through the use cases; local databases only | ✅ |

### Results
- Unit 403, integration 92 and E2E 50 (mobile and desktop) tests pass;
  `pnpm check` green.
- Two interface bugs found and fixed:
  - links styled as outline buttons had no border;
  - the menu could not scroll on a phone, so its last entries were
    unreachable (found by the E2E suite).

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
- [x] Tests green (unit, integration, E2E); `pnpm check` green
- [x] Green in CI (pull request #9)
- [x] Docs updated; product owner review (approved 2026-12-07)
