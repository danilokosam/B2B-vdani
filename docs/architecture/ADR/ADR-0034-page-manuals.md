# ADR-0034: Page manuals, in the app and as a PDF

- **Status:** Proposed (requested by the product owner on 2026-12-07; pending approval of the result)
- **Date:** 2026-12-07
- **Builds on:** ADR-0021 (in-app help), ADR-0029/0030 (guided tours), ADR-0012 (PDF with react-pdf)

## Context
The owner asked for a «Manual» button on the order screens. It should
explain in detail what the page does and what every button does, answer
the questions a user may have, include screenshots, open in a window
inside the app and be downloadable. There are two order screens with
different readers:
- `/pedidos`, the customer's «Mis pedidos»;
- `/admin/pedidos`, the administration's «Pedidos».

The owner chose both. The «?» tips and the guided tour stay as they are.
The manual is the detailed level of help.

## Decision
1. **One source:**
   - each manual is plain data (`Manual` in `src/shared/ui/lib/manual.ts`);
   - the content lives in `src/app/_components/page-manuals.ts`, next to
     `page-help.ts` and `page-tours.ts`;
   - the window and the PDF are both rendered from it, so they cannot
     disagree.
   - **Blocks:** text, numbered steps, lists, terms (statuses, buttons,
     fields), screenshots, tips and frequent questions. Each answer says
     why first, then lists the cases or the steps to follow.
2. **Where it shows:**
   - `helpFor(route)` returns the route's manual and `PageHeader` shows
     «Manual» (book icon) next to «Ver recorrido»;
   - the list and the detail of an order share one manual: the actions are
     on the detail page;
   - only the four order routes have a manual for now.
3. **Window:**
   - a Base UI `Dialog` (focus trap, Esc, title and description announced);
   - on a computer: contents on the side, with the section being read
     highlighted. A section chosen in the contents is highlighted at once and
     stays so while the window scrolls; at the end, the last section is
     highlighted even if its heading cannot reach the top;
   - on a phone: full screen, with the contents at the top, the summary
     capped at two lines, and screenshots that open full size on tap.
4. **PDF:**
   - `GET /manuales/<id>` renders it on request with `@react-pdf/renderer`,
     the library the delivery notes already use, so no new dependency;
   - it has a cover with the contents, numbered sections, the screenshots
     and «Página X de Y»;
   - it is served as `attachment`, with `private, no-store` caching.
   - **Access:** signed-in users only (401 otherwise). The administration
     manual is for admins only (404 for others): it describes screens
     customers do not have.
   - Manuals are static help, not business data, so the route checks the
     role itself instead of going through a module use case.
5. **Screenshots:**
   - PNG files in `public/manuales/<manual>/`, taken from the local demo by
     `pnpm manual:screenshots`;
   - the script writes each image's real size into `page-manuals.ts`;
   - it refuses anything but `localhost`, because it moves one demo order
     to «En preparación» to show «Crear albarán» and its draft;
   - `outputFileTracingIncludes` ships the images with the PDF function on
     Vercel.
6. **Guided tour:**
   - it no longer starts automatically if a window is already on screen
     (for example, the manual opened within the first 400 ms);
   - it stays unseen and starts on the next visit.

## Tests
- **Unit** (`page-manuals.test.ts`, `manual.test.ts`):
  - the four routes offer the right manual, and each manual has the right
    audience;
  - ids work as addresses and section ids are unique;
  - every manual has at least six sections and four screenshots, and ends
    with frequent questions;
  - texts use only characters the PDF font (Helvetica, Windows-1252) can
    print;
  - every screenshot exists at its declared size and has a description;
  - **every «name» in a manual exists in the app's code** (or is one of its
    own section titles), so a renamed button breaks the build instead of
    the manual;
  - both manuals render as PDFs with their images.
- **E2E** (`manual.spec.ts`, desktop and phone):
  - the admin opens the manual, jumps to a section from the contents,
    downloads the PDF and closes the window with Esc;
  - a new customer opens their manual and downloads it, and gets 404 for
    the administration manual;
  - without a session, the download answers 401.

## Consequences
- Writing a manual for another screen means adding its content and
  screenshots. No new code is needed.
- **When a screen changes:**
  - run `pnpm manual:screenshots`;
  - the «name» test flags renamed buttons and fields;
  - descriptions of behaviour still need a human review.
- About 390 KB of images are added to the repository.
- The PDF is rendered on each download (about 0.3 s locally); caching it
  can wait until it is needed.
