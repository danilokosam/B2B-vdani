# ADR-0002: Supabase PostgreSQL with Drizzle ORM; Supabase CLI applies migrations

- **Status:** Accepted
- **Date:** 2026-12-06

## Context
The data is relational (customers, price lists, orders, items, documents) and
needs transactions, constraints and row-level security. The stack requested by
the product owner is Supabase + Drizzle.

## Problem
Choose the database, the ORM and a single, reliable migration workflow that
also covers RLS policies and works with Supabase's local stack and hosted
environments.

## Decision
- **PostgreSQL hosted by Supabase** (Auth, Storage and Postgres in one managed
  service, generous free tier, EU regions).
- **Drizzle ORM** with the `postgres` (postgres.js) driver.
  - `prepare: false` so it works behind Supabase's transaction-mode pooler.
- **Schema as code**: each module declares its tables in
  `src/modules/<module>/infrastructure/persistence/*.schema.ts`. Drizzle is
  imported only in infrastructure.
- **One migration history**: `drizzle-kit generate` writes SQL migrations to
  `supabase/migrations` (Supabase timestamp prefix). The Supabase CLI applies
  them (`supabase db reset` locally, `supabase db push` to hosted projects).
  Hand-written SQL (RLS helper functions, grants) uses
  `drizzle-kit generate --custom` so it lives in the same history.
- Monetary columns are `bigint` cents, quantities `integer` thousandths
  (ADR-0007, ADR-0008).

## Alternatives considered
- **Prisma:** mature, but a heavier runtime/engine, weaker control over SQL and
  transactions, and RLS/role switching per transaction is awkward. Drizzle is
  SQL-first, lightweight on serverless and supports Supabase RLS policies and
  roles natively.
- **Supabase JS client (PostgREST) for data access:** couples the application to
  Supabase, exposes tables through a public API (see ADR-0004) and makes
  multi-statement transactions impossible without RPC functions.
- **Two migration tools** (drizzle-kit migrate + Supabase migrations): risk of
  divergent histories; rejected.

## Consequences
- Integration tests and local development need Docker (local Supabase stack).
- Every schema change is a reviewed SQL file in `supabase/migrations`.
- Replacing Drizzle means rewriting repository adapters only.

## Trade-offs
Drizzle's ecosystem is younger than Prisma's; we accept this for SQL control,
transaction semantics and serverless footprint.

## Future considerations
Supabase-specific features (Auth schema, `auth.uid()`) are used only in SQL
policies and in the auth adapter, so moving to plain PostgreSQL remains possible.
