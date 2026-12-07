# Roadmap

Each milestone is reviewed and explicitly approved by the product owner before
the next one starts. Scope changes are recorded here.

| # | Milestone | Status |
|---|---|---|
| 0 | Project foundation and architecture | Approved (2026-12-06) |
| 1 | Authentication and customer management | Approved (2026-12-06) |
| 2 | Product catalog and pricing | Approved (2026-12-06) |
| 3 | Shopping cart and orders | Approved (2026-12-06) |
| 4 | Administration and operations | Approved (2026-12-06) |
| 5 | Notifications and production readiness | In progress (started 2026-12-07) |

## M0 — Foundation
Next.js/TS/Tailwind/shadcn setup, Drizzle + local Supabase, env validation,
Vitest/Playwright, architecture boundaries, shared kernel (Money, Quantity,
VAT), RLS context helpers, documentation and ADRs.

## M1 — Authentication and customer management
Supabase Auth adapter behind the identity port; ADMIN/CUSTOMER roles;
B2B registration form; approval/rejection; activate/deactivate; profile;
admin customer list and editing; price-list assignment field (lists created in
M2); RLS policies + cross-customer tests; E2E: registration, approval, login.

## M2 — Catalog and pricing
Products, formats with quantity rules, VAT per product, availability,
archive, images (Supabase Storage via port), price lists and items, customer
catalog with own prices. Decisions in ADR-0016. Out of scope (not in the
specification): categories, CSV import, image resizing.

## M3 — Cart and orders
Cart, server-side pricing, configurable delivery-date policy (weekdays,
cutoff, blackout dates, minimum order), transactional order creation with
snapshots and totals, order history, repeat last order, status transitions
with history, customer cancellation while PENDING. Decisions in ADR-0017.
Delivery rules are editable at `/admin/ajustes` with invented starting
values (product owner, 2026-12-06).

## M4 — Administration and operations
Admin dashboard with filters, order detail, status management, daily
preparation consolidation (with drill-down and PENDING toggle), delivery notes
(draft → delivered quantities → issued PDF, valued/non-valued, voiding), basic
routes, CSV export where justified. Configuration added by ADR-0018 and
ADR-0019:
- **Company data** (`company_settings`, at `/admin/ajustes`):
  - legal and commercial name, CIF/NIF, fiscal address, phone, email, logo;
  - optional Registro Mercantil, RGSEAA and legal text;
  - price display mode (default net + VAT separately);
  - default valued / non-valued.
  It is snapshotted on each delivery note; notes cannot be issued until the
  required data is complete.
- **Nominal weight** on product formats (optional), snapshotted on new
  orders.
- **Delivery-note lines** record the requested quantity, the delivered
  quantity and the actual weight independently, plus the unit price. The
  order and the nominal weight are never overwritten.
- **Valued or non-valued** is chosen per note at issue. Issued notes are
  immutable; corrections are void (with a reason) and reissue.
- **Valued line amount** (ordered quantity, delivered quantity or actual
  weight) is pending manufacturer confirmation. The product owner is asked
  before that task if it is still open.
- **Not in M4:**
  - recargo de equivalencia;
  - weight tolerance;
  - customer-specific presentation and valued defaults.
- **Delivered** (ADR-0020): routes are a customer attribute (no route on
  orders); PDFs are rendered on demand (none stored); valued notes show unit
  price and VAT rate without amounts or totals (product owner, 2026-12-06).

## M5 — Notifications and production readiness
Resend adapter and templates, notification log/retry, responsive polish, PWA
evaluation, security and performance review, full E2E journeys, Vercel +
Supabase production deployment, operations documentation. **Staging
environment** (ADR-0018): separate Supabase project and environment
variables, migrations applied to staging first, fictitious data only, smoke
checks; production data never used for testing. **Demo profile**
(requested by the product owner, 2026-12-06): a test environment/profile with
fictitious data (products, prices, customers, orders) so the client can sign
in and try the application before going live. It lives on staging.

## Later (not in MVP)
Invoicing integration, volume discounts and negotiated prices, catch-weight
price adjustment (unless confirmed for M4, ADR-0018), recargo de
equivalencia (only if confirmed), multi-company SaaS, route optimization, mobile delivery
signature, full i18n.
