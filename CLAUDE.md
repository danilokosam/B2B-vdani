# CLAUDE.md — Project instructions and context

> Read this file at the start of every session, before changing anything.
> Then read MILESTONE.md and the documents relevant to the task.
> Next.js-specific agent notes: see AGENTS.md (version-matched docs in node_modules).

## 1. Product
**B2B Ordering and Distribution Management Platform for food manufacturers and
wholesale distributors.** Not just an online store: it connects wholesale order
reception, order administration, daily preparation consolidation, delivery
documentation (albaranes) and customer management.

- **First customer:** Colombian artisan sausage manufacturer/distributor in Spain.
- **Their customers:** restaurants, bakeries, grocery stores, food retailers,
  distributors.
- **Business model:** monthly SaaS subscription. MVP is single-company; keep
  multi-company possible but **do not build multi-tenancy** unless asked.

## 2. MVP scope (see ROADMAP.md, FEATURES.md)
Auth & customer approval · catalog with formats · customer price lists ·
cart & orders (repeat order) · admin order dashboard · daily preparation
consolidation · delivery notes PDF (valued / non-valued) · basic routes ·
email notifications (Resend).

**Explicit exclusions:** invoicing (an albarán is NOT an invoice), payments,
route optimization / maps, volume discounts or negotiated prices, full i18n,
multi-tenancy, automatic catch-weight price adjustment (pending business rules).

## 3. Stack
Next.js 16 (App Router, cacheComponents) · React 19 · TypeScript (strict) ·
Tailwind CSS 4 · shadcn/ui (base-nova) · Supabase (Postgres, Auth, Storage) ·
Drizzle ORM (postgres.js) · Zod 4 · Resend · Vitest · Playwright · pnpm 11 ·
Node ≥ 24.15. Deploy: Vercel + Supabase.

## 4. Architecture rules (ARCHITECTURE.md, ADR-0001/0005)
- Modular monolith; hexagonal layers per module:
  `src/modules/<m>/{domain,application,infrastructure,presentation}` + `index.ts`.
- Dependencies point inward. Domain and `shared/kernel` import **no packages**.
- `src/app` is routing only; business logic never in components, Server
  Actions, route handlers or queries.
- Wiring only in `src/server/container.ts` (manual DI).
- Cross-module access only through a module's `index.ts` (sole exception: a
  module's Drizzle tables may import another module's tables for foreign keys, ADR-0015).
- Boundaries are enforced by ESLint (`eslint.config.mjs`); do not weaken them —
  change them only with an ADR.
- Interfaces only at meaningful boundaries (repos, auth, storage, email, PDF).

## 5. Business rules that must not be broken
- Money: `Money` (bigint cents), VAT in basis points per product, prices stored
  net of VAT, rounding per ADR-0007. **No floats for money or quantities.**
- Quantities: `Quantity` (integer thousandths); each product format defines
  unit, decimals, minimum and increment (ADR-0008). Consolidate by product
  format only; never aggregate incompatible units.
- Prices/totals computed server-side; never trust client prices, totals, roles.
- Orders snapshot prices, VAT, names and addresses; history never changes
  (ADR-0009). Delivered quantity is recorded on the delivery note, never by
  overwriting the order.
- Order lifecycle and who may cancel: ADR-0010. Status changes always write
  `order_status_history`.
- Delivery schedules, cutoffs, minimum amounts, holidays are configuration
  data, never hard-coded (ADR-0013).
- Notifications are sent after commit and never invalidate a committed order.

## 6. Conventions
- Code, identifiers, comments, technical docs: **English**. UI text: **Spanish**.
- Every page has a help entry in `src/app/_components/page-help.ts`, shown by
  `PageHeader`; keep it short and plain (ADR-0021). Use the semantic colour
  tokens (`primary`, `success`, `warning`, `info`), not raw colours.
- Comments explain *why*, not *what*.
- Strict TypeScript; no `any`; `import type` for types.
- Expected failures → `Result<T, AppError>` with stable `code`; unexpected →
  throw (`InfrastructureError`). No stack traces or PII to clients or logs.
- Tests colocated as `*.test.ts`; integration as `tests/integration/**/*.int.test.ts`.
- Conventional commits in English (see §8b for the Git workflow).

## 7. Security rules (SECURITY.md)
- All configuration is server-only (no `NEXT_PUBLIC_*`); auth runs in Server
  Actions; public sign-up is disabled (ADR-0015).
