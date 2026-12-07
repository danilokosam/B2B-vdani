# ADR-0025: Side menu and clickable cards

- **Status:** Accepted (requested by the product owner, 2026-12-07)
- **Date:** 2026-12-07
- **Supersedes:** the "Responsive header" point of ADR-0021
- **Refines:** ADR-0024 (skeletons and view transitions)

## Context
ADR-0021 placed the whole menu in the header from 1280 px, and behind a
"Menú" button below that. With ten admin sections the header was crowded.
The product owner asked for a side menu like the Supabase dashboard, a
header with only the essentials, and a better admin home.

Many list cards (orders, customers, products, price lists, catalog) opened
their page only from the title link. Customers tap the card, not the
title, so they could not tell how to open it.

## Decision
1. **Header (56 px):**
   - menu button below 1024 px, then brand;
   - on the right: the cart, for customers who can buy, and the account
     menu;
   - nothing else.
2. **Side menu** (`SideNav`), with sections under short headings:
   - admin: «Día a día», «Gestión», «Sistema»;
   - customer: «Compras», «Mi negocio»;
   - groups come from `navGroupsFor` in `navigation.ts`.
3. **By screen width:**
   - **below 1024 px:** the «Menú» panel, with each section's description;
   - **1024–1279 px:** a 64 px column of icons. It widens to 240 px over the
     page while the pointer is on it, or while keyboard focus is in it, like
     Supabase. It does not widen on any focus: after a click the link keeps
     focus, and the menu would stay open over the page;
   - **from 1280 px:** open at 240 px. Labels matter more for this audience
     than the extra width.
4. **Skeleton and transitions:** the skeleton draws the same column, and
   both carry `view-transition-name: site-sidebar`. The menu stays still
   between pages, like the header (ADR-0024).
5. **Clickable cards** (`.link-card` in `globals.css`):
   - the title link stretches over the card with `::after`;
   - other links, buttons and fields stay usable on top of it;
   - `.link-card-ignore` leaves an area out of the link. The catalog uses it
     for its quantity and «Añadir» controls, so a mis-tap there never opens
     the product;
   - the title stays the link's accessible name, and only one link is read
     per card;
   - desktop table rows (customers, products) work the same way.
6. **Admin home:**
   - the day's four steps are numbered cards with an icon, a sentence and
     «Ir ahora»;
   - steps 1 and 4 open the order list already filtered (pending, in
     delivery);
   - all sections follow as cards with an arrow.

## Consequences
- **Narrower content:** about 240 px narrower from 1280 px. The content
  container (`max-w-7xl`) keeps lines readable.
- **During a page transition** (about 300 ms), clicks reach the transition
  layer, not the page. People do not click that fast. E2E tests must click
  through locators (which wait), not raw mouse coordinates.
- **New list cards** use `.link-card`, `.link-card-target` and, where
  needed, `.link-card-ignore`.
