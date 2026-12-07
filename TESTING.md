# Testing

Decision: ADR-0014. **Test-first is mandatory** (workflow in CLAUDE.md).

## 1. Strategy

| Level | Tool | Location | Needs |
|---|---|---|---|
| Unit (domain, kernel, use cases with fakes) | Vitest `unit` project | `src/**/*.test.ts` (colocated) | Nothing |
| Architecture (boundary rules) | Vitest `unit` project + ESLint API | `tests/architecture/` | Nothing |
| Integration (repositories, transactions, RLS) | Vitest `integration` project | `tests/integration/**/*.int.test.ts` | Docker + local Supabase |
| End-to-end (user journeys) | Playwright (mobile + desktop Chrome) | `tests/e2e/` | Production build; Supabase from M1 |

Component tests (React Testing Library) will be added only when a component
contains logic worth testing in isolation.

## 2. Commands

```bash
pnpm test                # unit + architecture tests
pnpm test:watch          # same, watch mode
pnpm test:coverage       # unit tests with V8 coverage (coverage/)
pnpm db:start            # start local Supabase (Docker Desktop must be running)
pnpm test:integration    # integration tests against local Supabase
pnpm exec playwright install chromium   # once per machine
pnpm test:e2e            # builds, starts on :3100, runs Playwright
pnpm typecheck           # next typegen + tsc
pnpm lint                # ESLint incl. architecture boundaries (0 warnings)
pnpm check               # typecheck + lint + unit tests + build
pnpm smoke <url>         # GET-only checks of a deployed environment
```

Smoke checks (`scripts/lib/smoke-checks.ts`, unit tested) also run in
`.github/workflows/smoke.yml` after every successful Vercel Preview
(staging) deployment. They only read: home, sign-in, registration,
`/salud`, an admin page redirecting to sign-in, and security headers.

## 3. Test environment
- Local Supabase ports are **553xx** (`supabase/config.jsonc`) to avoid clashes
  with other local Supabase projects on the default 543xx ports.
- Auth adapter tests and E2E read `SUPABASE_URL` and keys from `.env.local`
  (CI writes it from `supabase status -o env`); non-local hosts are refused.
- Integration tests use `TEST_DATABASE_URL` or the local default
  `postgresql://postgres:postgres@127.0.0.1:55322/postgres`. **Any non-local host
  is refused** by `tests/integration/support/test-database.ts`.
- If the database is unreachable, the global setup fails immediately with
  instructions instead of timing out.
- Integration test files run sequentially; each test creates and cleans its own
  data (unique UUIDs, throwaway schemas).
- Never run tests against production data. Destructive suites run only
  against local Supabase (developer machine, CI). Staging (M5) gets only
  non-destructive smoke checks; nothing runs against production
  (ADR-0018 §4).

## 4. Test data and fixtures
- Milestone 0: probes create their own schema (`rls_probe`) and drop it.
- Integration: `tests/integration/support/fixtures.ts` (`TestData`: auth users,
  admins, customers with random valid NIFs, active customers, price lists,
  products, formats, prices, images and orders; `cleanup()` after each file,
  in foreign-key order; routes and delivery notes too). Tests that change
  the single `delivery_settings` or `company_settings` row restore it. Storage tests upload to the local bucket and remove
  their objects.
- Unit: in-memory fakes in each module's `application/testing/fakes.ts`.
- E2E: `tests/e2e/support/global-setup.ts` creates a fresh admin per run with
  the real `admin:create` script; journeys register their own customers
  and products (unique emails, tax ids and SKUs per run and project), so runs
  never depend on existing data. Journeys: `customer-onboarding.spec.ts`
  (M1), `catalog-pricing.spec.ts` (M2), `ordering.spec.ts` (M3), `admin-operations.spec.ts` (M4),
  `guidance.spec.ts` (home screen and help), `tour.spec.ts` (guided tours), `manual.spec.ts` (page manuals and their PDF). Every
  journey starts with all guided tours seen (`support/tours.ts`), since a
  tour starting on a first visit would cover the page; the tour tests
  unmark only the tours they check. Journeys
  never change the shared delivery settings or price display; company data
  is filled in only when empty; blackout dates use far-future,
  per-project dates and are removed again.
- E2E needs a freshly reset local database (`pnpm db:reset`): the demo
  seed changes the delivery rules (minimum order), so run it afterwards.
  E2E runs without an e-mail provider, so e-mails are logged as not sent.
- E2E and integration tests run **only against the local Supabase**. The
  Playwright config refuses to start when `DATABASE_URL` or `SUPABASE_URL`
  (as `pnpm start` would load them) is not loopback; never keep hosted
  values in `.env.production*` or `.env.local` (ADR-0022).

## 5. Coverage expectations
- Domain and kernel: aim for ~100% of branches (pure logic, cheap to test).
- Use cases: every success path and every error code.
- Every RLS-protected table: cross-customer isolation test.
- Each milestone's E2E journeys from the specification.
Coverage numbers are a signal, not a goal; do not write tests just for coverage.

## 6. Continuous integration
`.github/workflows/ci.yml` runs on every pull request to `main` and on pushes
to `main`: **quality** (typecheck, lint, unit tests with coverage, build),
**integration** (starts local Supabase in Docker on the runner) and **e2e**
(local Supabase + production build + Playwright on Chromium, mobile and
desktop; report uploaded on failure). Both Supabase jobs write `.env.local`
from `supabase status -o env` and start Postgres, Auth, Storage and the
gateway (other services excluded). A pull request is merged
only when all three jobs pass.

## 7. Rules
- Write the test, see it fail for the expected reason, then implement.
- Never skip, disable or weaken a test to make the pipeline pass.
- If a test cannot run (e.g. Docker unavailable), report it explicitly.
