# MILESTONE.md — Current milestone

## Milestone 0 — Project foundation and architecture

**Status:** ✅ Completed — **awaiting product-owner review and approval.**
Milestone 1 must not start until explicitly approved.

### Objectives
Analyze requirements, define MVP scope and conventions, select and document the
architecture, module boundaries, database model, security and testing
strategies, and set up a verified technical foundation.

### Scope
In: project scaffolding, tooling, configuration, shared kernel, database
access foundation (client + RLS context), documentation, ADRs.
Out: any business module (auth, customers, catalog, orders…), database tables.

### Tasks and acceptance criteria

| # | Task | Acceptance criteria | Status |
|---|---|---|---|
| 1 | Next.js + TypeScript strict | Next 16.5, React 19.3; `strict`, `noUncheckedIndexedAccess`; `pnpm typecheck` passes | ✅ |
| 2 | Tailwind CSS + shadcn/ui | Tailwind 4, shadcn base-nova; components under `src/shared/ui` | ✅ |
| 3 | pnpm pinned, Node documented | `packageManager: pnpm@11.1.1`; `engines.node >=24.15`; `.nvmrc` | ✅ |
| 4 | Folder structure + boundaries | Structure in ARCHITECTURE.md; ESLint boundaries default-deny; architecture tests pass | ✅ |
| 5 | Drizzle configuration | `drizzle.config.ts` → `supabase/migrations`, Supabase roles, module schema glob | ✅ (no tables yet, by design) |
| 6 | Local Supabase | `supabase/config.jsonc`, ports 553xx, Data API not exposing `public` | ✅ |
| 7 | Zod + env validation | Server/client schemas; secrets never echoed; client only `NEXT_PUBLIC_*` | ✅ |
| 8 | Shared kernel | Result, AppError, Money (bigint), Quantity (milli), QuantityRule, VAT, Clock | ✅ |
| 9 | RLS execution context | `withUserContext` transaction-scoped; no leak across pool/rollback/concurrency | ✅ |
| 10 | Composition root | `src/server/container.ts` (server-only, lazy) | ✅ |
| 11 | Vitest | `unit` + `integration` projects; coverage | ✅ |
| 12 | Playwright | Mobile + desktop projects; smoke tests on production build | ✅ |
| 13 | Documentation | CLAUDE, README, MILESTONE, ROADMAP, ARCHITECTURE, DATABASE, SECURITY, TESTING, FEATURES, DECISIONS | ✅ |
| 14 | ADRs | ADR-0001 … ADR-0014 | ✅ |
| 15 | Git | Repository on GitHub; work delivered through a PR (owner request, 2026-12-06) | ✅ |
| 16 | CI | GitHub Actions: quality, integration (local Supabase), e2e; required green before merge | ✅ |

### Testing requirements and results (executed 2026-12-06)

| Suite | Command | Result |
|---|---|---|
| Type check | `pnpm typecheck` | ✅ 0 errors |
| Lint (incl. boundaries) | `pnpm lint` | ✅ 0 errors, 0 warnings |
| Unit + architecture | `pnpm test` | ✅ 8 files, **108 tests passed** |
| Coverage | `pnpm test:coverage` | kernel 94.6% statements / 97.9% branches; config 89.3% / 87.5% |
| Integration (local Supabase, Docker) | `pnpm test:integration` | ✅ 1 file, **8 tests passed** |
| E2E (Playwright, mobile + desktop) | `pnpm test:e2e` | ✅ **4 passed** |
| Production build | `pnpm build` | ✅ |

TDD evidence: unit tests were written first and failed with "Cannot find
module" before implementation. The RLS integration tests were additionally
validated by mutation: switching to session-level `set_config`/`SET ROLE`
makes 3 leak-related tests fail; the correct implementation passes.

### Technical decisions taken in this milestone
See DECISIONS.md (ADR-0001 to ADR-0014). Notable implementation choices:
- Supabase CLI now generates `config.jsonc` (not `config.toml`).
- Local Supabase ports moved to **553xx** because another local Supabase project
  (`Piso-Paisa`) occupies the default 543xx ports.
- Next 16 generates `LayoutProps` types: `typecheck` runs `next typegen` first.
- shadcn 4 uses the `cn` package (published by shadcn) instead of clsx +
  tailwind-merge; verified before accepting.
- pnpm 11 build-script allowlist in `pnpm-workspace.yaml` (esbuild, supabase).
- `registration_requests` table from the initial proposal was dropped: a
  registration is a customer with status `PENDING_APPROVAL` (simpler, same data).

### Dependencies added
Runtime: `drizzle-orm`, `postgres`, `zod`, `server-only` (+ scaffold: next,
react, shadcn, `@base-ui/react`, `class-variance-authority`, `cn`,
`lucide-react`, `tw-animate-css`).
Dev: `drizzle-kit`, `supabase`, `vitest`, `@vitest/coverage-v8`,
`@playwright/test`, `eslint-plugin-boundaries`,
`eslint-import-resolver-typescript`, `@next/env`, `@types/node@24`.

### Known limitations
- The repository is still inside OneDrive. Recommended: move it to e.g.
  `C:\dev\B2B-vdani` (delete `node_modules` and `.next` first, then `pnpm install`).
- No application tables yet; cross-customer isolation on real tables is a
  Milestone 1 acceptance criterion (the mechanism is proven with a probe table).
- Supabase hosted project and Vercel project not created yet (Milestone 5 or
  earlier if the owner wants a staging environment).
- `eslint-config-next` declares peer ranges up to ESLint 9 for some plugins
  while ESLint 10 is installed (upstream; lint runs correctly).
- CD (deployment) not configured yet: no Vercel/Supabase hosted projects. Planned for Milestone 5 (or earlier for a staging environment).

### Open questions for the product owner / first customer
1. Are B2B prices communicated with or without VAT? (presentation only)
2. Delivery weekdays, order cutoff time, minimum order, holidays.
3. Catch-weight: should totals follow delivered weight? (ADR-0009)
4. Does any customer require *recargo de equivalencia*?
5. Supplier data for delivery notes (legal name, CIF, address, logo).
6. Should we set up a staging Supabase/Vercel environment before M5?

### Definition of Done
- [x] All tasks above done and documented
- [x] All available suites executed and green (results above)
- [x] Docs and ADRs created; FEATURES.md updated
- [ ] **Product-owner review and explicit approval**

### Suggested commit message
`chore: bootstrap project foundation, architecture and documentation (milestone 0)`
