# ADR-0029: Guided page tours (Driver.js) and term help

- **Status:** Accepted (approved by the product owner, 2026-12-07)
- **Date:** 2026-12-07
- **Extends:** ADR-0021 (help on every screen)

## Context
The owner wants screens to explain themselves: a step-by-step walk of a
page, explaining each term (SKU, formats, VAT, status). It is a pilot on
`/admin/productos`; if the owner likes it, other pages follow.

Options evaluated:
- Driver.js: MIT, plain JavaScript, no dependencies;
- Shepherd.js and Intro.js: AGPL or a paid commercial licence;
- React Joyride, NextStep and Onborda: tied to React versions, some pull in an
  animation library;
- writing our own.

## Decision
1. **Driver.js** (MIT; licence checked in the package) runs the tours.
   - It already handles the spotlight overlay, scrolling, repositioning,
     keyboard (arrows, Esc) and `role="dialog"`.
   - It does not depend on React, so React or Next upgrades do not break it.
   - It is loaded with a dynamic import only when a tour starts.
2. **Tours are data,** like `PAGE_HELP`.
   - They live in `src/app/_components/page-tours.ts`, keyed by route.
   - Each step points at elements marked `data-tour="<name>"` and lists
     fallbacks: a phone shows cards instead of table columns.
   - A step with nothing on screen is skipped, e.g. the rows of an empty list.
   - Adding a page means adding its steps and the attributes, with no new
     component.
3. **The texts are fixed plain text.** Driver.js inserts titles and
   descriptions as HTML. A unit test forbids `<`, `>` and `&` in them, and
   they never contain user data.
4. **When it shows:**
   - automatically the first time this browser opens the page;
   - again at any time from «Ver recorrido» next to the title.
   - **Storage:** "seen" lives in `localStorage` under
     `tour:<id>:v<version>`, like the theme (no cookie, so partial
     prerendering is kept). Raising `version` shows a changed tour again.
   - **Blocked storage:** the tour never starts on its own, rather than on
     every visit.
5. **Look:** our tokens, in light and dark; Spanish buttons («Anterior»,
   «Siguiente», «Terminar», «Cerrar recorrido»); no animation with
   `prefers-reduced-motion`.
6. **Term help:** each column of the product table has an «i»
   (`HelpTip icon="info"`) that explains the term at any time. A tour is seen
   once; the «i» stays.
7. **E2E:**
   - other journeys start with every tour marked as seen
     (`playwright.config.ts`, `storageState`), so the overlay does not cover
     them;
   - `tests/e2e/tour.spec.ts` starts clean and checks the walk, that it is
     not shown again, the replay, Esc and the column help.

## Consequences
- **Dependency:** one runtime dependency (`driver.js`, ~15 KB of JavaScript and ~2 KB of CSS gzipped;
  the script is loaded on demand).
- **Not synced across devices:** "seen" is per browser. Storing it per
  user would need a table; not needed for the pilot.
- **Other pages:** only after the owner approves the pilot (PENDINGS.md).
