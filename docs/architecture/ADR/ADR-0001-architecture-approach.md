# ADR-0001: Modular monolith with hexagonal (ports and adapters) layering

- **Status:** Accepted
- **Date:** 2026-12-06

## Context
We are building a B2B ordering and distribution platform for a single food
manufacturer, with the ambition of becoming a SaaS product. A small team will
maintain it. The product owner requires that infrastructure (Resend, Supabase
Auth/Storage, Drizzle, the PDF library, Vercel) can be replaced without rewriting
business logic, and that business rules are testable without a database.

## Problem
Next.js App Router makes it easy to put business logic in Server Components,
Server Actions and route handlers, coupling rules to the framework and to the
database. We need an architecture that keeps rules isolated while remaining
simple enough for a small team.

## Decision
- **One deployable application** (modular monolith) built with Next.js.
- Code is split into **business modules** under `src/modules/<module>`, each with
  four layers: `domain`, `application`, `infrastructure`, `presentation`, plus a
  public `index.ts`.
- Dependencies point inward: presentation → application → domain;
  infrastructure implements ports declared by the application layer.
- `src/app` contains routing only. It reaches business logic through the
  composition root (`src/server/container.ts`, ADR-0005) and module public APIs.
- `src/shared` contains only technical building blocks: `kernel` (Money,
  Quantity, VAT, Result, errors, Clock), `config`, `infrastructure` (database
  client, RLS context) and `ui` (design system). No business rules.
- Boundaries are **enforced by lint** (`eslint-plugin-boundaries`, default
  "disallow") and verified by `tests/architecture/boundaries.test.ts`.
- Domain and kernel may not import any third-party package. Application may
  import `zod` (input contracts) only.

## Alternatives considered
1. **Plain Next.js structure** (logic in actions/components, `lib/` folder):
   fastest start, but couples rules to the framework and ORM; rejected.
2. **Layer-first folders** (`src/domain`, `src/application` for everything):
   scatters each feature across the tree and blurs module ownership; rejected.
3. **Separate backend service** (NestJS/Fastify + Next frontend): stronger
   isolation but double deployment, auth and type plumbing for a small team;
   rejected for the MVP. Our layering keeps this migration possible.
4. **Full DDD with aggregates, domain events, CQRS:** too heavy for the MVP.

## Consequences
- Business rules are unit-testable with in-memory fakes.
- Adding an adapter touches `infrastructure/` and the composition root only.
- Slightly more files and indirection than a typical Next.js app.
- Cross-module calls go through public APIs, which makes module coupling visible.

## Trade-offs
We accept some boilerplate (ports, mappers) in exchange for replaceability and
testability. Interfaces are introduced only at meaningful boundaries
(repositories, auth, notifications, documents, storage), not for every function.

## Future considerations
- Multi-tenancy: a `company_id` dimension can be added to module tables and to
  the RLS context without changing the layering (ADR-0013 keeps configuration in
  data, not code).
- If a module needs to scale independently, its application layer can be moved
  behind an HTTP boundary with little change.
