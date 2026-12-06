# ADR-0014: Test pyramid with Vitest projects, local Supabase and Playwright

- **Status:** Accepted
- **Date:** 2026-12-06

## Decision
- **Test-first workflow** for every feature (see CLAUDE.md).
- **Vitest** with two projects in one config:
  - `unit`: `src/**/*.test.ts` (colocated) + `tests/architecture`; Node
    environment; no database or network.
  - `integration`: `tests/integration/**/*.int.test.ts`; runs sequentially
    against the **local** Supabase Postgres in Docker. The harness refuses any
    non-local host and a global setup fails fast if the DB is not running.
- **Playwright** for E2E (`tests/e2e`), on mobile (Pixel 7) and desktop Chrome
  projects, against a production build (`next build && next start`).
- **Architecture tests** lint virtual files to prove boundary rules work.
- React Testing Library and jsdom are **not installed** until a component test is
  justified (avoid unused dependencies).
- `vitest` aliases `server-only` to a stub so server modules can be tested.

## Alternatives considered
- Testcontainers: duplicates the Supabase stack (auth schema, roles) we need.
- Jest: slower, more configuration with ESM/TypeScript.

## Consequences
Integration and E2E tests require Docker Desktop running (documented).
