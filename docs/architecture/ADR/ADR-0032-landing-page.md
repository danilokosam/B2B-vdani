# ADR-0032: Landing page on `/`

- **Status:** Accepted (requested by the product owner, 2026-12-07)
- **Date:** 2026-12-07
- **Refines:** ADR-0021 (home screens), ADR-0026 (palettes)

## Context
The public home was a short band with two buttons and three steps. The
owner asked for a landing page that is attractive, eye-catching and
conveys the business idea, with CSS animations.

The visitors of `/` are the manufacturer's wholesale customers
(restaurants, bakeries, shops, distributors) and businesses that may
become customers. The idea to convey: an artisan food maker («el
obrador») takes wholesale orders online, with each customer's own
prices, a clear delivery day and every order followed until delivery.

## Decision
1. **Sections**, top to bottom:
   - top bar: brand, theme button, «Acceder» and «Solicitar cuenta»;
   - hero on the dark brand band: «Del obrador a tu negocio», what the
     portal is, both calls to action, and an animated order card that
     goes from «Pendiente» to «Entregado»;
   - who it is for: restaurants, bakeries, shops, distributors;
   - «Cómo funciona» in three steps;
   - what a customer can do (only features that exist: own prices,
     delivery day and minimum, repeat order, order status, delivery note,
     e-mails);
   - what the producer does behind the scenes (preparation sheet, routes,
     delivery notes), so customers see orders arrive complete;
   - a closing call to action and a short footer.
2. **Honest content:**
   - no invented figures, customers, testimonials or prices;
   - the animated order is labelled «Ejemplo»;
   - nothing that the portal does not do (no payments, no invoices);
   - no real company name: the portal keeps its generic brand.
3. **CSS-only animations**, server-rendered, no client JavaScript and no
   new dependency:
   - the hero card fills line by line and cycles through the order
     statuses; a delivery van crosses its road; an e-mail notice pops up;
   - soft moving background shapes in the hero;
   - sections rise into view with scroll-driven animations
     (`animation-timeline: view()`) where the browser supports them; in
     other browsers they are simply visible;
   - **`prefers-reduced-motion: reduce` turns every animation off** and
     shows the static content (first status, all lines, all sections).
4. The decorative order card is `aria-hidden`; everything it shows is
   also said in text on the page. Colours come from the theme tokens, so
   the light and dark palettes keep working.

## Consequences
- The first impression shows what the portal is for without signing in.
- Animations cost no JavaScript; scroll reveals depend on browser support
  and degrade to static content.
- Copy changes are code changes in `src/app/_components/landing/`.
