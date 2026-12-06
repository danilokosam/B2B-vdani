# ADR-0005: Manual dependency injection through a single composition root

- **Status:** Accepted
- **Date:** 2026-12-06

## Context
Use cases depend on ports (repositories, auth, notifications, documents,
storage, clock). Concrete adapters must be chosen somewhere.

## Problem
Wire dependencies without a framework, keep wiring discoverable and make tests
trivial to set up.

## Decision
- Use cases are plain functions or classes receiving their dependencies as
  constructor/factory arguments (e.g. `makePlaceOrder({ orders, pricing, clock })`).
- `src/server/container.ts` (server-only) is the **only** place that imports
  concrete adapters and builds use cases. It is lazily created once per server
  instance.
- Routes and Server Actions call `getContainer()` and invoke use cases; lint
  prevents them from importing adapters directly.
- Tests build use cases with in-memory fakes; no container needed.

## Alternatives considered
- **DI container (InversifyJS, tsyringe):** decorators, reflection metadata and
  runtime magic for no benefit at our size.
- **Module-level singletons imported everywhere:** hidden coupling, hard to test.

## Consequences
Wiring is explicit, type-checked and greppable. The container file grows with
the application; it may be split per module (`server/modules/*.ts`) if needed.

## Trade-offs
Manual wiring is a bit of boilerplate, accepted for clarity.

## Future considerations
Per-request dependencies (session, request id) are passed as use-case arguments,
not stored in the container.
