# MILESTONE.md — Current milestone

Previous milestones: [Milestone 0](docs/milestones/milestone-0.md) ·
[Milestone 1](docs/milestones/milestone-1.md) ·
[Milestone 2](docs/milestones/milestone-2.md) (all approved 2026-12-06).

## Milestone 3 — Cart and ordering

**Status:** ✅ COMPLETED — awaiting product-owner review (started and finished 2026-12-06).

### Objectives
Active customers build a cart from the catalog, choose an available delivery
date and place an order. The order is priced on the server, is created in one
transaction with snapshots and totals, and starts as PENDING with its status
history. Customers see their order history, repeat a past order and cancel an
order while it is PENDING. Delivery rules (weekdays, cutoff, lead time,
holidays, minimum order) are configuration that administrators edit.

### Scope
In:
- `orders` module: cart, delivery-date policy, order placement, history,
  repeat order, status transitions (ADR-0010) with history.
- Delivery settings and blackout dates as data (ADR-0013), editable at
  `/admin/ajustes`.
- Customer UI: add to cart from the catalog, `/carrito`, `/pedidos`,
  `/pedidos/[id]` (detail, cancel, repeat).
- Admin: read-only list of a customer's orders on the customer detail page.
- RLS for every new table, with integration tests; E2E journey.

Out (later milestones):
- Admin order dashboard, filters and status-change UI (M4). The
  status-change use case and its rules are built and tested in M3.
- Order emails (M5).
- Per-customer delivery rules (ADR-0013 lists them as optional; not needed
  until the business asks).
- Editing an order after placement (not in the specification).

### Decisions for this milestone ([ADR-0017](docs/architecture/ADR/ADR-0017-cart-ordering-and-delivery-rules.md))
1. **Module ownership.** `orders` owns `carts`, `cart_items`, `orders`,
   `order_items`, `order_status_history`, `delivery_settings`,
   `delivery_blackout_dates` and `document_counters`.
   - Format data comes from catalog through a port (`OrderableFormatSource`).
   - Prices come from pricing (`netPricesForCurrentCustomer`).
   - Customer data for the snapshot comes from customers
     (`OrderingCustomerSource`).
   - All ports are wired in the container.
2. **The cart is stored in the database**, one cart per customer. It has no
   prices: prices are recalculated every time the cart or the checkout is
   shown, and again when the order is placed.
3. **Delivery-date policy**, a pure domain service in the business timezone
   (`BUSINESS_TIMEZONE`):
   - earliest date = today + lead days, + 1 more day when the order is placed
     at or after the cutoff time;
   - the date must fall on an allowed weekday, must not be a blackout date and
     must be within the booking horizon.
   - The customer chooses from the dates the server offers. The server
     validates the chosen date again when the order is placed.
4. **Minimum order** is compared with the order's **net total** (before VAT).
   0 means no minimum.
5. **Delivery rules are chosen by the business, not by us** (product owner,
   2026-12-06: the client's business model is not known yet). Every value is
   editable at `/admin/ajustes`: delivery weekdays, cutoff time, lead days,
   booking horizon, minimum order and holidays. The seed ships reasonable
   **invented defaults** so the app works out of the box: Monday–Friday,
   cutoff 12:00, 1 lead day, 30-day horizon, no minimum, no holidays.
6. **Placing an order** is one transaction:
   - check the cart version (blocks double submission: `CART_CHANGED`);
   - assign the order number `PED-YYYY-NNNNNN` from `document_counters`
     through a database function;
   - insert the order with its snapshots and totals, the items and the first
     history row (→ PENDING);
   - empty the cart.
   - Totals follow ADR-0007: line net = unit price × quantity rounded to the
     cent, and VAT rounded once per VAT rate.
7. **Blocked checkout.** Lines whose format is no longer orderable (archived,
   unavailable, unpriced, or a quantity that breaks the current rule) are
   shown flagged. The order cannot be placed until the customer fixes them
   (`CART_HAS_INVALID_LINES`).
8. **Repeat order** adds the products and quantities of a past order to the
   cart, summing quantities when a format is already there. Items that can no
   longer be ordered are skipped and reported. Prices are always the current
   ones.
9. **Cancellation.**
   - The customer may cancel while the order is PENDING; a reason is optional.
   - An admin may cancel from any non-terminal status; a reason is required.
   - Status updates check the current status, so a concurrent change is
     detected (`ORDER_STATUS_CHANGED`).
10. **Snapshot address.** The order copies the customer's business name, tax
    id and delivery address, plus the customer's notes for that order (up to
    500 characters).

