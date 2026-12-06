# MILESTONE.md — Current milestone

Previous milestones: [Milestone 0](docs/milestones/milestone-0.md) ·
[Milestone 1](docs/milestones/milestone-1.md) ·
[Milestone 2](docs/milestones/milestone-2.md) ·
[Milestone 3](docs/milestones/milestone-3.md) (all approved 2026-12-06).

## Milestone 4 — Administration and operations

**Status:** ✅ DELIVERED — awaiting product owner approval (started 2026-12-06).

### Objectives
The business runs its daily operation in the application:
- **Orders:** find them with filters and move them through the lifecycle.
- **Preparation:** see each delivery day's preparation totals per product
  format.
- **Routes:** group customers into basic routes.
- **Delivery notes:** record delivered quantities and actual weights, and
  issue immutable delivery notes (PDF), valued or non-valued.
- **Configuration:** company data, the nominal weight of formats and the
  price presentation become configuration (ADR-0019).

### Scope
**In:**
- **Admin orders** (`orders` module):
  - `/admin/pedidos`: dashboard with filters (status, delivery date,
    customer, route) and pagination;
  - `/admin/pedidos/[id]`: order detail with the allowed status changes
    (ADR-0010; cancelling requires a reason) and the history.
- **Preparation consolidation** (`/admin/preparacion`):
  - totals per product format for a delivery date;
  - default statuses CONFIRMED, PREPARING, READY_FOR_DELIVERY, with PENDING
    optional (ADR-0010);
  - order count, drill-down to the contributing orders, CSV export.
- **Routes** (new `delivery` module):
  - `/admin/rutas`: create, rename, activate and deactivate routes;
  - assign a route on the admin customer page;
  - `/admin/reparto`: the day's orders grouped by route.
- **Delivery notes** (`delivery` module):
  - draft from an order, with delivered quantity and optional actual weight
    per line, and observations;
  - issue: per-note valued choice, number `ALB-YYYY-NNNNNN`, full snapshot;
  - void with a reason, then a new draft;
  - PDF.
- **Company settings** (new `company` module, at `/admin/ajustes`):
  - identity, optional legal fields and logo;
  - price display mode;
  - default valued / non-valued.
- **Nominal weight** on product formats (catalog), snapshotted on new order
  items.
- **Price display mode** applied to the catalog, cart and order pages
  (presentation only).
- RLS for every new table, with integration tests; unit tests; E2E journey.

**Out:**
- Recargo de equivalencia, weight tolerance, customer-specific presentation
  and valued defaults (ADR-0019).
- Line amounts and totals on valued notes (see decision 7).
- Customers viewing delivery notes (pending question 4).
- Emails (M5), route optimization and maps (excluded from the MVP).

### Decisions for this milestone (ADR-0020)
1. **Modules.**
   - `orders` gains the admin order queries, the status UI and the
     consolidation query (it owns the order data).
   - New `delivery` module: routes, route assignments, delivery notes and
     their lines, and the PDF renderer port.
   - New `company` module: `company_settings` and the logo.
   - Cross-module needs go through ports wired in the container:
     - delivery ← orders: order data for drafts and the route sheet;
     - orders ← delivery: the customers of a route, for the route filter;
     - delivery ← company: data for the snapshot.
2. **Routes are a customer attribute.** `delivery_route_customers` holds at
   most one route per customer.
   - The route sheet and the route filter use the customer's **current**
     route. Orders get no `delivery_route_id`; this changes the earlier plan
     in DATABASE.md.
   - Issued delivery notes snapshot the route name.
3. **Consolidation:**
   - one aggregate query grouped by `product_format_id` (ADR-0008), with
     quantities summed as integer thousandths;
   - CANCELLED, IN_DELIVERY and DELIVERED are always excluded (ADR-0010);
   - CSV export uses the same use case and parameters.
4. **Delivery-note lifecycle:**
   - DRAFT → ISSUED → VOIDED; a DRAFT can be discarded.
   - At most one non-voided note per order (partial unique index).
   - Notes can be created and issued when the order is PREPARING,
     READY_FOR_DELIVERY, IN_DELIVERY or DELIVERED.
   - Notes never change the order status; the admin changes it.
5. **Draft lines are copied from the order items**: names, unit, decimals,
   nominal weight, requested quantity, unit price and VAT rate as at
   checkout.
   - The delivered quantity starts equal to the requested one. It must be
     ≥ 0 and use the format's decimals; it is not checked against the
     minimum or step, because it is a measured fact.
   - The actual weight is optional, in kg with up to 3 decimals and above
     0, and only on lines with a nominal weight.
   - The order is never modified.
