# Architecture Decision Records — Index

ADRs live in [`docs/architecture/ADR/`](docs/architecture/ADR/). Never rewrite an
accepted ADR: create a new one that supersedes it and update this index.

| ADR | Title | Status | Date |
|---|---|---|---|
| [0001](docs/architecture/ADR/ADR-0001-architecture-approach.md) | Modular monolith with hexagonal layering | Accepted | 2026-12-06 |
| [0002](docs/architecture/ADR/ADR-0002-database-and-orm.md) | Supabase PostgreSQL + Drizzle; Supabase CLI applies migrations | Accepted | 2026-12-06 |
| [0003](docs/architecture/ADR/ADR-0003-authentication-strategy.md) | Supabase Auth behind a port; roles in our database | Accepted | 2026-12-06 |
| [0004](docs/architecture/ADR/ADR-0004-authorization-and-rls.md) | Explicit authorization + transaction-scoped RLS; no Data API exposure | Accepted | 2026-12-06 |
| [0005](docs/architecture/ADR/ADR-0005-dependency-injection.md) | Manual DI through a composition root | Accepted | 2026-12-06 |
| [0006](docs/architecture/ADR/ADR-0006-error-handling.md) | Result values for expected failures | Accepted | 2026-12-06 |
| [0007](docs/architecture/ADR/ADR-0007-money-and-vat.md) | Integer-cent money, basis-point VAT, rounding rules | Accepted | 2026-12-06 |
| [0008](docs/architecture/ADR/ADR-0008-quantities-and-product-formats.md) | Integer-thousandth quantities and per-format rules | Accepted | 2026-12-06 |
| [0009](docs/architecture/ADR/ADR-0009-historical-snapshots.md) | Historical snapshots for orders and delivery notes | Accepted | 2026-12-06 |
| [0010](docs/architecture/ADR/ADR-0010-order-lifecycle.md) | Order lifecycle, cancellation, consolidation inclusion | Accepted | 2026-12-06 |
| [0011](docs/architecture/ADR/ADR-0011-notifications.md) | Notifications behind a port, after commit, logged | Accepted | 2026-12-06 |
| [0012](docs/architecture/ADR/ADR-0012-document-generation.md) | Delivery-note PDF behind a renderer port | Accepted (library confirmed, storage dropped: ADR-0020) | 2026-12-06 |
| [0013](docs/architecture/ADR/ADR-0013-configurable-business-rules.md) | Business schedules and settings as data | Accepted | 2026-12-06 |
| [0014](docs/architecture/ADR/ADR-0014-testing-strategy.md) | Test pyramid: Vitest projects, local Supabase, Playwright | Accepted | 2026-12-06 |
| [0015](docs/architecture/ADR/ADR-0015-registration-provisioning-and-sessions.md) | Registration, account provisioning, server-only sessions, cross-module FKs | Accepted | 2026-12-06 |
| [0016](docs/architecture/ADR/ADR-0016-catalog-pricing-and-images.md) | Catalog/pricing ownership, price display, private product images, archive | Accepted | 2026-12-06 |
| [0017](docs/architecture/ADR/ADR-0017-cart-ordering-and-delivery-rules.md) | Cart, atomic order placement, numbering, delivery rules as data | Accepted | 2026-12-06 |
| [0018](docs/architecture/ADR/ADR-0018-business-decisions-weight-surcharge-company-staging.md) | Variable weight, equivalence surcharge, company data, staging (refines 0007, 0009, 0012, 0013) | Accepted (parts pending confirmation) | 2026-12-06 |
| [0019](docs/architecture/ADR/ADR-0019-configuration-model-weights-documents-presentation.md) | Configuration model: nominal vs actual weight, pricing bases, company settings, valued notes, price presentation (refines 0007, 0008, 0009, 0012, 0016, 0018; partly supersedes 0013) | Accepted (pricing rule pending confirmation) | 2026-12-06 |
| [0020](docs/architecture/ADR/ADR-0020-administration-operations-delivery-notes.md) | Administration and operations: admin orders, consolidation, routes as a customer attribute, delivery-note lifecycle and immutability, valued notes without amounts, PDF on demand, company settings (refines 0010, 0012, 0019) | Accepted | 2026-12-06 |
| [0021](docs/architecture/ADR/ADR-0021-visual-identity-and-in-app-guidance.md) | Visual identity ("obrador" palette, Figtree) and in-app guidance (help registry per route, popover help, home screens) | Accepted | 2026-12-06 |
| [0022](docs/architecture/ADR/ADR-0022-notification-recipients-and-hosted-environments.md) | Who gets which e-mail; sending without a domain (redirect on staging, nothing sent in production until a domain is verified); staging and production Supabase projects | Accepted | 2026-12-07 |
| [0034](docs/architecture/ADR/ADR-0034-page-manuals.md) | Page manuals: one data source per manual, shown in a window («Manual» in PageHeader) and downloadable as a PDF (`/manuales/<id>`, react-pdf); customer and admin order manuals with screenshots; «name» test against the code | Proposed | 2026-12-07 |
| [0033](docs/architecture/ADR/ADR-0033-smoke-checks-on-staging-pushes.md) | Smoke checks run on each push to `staging`, after waiting for its Vercel deployment (new `Vercel` commit status); `deployment_status` never fired. Refines 0023 §3 | Accepted | 2026-12-07 |
| [0032](docs/architecture/ADR/ADR-0032-landing-page.md) | Landing page on `/`: hero «Del obrador a tu negocio», audience, three steps, real features only, behind the scenes; animated example order; CSS-only animations, scroll reveals where supported, all off under reduced motion | Accepted | 2026-12-07 |
| [0031](docs/architecture/ADR/ADR-0031-order-statistics.md) | Order statistics: one screen `/admin/estadisticas` plus three figures on the admin home; net ordered amount by requested delivery week, non-cancelled orders, quantities per format only; SQL aggregation behind a read-only port; HTML/CSS bars, no new dependency; upcoming orders shown apart; every figure explained on screen | Accepted | 2026-12-07 |
| [0030](docs/architecture/ADR/ADR-0030-guided-tours-on-every-screen.md) | Guided tours on every signed-in screen through helpFor/PageHeader; `section:<id>` targets; coverage and target tests | Accepted | 2026-12-07 |
| [0029](docs/architecture/ADR/ADR-0029-guided-page-tours.md) | Guided page tours with Driver.js (MIT), defined as data per route; «i» help on terms; pilot on Productos | Accepted | 2026-12-07 |
| [0028](docs/architecture/ADR/ADR-0028-function-region-and-rls-round-trips.md) | Vercel functions in fra1 next to Supabase; RLS claims and role set in one statement | Accepted | 2026-12-07 |
| [0027](docs/architecture/ADR/ADR-0027-product-image-caching-and-demo-photos.md) | Product images are immutable per id: private one-year immutable cache, ETag and 304 without reading storage; demo photos squooshed to WebP (Wikimedia Commons, credited) | Accepted | 2026-12-07 |
| [0026](docs/architecture/ADR/ADR-0026-colour-palettes-and-theme-switch.md) | Light «Índigo y piedra» and dark «Pizarra nocturna» palettes, contrast-tested; theme button (Sistema / Claro / Oscuro) saved in the browser, applied before first paint. Supersedes ADR-0021 palette | Accepted | 2026-12-07 |
| [0025](docs/architecture/ADR/ADR-0025-side-menu-and-clickable-cards.md) | Side menu like Supabase (icons 1024–1279 px, open from 1280 px, panel below 1024 px), slim header, whole-card links, admin home with step cards. Supersedes ADR-0021 "Responsive header" | Accepted | 2026-12-07 |
| [0024](docs/architecture/ADR/ADR-0024-loading-skeletons-and-view-transitions.md) | Skeletons keep the header and sketch each kind of page; React view transitions between pages (header still, content fades and rises); none under reduced motion | Accepted | 2026-12-07 |
| [0023](docs/architecture/ADR/ADR-0023-security-headers-health-and-smoke-checks.md) | Security headers (CSP without script restrictions), public health check `/salud`, GET-only smoke checks on staging, hosted secrets never in auto-loaded env files | Accepted | 2026-12-07 |