- Authorize in every use case; RLS as second barrier via `withUserContext`.
- `withPrivilegedTransaction` only for system operations; justify each use.
- Supabase Data API does not expose `public`; grant minimum privileges per table.
- Secrets only server-side; `NEXT_PUBLIC_*` never contains secrets.
- Validate all input with zod at the boundary.

## 8. Mandatory workflow for every change
1. Read CLAUDE.md and MILESTONE.md; review relevant docs/ADRs.
2. Define acceptance criteria and edge cases.
3. Write tests first; run them and confirm they fail for the expected reason.
4. Implement the minimum; run tests; refactor while green.
5. Run `pnpm check` (+ `pnpm test:integration`, `pnpm test:e2e` when relevant).
6. Update docs (FEATURES.md, MILESTONE.md, DATABASE.md, ADRs, this file).
7. Report: summary, architecture, tests with real results, docs, remaining
   work, suggested conventional commit.

## 8b. Git workflow (product-owner rule)
- Repository: `https://github.com/danilokosam/B2B-vdani` (default branch `main`).
- **Never commit directly to `main`.** Work on a branch (`feat/…`, `fix/…`,
  `chore/…`, `docs/…`, `ci/…`), push it and open a pull request to `main`.
- **Small, reviewable commits:** when a change touches many files or many lines,
  split it into several commits by concern (e.g. tooling, domain + tests,
  infrastructure, docs, CI). Each commit message is a conventional commit.
- **CI must be green before merging:** wait for every GitHub Actions check
  (`.github/workflows/ci.yml`: quality, integration, e2e) to pass. If a check
  fails, fix it on the branch; never bypass, skip or weaken checks.
- **Always review the checks; all must be green (product-owner rule, 2026-12-07):**
  - **Before merging:** list every check of the PR (`gh pr checks <n>`):
    quality, integration, e2e, Vercel. Merge only when **all** of them have
    passed, none pending.
  - **After merging:** check the merge commit on `main` too
    (`gh api repos/<owner>/<repo>/commits/<sha>/check-runs`). The CI runs
    again there and can fail even if the PR passed.
  - **If any check fails:** read its logs (`gh run view <id> --log-failed`),
    find the real cause and fix it. Never re-run a check just to turn it
    green without understanding why it failed.
  - Report the state of every check to the owner.
- Merge with a merge commit (keeps the individual commits), then delete the branch.
- Commit, push and merge only when the owner has asked for it in the session
  (the owner asked for this flow on 2026-12-06 for delivering milestone work).

**Milestones:** never start the next milestone without explicit approval from
the product owner. Do not silently expand scope or add dependencies.

## 9. Documentation map
README.md (setup) · MILESTONE.md (current work) · ROADMAP.md · FEATURES.md ·
ARCHITECTURE.md · DATABASE.md · SECURITY.md · TESTING.md · OPERATIONS.md
(hosted environments) · PENDINGS.md (open MVP items; keep current) ·
DECISIONS.md (ADR index, `docs/architecture/ADR/`). Supersede ADRs; never
rewrite them. Hosted secrets: `.env.hosted-*` only, never `.env.production*`.

## 10. Environment notes
- Local Supabase uses ports **553xx** (another project uses the default 543xx).
- Docker Desktop must be running for `pnpm db:start`, integration and E2E tests.
- The repository should live **outside OneDrive** (sync conflicts with
  `node_modules`/`.next`).
- Hosted environments (M5): staging and production with separate Supabase
  projects and env variables; never use production data for testing (ADR-0018).

## 11. Current status
- **Current work:** Milestone 5 (approved to start 2026-12-07).
  Milestones 0–4 approved 2026-12-06 (M4 decisions in ADR-0020); visual
  design and in-app guidance approved 2026-12-07 (ADR-0021). M5 merged to
  `main` 2026-12-07 (approval pending). Now: UI/UX improvements requested
  by the owner (side menu, cards, admin home; ADR-0025; light/dark
  palettes and theme button, ADR-0026; image caching and demo photos,
  ADR-0027; functions in Frankfurt and fewer database round trips,
  ADR-0028; guided tours, ADR-0029 and ADR-0030; order statistics,
  ADR-0031; landing page with CSS animations, ADR-0032; page manuals
  for the order screens, in the app and as PDF, ADR-0034).
- CI starts local Supabase with Storage (product images, ADR-0016).
- Business decisions of 2026-12-06 recorded in ADR-0018, ADR-0019
  (configuration model, approved before M4) and DECISIONS.md;
  questions pending manufacturer confirmation: MILESTONE.md. Do not
  implement unconfirmed rules.
