# Roadmap

Each milestone is reviewed and explicitly approved by the product owner before
the next one starts. Scope changes are recorded here.

| # | Milestone | Status |
|---|---|---|
| 0 | Project foundation and architecture | Approved (2026-12-06) |
| 1 | Authentication and customer management | Approved (2026-12-06) |
| 2 | Product catalog and pricing | Approved (2026-12-06) |
| 3 | Shopping cart and orders | Completed — awaiting review |
| 4 | Administration and operations | Not started |
| 5 | Notifications and production readiness | Not started |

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
routes, CSV export where justified.

## M5 — Notifications and production readiness
Resend adapter and templates, notification log/retry, responsive polish, PWA
evaluation, security and performance review, full E2E journeys, Vercel +
Supabase production deployment, operations documentation. **Demo profile**
(requested by the product owner, 2026-12-06): a test environment/profile with
fictitious data (products, prices, customers, orders) so the client can sign
in and try the application before going live.

## Later (not in MVP)
Invoicing integration, volume discounts and negotiated prices, catch-weight
price adjustment, multi-company SaaS, route optimization, mobile delivery
signature, full i18n.
