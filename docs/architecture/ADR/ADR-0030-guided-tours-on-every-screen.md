# ADR-0030: Guided tours on every signed-in screen

- **Status:** Accepted (approved by the product owner, 2026-12-07)
- **Date:** 2026-12-07
- **Extends:** ADR-0029 (pilot on `/admin/productos`)

## Context
The owner approved the Productos pilot and asked for the same tours on the
other pages.

## Decision
1. **Scope:** every screen that shows the standard header with help
   (`helpFor`):
   - admin: 16 screens; customer: 7 screens, 23 in total;
   - public pages (home, sign-in, registration) keep only their «?»: they
     are short and have nothing to walk through.
2. **No per-page wiring:**
   - `helpFor(route)` also returns the route's tour, and `PageHeader` shows
     «Ver recorrido» and starts it on the first visit;
   - a page gets its tour only by having steps in `page-tours.ts`.
3. **Targets:**
   - `section:<id>` points at the `<section aria-labelledby="<id>">` the
     pages already have, so labelled sections need no extra marker;
   - everything else uses a `data-tour` marker;
   - **long lists:** steps point at their first item (`first-item`), with
     the whole list as fallback, so the highlight fits on a phone.
4. **The first step** of each tour is titled with the screen's name from
   `PAGE_HELP`.
5. **Tests:**
   - unit: every signed-in screen has a tour; every target exists in the
     source (a typo would otherwise make a step vanish silently); the texts
     are plain;
   - E2E: `tests/e2e/support/tours.ts` (`toursSeen`) gives journeys a
     browser with every tour seen, and the tour tests unmark only the tours
     they check.

## Consequences
- **First-time users** see a short tour on each screen the first time they
  open it: 2 to 9 steps, Esc to leave.
  - Each tour is remembered separately, per browser.
  - A "do not show tours again" switch can be added if the owner wants it.
- **Changing a screen** that has a tour means checking its steps. The target
  test catches removed markers; changed texts need a raised `version` to be
  shown again.