### Tasks and acceptance criteria

| # | Task | Acceptance criteria | Status |
|---|---|---|---|
| 1 | Order status domain | ADR-0010 transition table tested exhaustively (allowed and refused, by role); terminal states | ✅ |
| 2 | Delivery-date policy | Cutoff, lead days, weekdays, blackout dates, horizon; timezone-safe local dates; available-date list | ✅ |
| 3 | Cart | Add, update, remove; quantity validated by the format rule; active customers only; at most 200 lines | ✅ |
| 4 | Checkout and placement | Server prices; flagged invalid lines; minimum order; date validation; one transaction; number; snapshots; totals; history; cart emptied; double submit refused | ✅ |
| 5 | History and detail | Customer sees only their own orders; items, totals, VAT breakdown, status history | ✅ |
| 6 | Repeat and cancel | Repeat adds to the cart and reports skipped items; customer cancels only PENDING; admin status-change use case | ✅ |
| 7 | Delivery settings | Admin edits weekdays, cutoff, lead days, horizon, minimum; adds and removes blackout dates | ✅ |
| 8 | Schema + migrations + RLS | New tables with checks; customers write only their own cart and orders; items immutable; only PENDING → CANCELLED for customers; counters only through the function; tests | ✅ |
| 9 | UI (Spanish, mobile-first) | Add to cart in the catalog, `/carrito`, `/pedidos`, `/pedidos/[id]`, `/admin/ajustes`, orders on the admin customer page | ✅ |
| 10 | E2E | Cart → order → history → repeat → cancel; another customer cannot open the order (404) | ✅ |
| 11 | Docs | ADR-0017 and all affected `.md` files | ✅ |

### Results (local, 2026-12-06)
- `pnpm check`: typecheck ✓, lint ✓ (0 warnings), **330 unit/architecture
  tests passed**, production build ✓. `drizzle-kit generate`: no schema drift.
- `pnpm test:integration`: **75 passed**, incl. orders RLS (12), order,
  cart and settings repositories, and `findOrderableFormats`. The orders RLS
  tests were mutation-checked: weakening the insert policy and the order
  trigger made 3 of them fail; the database was then reset.
- `pnpm test:e2e`: **36 passed** (mobile + desktop Chromium), incl. the M3
  journey: an invalid quantity is explained; the cart is priced on the
  server (13,50 € → 14,85 € with 10 % VAT; updated to 9,00 € → 9,90 €); the
  order is placed with a `PED-YYYY-NNNNNN` number and the cart is emptied;
  history; repeat; cancellation with reason; another customer gets 404; the
  admin sees the order on the customer's page; blackout dates are added and
  removed.

### Pending work and open questions (for the product owner)
1. **Are wholesale prices communicated with or without VAT?** The catalog and
   cart currently show the net price + VAT (provisional). Changing it only
   affects presentation.
2. ~~Delivery rules for M3~~ **Answered (2026-12-06):** use invented defaults
   and let the client set their own at `/admin/ajustes` (decision 5).
3. ~~Still open from Milestone 0~~ **Decided by the product owner
   (2026-12-06), see below and [ADR-0018](docs/architecture/ADR/ADR-0018-business-decisions-weight-surcharge-company-staging.md).**
4. **Out of scope** (not in the specification; can be proposed later):
   product categories, CSV import, image resizing.

### Notes from the product owner
- **Demo profile (after the MVP):** once the MVP works end to end, create a
  test profile with fictitious data (products, prices, customers, orders) so
  the client can sign in and try the application. Planned for Milestone 5
  (see ROADMAP.md); not part of this milestone.

### Business decisions (product owner, 2026-12-06) — ADR-0018
**Confirmed:**
- **Variable weight:**
  - requested and delivered quantities are stored independently (delivered
    on the delivery-note line, M4);
  - the order is never overwritten;
  - both weight-based and unit-based products are supported.
- **Recargo de equivalencia:** not applied to anyone; the tax model stays
  extensible; nothing is hard-coded.
