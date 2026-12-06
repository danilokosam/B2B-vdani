# ADR-0004: Explicit authorization in use cases plus transaction-scoped RLS

- **Status:** Accepted
- **Date:** 2026-12-06

## Context
Customers must never see other customers' data, prices or orders.
Administrative operations must be protected. The server connects to Postgres
with a privileged role, which bypasses RLS by default. Connections are pooled
and reused across requests.

## Problem
Provide two independent security barriers without leaking identity between
pooled requests, and without exposing a direct database API to browsers.

## Decision
1. **Primary barrier: use cases.** Every use case receives the session and
   checks role, ownership and status explicitly before doing anything.
2. **Second barrier: RLS.** RLS is enabled on every application table.
   - Work on behalf of a user (customer **or** admin) runs inside
     `withUserContext(db, { userId }, work)`, which, **inside a transaction**,
     executes `set_config('request.jwt.claims', …, true)` and
     `set local role authenticated`. Both are transaction-local, so they are
     discarded on commit/rollback and cannot leak through the pool.
   - Policies use `auth.uid()` plus SQL helper functions (Milestone 1), e.g.
     `app.current_customer_id()` and `app.is_admin()`, so admin access is also
     governed by explicit policies.
   - `withPrivilegedTransaction(db, work)` bypasses RLS and is reserved for
     system operations with no user context (e.g. public registration, document
     counters, notification bookkeeping). Call sites must be few and reviewed.
3. **No Data API exposure.** `public` is removed from the Supabase Data API
   schemas and `auto_expose_new_tables` is disabled, so browsers cannot query
   or write tables directly with their JWT. Each migration grants the minimum
   privileges to `authenticated` and none to `anon`.
4. Privileged credentials (database URL, Supabase secret key) are server-only
   (`server-only` imports; env schema keeps them out of `NEXT_PUBLIC_*`).

## Verification
`tests/integration/db/rls-context.int.test.ts` proves: customer isolation,
deny-by-default writes, no leak after commit or rollback on a single reused
connection, isolation under concurrency, and input validation. A deliberate
mutation (session-level settings) makes the leak tests fail. Milestone 1 adds
the same tests against the real `customers`/`orders` policies.

## Alternatives considered
- **Application-only authorization** (no RLS): one bug exposes all data.
- **RLS via the Supabase JS client with the user's JWT:** no multi-statement
  transactions, couples data access to PostgREST, requires exposing tables.
- **Session-level `SET ROLE`:** leaks between pooled requests; rejected (tested).
- **Separate DB connection per user:** impossible at scale on serverless.

## Consequences
- Every user-facing repository call happens inside `withUserContext`.
- Policies must be written and tested for every table.
- Slight overhead: two extra statements per transaction.

## Trade-offs
Policy maintenance cost in exchange for defence in depth.

## Future considerations
Multi-tenancy can add `company_id` to the claims and policies.
