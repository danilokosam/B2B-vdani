# ADR-0003: Supabase Auth behind an authentication port; roles stored in our database

- **Status:** Accepted — implemented in Milestone 1; refined by ADR-0015 (email verification deferred, server-only sessions)
- **Date:** 2026-12-06

## Context
Two roles exist: ADMIN and CUSTOMER. Customers register through a B2B form and
must not access the catalog until an administrator approves them. The owner may
want to replace Supabase Auth later.

## Problem
Use a managed identity provider without letting it leak into business rules, and
decide where roles and approval state live.

## Decision
- **Supabase Auth** manages credentials, sessions and email verification.
- The application layer depends on an `AuthProvider` / `SessionReader` **port**
  (in the `identity` module) returning an application-level `Session`
  (`userId`, `role`, `customerId`, `customerStatus`). The Supabase adapter
  (`@supabase/ssr` cookies) implements it.
- **Roles and approval status live in our tables** (`app_users`, `customers`),
  never in `user_metadata`, which users can modify themselves.
- A customer can access the private area only when their user is ACTIVE and
  their customer is ACTIVE. This rule is a domain rule, enforced in use cases and
  again by RLS (ADR-0004).
- The data model links users to customers through `customer_users`, so one
  business can have several logins later; the MVP UI manages one.
- Next.js `proxy` (formerly middleware) may perform optimistic redirects only;
  authorization is always re-checked server-side in use cases.

## Alternatives considered
- **Auth.js / custom auth:** more code to secure and maintain.
- **Clerk / Auth0:** extra vendor and cost; Supabase Auth is already included.
- **Roles in JWT custom claims only:** stale until token refresh, harder to revoke
  immediately; may be added later as an optimization, with the database
  remaining the source of truth.

## Consequences
- Replacing the provider means a new adapter and migrating `auth.users` ids.
- Every request needing authorization resolves the session through the port.

## Trade-offs
One extra lookup per request (user role/customer) in exchange for immediate
revocation and a provider-agnostic model.

## Future considerations
Multiple users per customer with per-user permissions; SSO for large customers.
