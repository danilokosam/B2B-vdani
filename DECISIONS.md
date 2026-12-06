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
| [0012](docs/architecture/ADR/ADR-0012-document-generation.md) | Delivery-note PDF behind a renderer port | Accepted (library TBC in M4) | 2026-12-06 |
| [0013](docs/architecture/ADR/ADR-0013-configurable-business-rules.md) | Business schedules and settings as data | Accepted | 2026-12-06 |
| [0014](docs/architecture/ADR/ADR-0014-testing-strategy.md) | Test pyramid: Vitest projects, local Supabase, Playwright | Accepted | 2026-12-06 |
| [0015](docs/architecture/ADR/ADR-0015-registration-provisioning-and-sessions.md) | Registration, account provisioning, server-only sessions, cross-module FKs | Accepted | 2026-12-06 |
| [0016](docs/architecture/ADR/ADR-0016-catalog-pricing-and-images.md) | Catalog/pricing ownership, price display, private product images, archive | Accepted | 2026-12-06 |
| [0017](docs/architecture/ADR/ADR-0017-cart-ordering-and-delivery-rules.md) | Cart, atomic order placement, numbering, delivery rules as data | Accepted | 2026-12-06 |