6. **Issuing:**
   - requires complete company data (`COMPANY_DATA_INCOMPLETE`);
   - the valued choice starts from the company default;
   - the number comes from `app.next_document_number('ALB', year)`, using
     the year in the business time zone;
   - the snapshot holds company, customer, address, order number and dates,
     route name and lines;
   - the database trigger freezes issued notes except for ISSUED → VOIDED
     with a reason, and lines can change only while their note is a DRAFT.
7. **Valued notes show unit price and VAT rate per line, without line
   amounts or totals** (product owner, 2026-12-06). This applies no billing
   rule while the pricing basis of ADR-0019 §3 is pending. Non-valued notes
   show quantities only.
8. **PDF:**
   - `@react-pdf/renderer` (ADR-0012's preferred library, confirmed),
     behind the `DeliveryNoteRenderer` port;
   - rendered on demand from the immutable snapshot, so nothing is stored
     (`pdf_storage_key` is dropped);
   - says "Albarán — no válido como factura"; voided notes show "ANULADO";
   - admin only.
9. **Company settings:**
   - a single row seeded empty, with display `NET_PLUS_VAT` and default
     non-valued; the admin changes both;
   - readable by admins and active customers (the display mode is needed for
     the catalog), writable by admins;
   - the logo goes in the existing private bucket under `company/`, with a
     new key per upload and old logos never deleted; it is served to admins
     only.
10. **Nominal weight:**
    - optional, in kg (thousandths, above 0 and up to 1,000 kg);
    - allowed only for UNIT, PACKAGE and BOX (`NOMINAL_WEIGHT_NOT_ALLOWED`
      otherwise);
    - shown in the catalog ("≈ 0,5 kg");
    - copied to `order_items.nominal_weight_milli` for new orders.
11. **Price display** (`VAT_INCLUSIVE`): unit prices are shown with VAT and
    the net price is secondary. Totals always show base, VAT per rate and
    total. Stored values and calculations are unchanged.

### Tasks and acceptance criteria
| # | Task | Acceptance criteria | Status |
|---|---|---|---|
| 1 | Domain: status options, delivery note, consolidation, company completeness, nominal weight | Unit tests first; every rule and error code covered | ✅ |
| 2 | Application: admin orders, consolidation, routes, delivery notes, company settings, format nominal weight | Authorization per use case; zod at the boundary; fakes | ✅ |
| 3 | Persistence: migrations, RLS, triggers, seed row | Generated schema + RLS migration; no drift | ✅ |
| 4 | Repositories + integration tests (incl. RLS, immutability, concurrency of numbers) | Mutation-checked RLS tests | ✅ |
| 5 | PDF renderer adapter | Valid PDF from a snapshot; valued / non-valued / voided | ✅ |
| 6 | Admin UI: orders, preparation (+ CSV), routes, route sheet, delivery notes, company settings | Spanish, mobile-first, accessible | ✅ |
| 7 | Catalog: nominal weight field; price display mode in catalog, cart, orders | Default display unchanged | ✅ |
| 8 | E2E journey | Mobile + desktop | ✅ |
| 9 | Docs: ADR-0020, DECISIONS, DATABASE, SECURITY, ARCHITECTURE, FEATURES, TESTING, README, ROADMAP, CLAUDE.md | Updated | ✅ |

### Results
- **Unit:** 41 files, 400 tests passing (`pnpm check`: typecheck, lint with
  0 warnings, unit tests, build).
- **Integration:** 92 tests passing against local Supabase, including
  `delivery/rls-delivery.int.test.ts` (8; mutation-checked: dropping the
  triggers and loosening the policies made 5 fail),
  `delivery/delivery-repositories.int.test.ts` (4) and
  `orders/order-admin-queries.int.test.ts` (4).
- **E2E:** 46 tests passing (mobile + desktop), two consecutive runs. The new
  `admin-operations.spec.ts` journey found a real bug (a `Money` object
  passed to a client component on the draft page), fixed by passing plain
  line data (`toDraftLine`).
- **Decisions:** ADR-0020.
- **Dependency added:** `@react-pdf/renderer` (ADR-0012's preferred
  library).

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
- [x] Tests written first; unit, integration, E2E green locally
- [ ] Green in CI (pull request)
- [x] `pnpm check` green; **all affected `.md` documents updated**
- [ ] Report delivered; product owner approval before Milestone 5
