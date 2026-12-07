# ADR-0028: Functions next to the database; one statement for the RLS context

- **Status:** Accepted (approved by the product owner, 2026-12-07)
- **Date:** 2026-12-07
- **Refines:** ADR-0004 (how `withUserContext` sets the role)

## Context
The owner reported slow page loads in the hosted environments. Measured
on staging, signed in as admin:
- the same pages take ~370 ms locally and 1.6–2.4 s on Vercel;
- the Vercel functions ran in `iad1` (Washington, the default region), but
  both Supabase projects are in `eu-central-1` (Frankfurt), so each database
  round trip crossed the Atlantic (~90 ms);
- a page makes 10–16 sequential statements. Every `withUserContext`
  transaction alone took four: `begin`, `set_config(claims)`,
  `set local role`, then the work and `commit`;
- session checks are not part of the cost: both projects sign JWTs with
  ES256, so `getClaims` verifies them locally.

Moving to another runtime or a separate backend (e.g. Bun + Elysia) was
considered and rejected: the time is spent waiting for the database, not
running code, and a separate API would add a network hop.

## Decision
1. **Functions run in `fra1` (Frankfurt)**, next to Supabase, set in
   `vercel.json` (`regions`). It applies to production, staging and
   previews. If the Supabase projects ever move, this must move with them.
2. **`withUserContext` sets the claims and the role in one statement:**
   `select set_config('request.jwt.claims', $1, true),
   set_config('role', 'authenticated', true)`. This is how PostgREST does it.
   `set_config('role', …, true)` is the same as `set local role`: it ends
   with the transaction. The role is a fixed literal; the claims are a bound
   parameter. The RLS integration tests (role, `auth.uid()`, isolation,
   no leak across pooled connections, rollback, concurrency) pass unchanged.

## Consequences
- Each database round trip drops from ~90 ms to a few ms, and each
  transaction makes one round trip less.
- Users in Spain also reach the functions faster than in Washington.
- Later, if needed: run independent queries of a page in parallel, or
  merge them, to cut round trips further.
