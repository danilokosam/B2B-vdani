# ADR-0024: Loading skeletons and view transitions

- **Status:** Accepted (requested by the product owner, 2026-12-07; Milestone 5)
- **Date:** 2026-12-07
- **Refines:** ADR-0021 (visual design)

## Context
Every private page is dynamic: it reads the session, so it streams behind a
Suspense boundary. The old fallback replaced the whole page, header included,
with three grey blocks. On every navigation the header vanished and came
back. The product owner asked for better skeletons and smoother page changes.

## Decision
1. **One skeleton per kind of page** (`src/app/_components/page-skeleton.tsx`):
   - `list`, `cards`, `detail` and `form`, chosen in each `page.tsx`;
   - the skeleton draws the same header bar as `AppShell` (brand and
     placeholders, nothing clickable);
   - it is announced to screen readers as «Cargando…»;
   - the light sweep animates `transform`, so it does not repaint on the
     main thread.
2. **React `<ViewTransition>`** (Next.js App Router, no configuration):
   - `AppShell` gets `enter="page-enter"` / `exit="page-exit"`;
   - the skeleton gets `exit="skeleton-exit"`;
   - both use `default="none"`, so form updates and refreshes do not
     animate;
   - each boundary must be the **outermost** element it wraps: React only
     animates boundaries that are themselves inserted or removed;
   - the header carries `view-transition-name: site-header` in both the
     skeleton and the shell, and the CSS keeps it still;
   - old content fades out in 120 ms; new content fades in and rises 8 px in
     about 320 ms;
   - `prefers-reduced-motion` turns every animation off;
   - browsers without the API just swap the content.
3. **No directional slides** (forward/back). Navigation here is mostly
   between sibling sections of a menu, where a direction would mean nothing.

## Consequences
- **Header:** it never disappears during navigation, and the change of page
  reads as one movement.
- **History navigation:** Back and Forward are not animated (React skips
  `popstate` navigations); they behave as before.
- **New pages:** pass the skeleton variant that matches their shape.
