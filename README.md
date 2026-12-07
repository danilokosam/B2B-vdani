# B2B-vdani — Wholesale Ordering & Distribution Platform

B2B ordering portal with lightweight operational ERP features for food
manufacturers and wholesale distributors. Customers (restaurants, bakeries,
shops, distributors) place orders with their own prices; the business
consolidates daily preparation, generates delivery notes (albaranes) and
organizes deliveries.

> Status: **Milestone 4 (administration and operations)** approved: on top of registration, catalog, prices and ordering
> (M1–M3), the admin manages orders and their status, the daily preparation
> sheet (with CSV), routes and the route sheet, delivery notes (draft,
> issue, PDF, void) and the company data. Next: Milestone 5 (notifications
> and production readiness) — see [ROADMAP.md](ROADMAP.md) and
> [FEATURES.md](FEATURES.md).

## Main features (MVP)
- Customer registration with admin approval; ADMIN and CUSTOMER roles.
- Private catalog with product formats (units, packages, boxes, kg…).
- Customer-specific price lists; VAT per product; server-side pricing.
- Cart, delivery-date selection, order history, repeat last order.
- Admin order dashboard with filters and status history.
- Daily preparation consolidation per product format.
- Delivery notes PDF (valued or non-valued), basic delivery routes.
- Transactional emails.

## Tech stack
Next.js 16 · React 19 · TypeScript · Tailwind CSS 4 · shadcn/ui · Supabase
(Postgres, Auth, Storage) · Drizzle ORM · Zod · Resend · Vitest · Playwright ·
pnpm. Deployed on Vercel + Supabase.

## Repository structure
```
src/app/            Next.js routes (thin)
src/modules/        Business modules (domain / application / infrastructure / presentation)
src/server/         Composition root (dependency wiring)
src/shared/         kernel (Money, Quantity, VAT, Result) · config · infrastructure · ui
tests/              architecture · integration · e2e
supabase/           Local Supabase config and SQL migrations
docs/architecture/ADR/   Architecture Decision Records
```
Details: [ARCHITECTURE.md](ARCHITECTURE.md).

## Prerequisites
- **Node.js ≥ 24.15** (`.nvmrc`: 24; also verified on Node 26).
- **pnpm 11** (`corepack enable` picks the pinned version from `package.json`).
- **Docker Desktop** running (local Supabase for integration/E2E tests).
- Keep the repository **outside OneDrive/Dropbox** folders: syncing
  `node_modules` and `.next` causes locked files and slow builds.

## Setup
```bash
pnpm install
cp .env.example .env.local          # then adjust if needed
pnpm db:start                       # local Supabase on ports 553xx
pnpm db:status                      # copy PUBLISHABLE_KEY / SECRET_KEY into .env.local
ADMIN_PASSWORD='…' pnpm admin:create --email admin@example.com --name "Nombre Apellido"
pnpm exec playwright install chromium
pnpm dev                            # http://localhost:3000
```

## Commands
| Command | Purpose |
|---|---|
| `pnpm dev` | Development server |
| `pnpm build` / `pnpm start` | Production build / serve |
| `pnpm typecheck` | Route type generation + `tsc --noEmit` |
| `pnpm lint` | ESLint incl. architecture boundaries |
| `pnpm test` | Unit + architecture tests |
| `pnpm test:watch` / `pnpm test:coverage` | Watch mode / coverage |
| `pnpm test:integration` | Database tests (needs `pnpm db:start`) |
| `pnpm test:e2e` | Playwright on a production build (port 3100) |
| `pnpm check` | typecheck + lint + unit tests + build |
| `pnpm db:start` / `db:stop` / `db:status` | Local Supabase lifecycle |
| `pnpm db:reset` | Recreate local DB from migrations |
| `pnpm db:generate` | Generate SQL migration from Drizzle schemas |
| `pnpm db:studio` | Drizzle Studio |
| `pnpm admin:create` | Create an ACTIVE administrator (password from `ADMIN_PASSWORD`) |
| `pnpm demo:seed` | Fill the **local** database with an invented, coherent business (run after `pnpm db:reset`) |
| `pnpm manual:screenshots [url]` | Retake the screenshots of the page manuals from the local demo (default `http://localhost:3000`; local only, ADR-0034) |

More: [TESTING.md](TESTING.md).

### Demo data (local only)
```bash
pnpm db:reset && pnpm demo:seed
```
- **The business:** "La Montaña Paisa", an invented artisan Colombian sausage
  maker in Pinto (Madrid), with:
  - 11 products and their formats;
  - three price lists: general, hospitality and distributors;
  - three routes;
  - 13 customers in every status (active, pending, rejected, deactivated);
  - six weeks of delivered orders with issued delivery notes (one partial
    delivery, one voided and reissued note, one cancelled order);
  - this week's orders, some still pending.
- **Sign-ins:**
  - admin: `admin@demo.local` / `Admin-demo-2026`;
  - each customer: their e-mail on the Clientes page, password `Cliente-demo-2026`.
- **How it is built:**
  - it goes through the application's use cases, with a simulated clock for
    past days;
  - names and tax ids are fictitious, and e-mails use the reserved
    `.example` domain;
  - it refuses to run unless the database and Supabase are on localhost and
    have no customers yet.
- **Tests add their own records** to the same local database. Rerun both
  commands to get a clean demo again.

## Deployment overview
- **Vercel** hosts the Next.js app (Node runtime). Environment variables are set
  in Vercel (see `.env.example`); `DATABASE_URL` uses Supabase's transaction pooler.
- **Supabase** hosted project (EU region) for Postgres, Auth and Storage.
  Migrations are applied with `supabase db push`.
- **Two hosted environments** (Milestone 5, ADR-0018): staging (fictitious
  data, demo profile) and production, each with its own Supabase project and
  Vercel environment variables.
- Full guide: [OPERATIONS.md](OPERATIONS.md). Smoke checks: `pnpm smoke <url>`.

## Contributing
Work on a branch, open a pull request to `main` and merge only when the CI
workflow (`.github/workflows/ci.yml`: typecheck, lint, unit, build,
integration with local Supabase, Playwright E2E) is green. Keep commits small
and use conventional commit messages. Details in [CLAUDE.md](CLAUDE.md) §8b.

## Documentation
[CLAUDE.md](CLAUDE.md) (project rules) · [MILESTONE.md](MILESTONE.md) ·
[ROADMAP.md](ROADMAP.md) · [FEATURES.md](FEATURES.md) ·
[ARCHITECTURE.md](ARCHITECTURE.md) · [DATABASE.md](DATABASE.md) ·
[SECURITY.md](SECURITY.md) · [TESTING.md](TESTING.md) · [OPERATIONS.md](OPERATIONS.md) ·
[PENDINGS.md](PENDINGS.md) · [DECISIONS.md](DECISIONS.md)