## Business decisions (product owner)

Decisions taken by the product owner, kept apart from what the manufacturer
still has to confirm. Unconfirmed rules are **not implemented**.

| Topic | Confirmed | Pending manufacturer confirmation | Milestone | Record |
|---|---|---|---|---|
| Delivery rules | Invented defaults, editable by the business at `/admin/ajustes` | Real weekdays, cutoff, lead days, minimum | M3 (done) | ADR-0017 |
| Variable weight | Requested, delivered quantity and actual weight stored independently; nominal weight on the format, actual weight on the delivery-note line, never overwriting each other; per-format configuration (by weight / nominal package / fixed units) | Pricing basis: ordered quantity, delivered quantity or actual weight, and whether it varies by product; which products are which; tolerance; customer visibility | M4 (recording); amount after confirmation | ADR-0018 §1, ADR-0019 §2–3 |
| Recargo de equivalencia | Not applied to anyone; tax model stays extensible; nothing hard-coded | Whether any customer needs it, where it appears, rates | Later (if confirmed) | ADR-0018 §2 |
| Supplier data on delivery notes | Configurable `company_settings` (legal and commercial name, CIF/NIF, fiscal address, phone, email, logo, optional Registro Mercantil, RGSEAA and legal text), admin-editable, snapshotted on notes | Which optional legal data the manufacturer fills in | M4 (done) | ADR-0018 §3, ADR-0019 §5, ADR-0020 §9 |
| Valued / non-valued delivery notes | Company default + per-note choice at issue; issued notes immutable; corrections by void (reason) and reissue; prices always stored | The default (valued or not) | M4 (done) | ADR-0019 §6, ADR-0020 §6 |
| Historical financial data | Orders keep checkout prices, VAT and amounts; delivery notes keep their own snapshot; later configuration changes never rewrite them | — | M3 (orders), M4 (notes) | ADR-0009, ADR-0019 §7 |
| Staging environment | Yes: separate Supabase projects and env variables; never production data for testing | — | M5 | ADR-0018 §4 |
| Wholesale prices with/without VAT | Company setting `price_display_mode`, default net + VAT shown separately (current behaviour); presentation only; no per-customer setting in the MVP | Which default the manufacturer wants | M4 (done) | ADR-0016 §3, ADR-0019 §4 |
| Out of M4 (until a real need is confirmed) | Recargo de equivalencia, weight tolerance, customer-specific presentation and valued defaults, per-format valuation basis | — | — | ADR-0019 |
| Demo profile | Fictitious data for the client to try the app | — | M5 (on staging) | ROADMAP |
