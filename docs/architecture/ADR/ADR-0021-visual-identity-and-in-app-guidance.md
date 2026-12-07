# ADR-0021: Visual identity and in-app guidance

- **Status:** Accepted (product-owner request, 2026-12-06; between Milestones
  4 and 5)
- **Note:** the "Responsive header" point is superseded by ADR-0025 (side menu, 2026-12-07); the palette by ADR-0026 (light and dark themes, 2026-12-07).
- **Date:** 2026-12-06

## Context
- The portal is used by non-technical people: restaurant and shop owners on
  their phones, and the manufacturer's staff in the office.
- They need to know, on every screen, what it is for and what its main
  buttons do. They do not need long text: a detailed user manual (one
  chapter per screen, viewable and downloadable as PDF) is planned for
  later.
- The interface used the neutral shadcn/ui defaults and gave no guidance.

## Decision

### 1. Palette "obrador" (tokens in `src/app/globals.css`)
- **Colours:**
  - warm cream background and smoked-cocoa text;
  - primary actions in a paprika red (`--primary`);
  - a mustard accent (`--accent`, `--brand-accent`);
  - a dark brown header (`--brand`).
- **Status colours** are separate from the brand red: `--success` (done),
  `--warning` (waiting for someone) and `--info` (under way). They are
  exposed as badge and alert variants and used for order, delivery-note and
  customer statuses.
- **Contrast:** text colours keep at least 4.5:1 on their backgrounds
  (WCAG AA).
- **No dark theme:** it is not used, so its tokens were removed.

### 2. Typeface
- **Figtree**, loaded with `next/font` (self-hosted at build time, no
  runtime request to Google). It is friendly, very legible at small sizes
  and has clear figures for prices and quantities.
- No new dependency.

### 3. In-app guidance
- **One registry of help texts:** `src/app/_components/page-help.ts`
  (`PAGE_HELP`), keyed by route. Each entry has a name, a one-sentence
  summary and up to four short tips.
  - A unit test requires an entry for every `page.tsx` and none for missing
    pages, and keeps the texts short.
  - The registry is the seed of the future user manual: one chapter per
    route.
- **`PageHeader`** (shared UI) shows the title, the summary and a "?" with
  the tips.
- **`SectionHeader`** adds a short description to each section, plus a "?"
  for the sections with consequences (issuing, voiding, status changes,
  approval, prices).
- **`HelpTip`** is a Base UI popover rather than a tooltip:
  - it opens on hover with a mouse and on tap on a phone, where hover does
    not exist;
  - it is keyboard accessible and announced as "Ayuda: …".
- **Home screens:**
  - admins land on `/admin/inicio`: the working day in four steps and one
    card per section;
  - active customers get the same cards on `/cuenta`;
  - menu items and cards reuse the registry's names and summaries.
- **Responsive header**, one row, aligned with the content (shared container
  that widens with the screen):
  - from 1280 px: brand, the whole menu with icons and the current section
    highlighted, and an account button;
  - below 1280 px (phones, tablets, small laptops): a "Menú" button opens a
    side panel listing each section with its one-line explanation, so the
    menu doubles as a guide;
  - the account button shows the initials; it opens who is signed in and
    "Cerrar sesión".

## Consequences
- Every new page must add its help entry, or the unit test fails. This
  keeps the guidance and the future manual complete.
- Changing a label in the UI may require updating its help text. The texts
  name buttons exactly, so the user can find them.
- Two existing interface bugs were found and fixed in this work:
  - links styled as outline buttons had no visible border (class conflict,
    now merged in `buttonVariants`);
  - the scrolling menu was wider than a phone screen, so its last entries
    could not be reached.

## Alternatives considered
- **Hover tooltips** (Base UI Tooltip). Rejected: they do not work on touch
  screens, and most customers use a phone.
- **Help texts spread across components.** Rejected: the manual needs one
  source, and coverage could not be checked.
- **A guided tour library.** Rejected: it adds a dependency and is
  intrusive for daily use. It can be reconsidered for onboarding later.