- **Supplier data:** configurable `company_settings` (legal and commercial
  name, CIF/NIF, fiscal address, phone, email, logo), admin-editable,
  snapshotted on delivery notes; planned for M4.
- **Staging:** yes; separate Supabase projects and env variables;
  production data is never used for testing; planned for M5.

**⚠️ Pending manufacturer confirmation** (nothing implemented):
1. Variable weight:
   - Is the amount based on the delivered weight (the preferred rule)?
   - Which products are sold by weight, and which are packs with a nominal
     weight?
   - Is there a tolerance?
   - Should customers see the delivered weight and amount?
   - When is the weight known?
2. Recargo de equivalencia:
   - Does any customer require it?
   - Should it appear on orders and valued notes, or only on invoices?
   - Which rates apply? (Confirm with the tax advisor.)
3. Delivery notes: is extra legal or sanitary data needed (Registro
   Mercantil, RGSEAA number, legal text)?
4. Wholesale prices: shown with or without VAT (question 1 above)?

### Configuration model approved before Milestone 4 (2026-12-06) — [ADR-0019](docs/architecture/ADR/ADR-0019-configuration-model-weights-documents-presentation.md)
**Confirmed architectural decisions:**
- **Weights:**
  - nominal weight belongs to the product format, actual weight to the
    delivery-note line;
  - the two are always independent and never overwrite each other or the
    ordered quantity;
  - configuration is per format, and the sale type is derived.
- **Pricing bases documented:** ordered quantity, delivered quantity or
  actual weight, with examples. None is implemented. A nominal weight does
  not imply billing by actual weight.
- **VAT presentation:**
  - company setting, default net + VAT separately (the current behaviour);
  - presentation only, never calculations;
  - no customer-specific setting in the MVP.
- **Company settings:** typed columns, including optional Registro
  Mercantil, RGSEAA and legal text.
- **Delivery notes:**
  - company default, chosen per note at issue;
  - immutable once issued; corrections by void (reason) and reissue;
  - prices always stored.
- **History:**
  - orders keep their checkout prices, VAT and amounts;
  - notes keep their own snapshot;
  - configuration changes never rewrite history.

**Pending manufacturer confirmation** (supersedes the list above):
1. Pricing basis for variable weight: ordered quantity, delivered quantity
   or actual weight? The same for every product?
2. Which products are sold by weight, which are packages with a nominal
   weight (and what weight), and which are fixed units?
3. Is there a permitted weight tolerance?
4. Should customers see the delivered quantities, actual weights and
   amounts?
5. Recargo de equivalencia: needed? where? which rates?
6. Which legal or sanitary data do delivery notes need (Registro Mercantil,
   RGSEAA, legal text)?
7. Wholesale prices with or without VAT? This sets the default display
   mode.
8. Delivery notes valued or non-valued by default?

**Affected future milestones:**
- **M4:**
  - company settings, including the optional legal fields, price display
    mode and valued default;
  - nominal weight on formats and order items;
  - delivered quantity, actual weight and unit price on note lines;
  - per-note valued choice;
  - void and reissue.
  The valued line amount waits for answer 1.
- **Not in M4:**
  - recargo de equivalencia;
  - weight tolerance;
  - customer-specific presentation and valued defaults.
- **M5:** staging environment and demo profile on staging.
- **Later:** recargo de equivalencia, only if confirmed.

### Closing task (requested by the product owner, 2026-12-06, mid-milestone) — ✅ done
The product owner sent decisions on the four Milestone 0 business questions
(variable weight, *recargo de equivalencia*, supplier data for delivery notes,
staging environment). They do **not** change this milestone's scope. After
M3 is complete:
1. Record them in DECISIONS.md and the relevant ADRs. Update DATABASE.md,
   ARCHITECTURE.md, FEATURES.md, ROADMAP.md and the future milestone plans.
2. Keep confirmed decisions separate from items still pending manufacturer
   confirmation, and list exactly what needs confirming.
3. Implement no unconfirmed business rule.
4. Report briefly, then wait for approval before Milestone 4.

### Definition of Done
- [x] Tests written first; unit, integration, E2E green locally
- [x] Green in CI (pull request #4)
- [x] `pnpm check` green; **all affected `.md` documents updated**
- [ ] PR merged with all checks green
- [ ] Product-owner review and explicit approval before Milestone 4
