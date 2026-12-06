# ADR-0015: Customer registration, account provisioning and server-only sessions

- **Status:** Accepted
- **Date:** 2026-12-06
- **Refines:** ADR-0003 (authentication), ADR-0004 (authorization and RLS), ADR-0001 (module boundaries)

## Context
Milestone 1 implements ADR-0003/0004. Several points those ADRs left open
needed a decision:
- how an applicant becomes an auth user plus a customer;
- whether email verification is required;
- where Supabase keys live;
- what a non-active customer may do;
- how one module's tables reference another module's tables.

## Problem
A registration touches two systems: Supabase Auth (`auth.users`) and our tables
(`app_users`, `customers`, `customer_users`, `customer_delivery_addresses`).
They cannot share one transaction. The public form also must not let anyone
choose their role, skip approval or create orphan accounts.

## Decision
1. **Server-side provisioning with compensation.**
   - Registration is a Server Action that calls `registerCustomer`.
   - The use case first rejects a duplicate tax id, then creates the auth user
     through the Auth **admin API** (secret key, `email_confirm: true`).
   - It then inserts the `app_users` row and the customer rows in privileged
     transactions.
   - If the database step fails, the auth user is deleted. The unique
     constraint on `customers.tax_id` still guards against races.
   - Public sign-up on the Supabase project is **disabled**
     (`auth.enable_signup = false`). Accounts exist only through this flow or
     `pnpm admin:create`.
2. **No email verification in the MVP.** An administrator approves every
   customer before any private data is visible, so approval is the gate.
   Revisit together with password reset in Milestone 5 (needs transactional
   email).
3. **Non-active customers can sign in.**
   - PENDING_APPROVAL, REJECTED and DEACTIVATED customers sign in, but only
     see a status page (and their profile, editable only while PENDING or
     ACTIVE).
   - Catalog and ordering require `requireActiveCustomer` (from Milestone 2).
   - A user whose `app_users.status` is DISABLED gets no session at all.
4. **All Supabase configuration is server-only.**
   - The variables are `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` and
     `SUPABASE_SECRET_KEY`.
   - Sign-in and sign-out run in Server Actions, and the session is read on
     the server with `auth.getClaims()`, which verifies the JWT.
   - No Supabase client, URL or key is shipped to the browser, and there are
     no `NEXT_PUBLIC_*` variables.
   - `src/proxy.ts` only refreshes the session cookie. It never authorizes.
5. **Session resolution per request.**
   - `getSession()` combines the verified auth user, `app_users` (role,
     status) and the customer link. It is memoized per request with React
     `cache`, never across requests.
   - It calls `connection()` first so nothing session-related runs during
     prerendering.
   - Pages read the session inside `<Suspense>` (Cache Components). Role and
     status changes therefore apply on the next request.
6. **Status transitions.**
   - PENDING_APPROVAL → ACTIVE requires a price list.
   - PENDING_APPROVAL → REJECTED requires a reason of at most 500 characters.
   - ACTIVE ↔ DEACTIVATED.
   - REJECTED is terminal.
   - Status updates use an optimistic check on the current status, so two
     administrators acting at once cannot silently overwrite each other
     (`CUSTOMER_STATUS_CHANGED`).
7. **Customer-editable fields** are contact person, phone and the default
   delivery address. They are enforced by the use case (the schema strips other
   keys) **and** by database triggers for the `authenticated` role.
8. **Cross-module foreign keys.**
   - Table definitions live in `infrastructure/persistence` (element
     `persistence-schema`).
   - A module's tables may import another module's table definitions only to
     declare foreign keys, for example `customers.price_list_id →
     price_lists.id`.
   - Nothing else crosses: repositories, use cases and routes still use the
     owning module's public API or ports.
   - Cross-module needs (account provisioning, customer link, price-list
     lookup) are ports wired in the composition root.
9. **Admin bootstrap.** `pnpm admin:create` runs the same
   `provisionUserAccount` use case. It reads the password from the
   `ADMIN_PASSWORD` environment variable, never from arguments.

## Alternatives considered
- **Client-side `supabase.auth.signUp` plus a database trigger creating the
  rows:**
  - It needs public sign-up enabled and puts business data in
    `user_metadata`.
  - It splits validation between TypeScript and SQL.
  - It makes duplicate-tax-id handling awkward.
- **A `registration_requests` table, with the account created only on
  approval:**
  - Applicants could not sign in to see their status.
  - The admin would have to handle passwords or send invitations, which need
    email (M5).
- **Public (`NEXT_PUBLIC_`) Supabase keys and a browser client:** not needed,
  because the application never talks to Supabase from the browser.

## Consequences
- Registration needs the secret key on the server and a reachable Auth admin
  API.
- Compensation is best-effort. If the delete itself fails, an orphan auth user
  without `app_users` remains. It cannot sign in to anything (no session), and
  retrying registration reports the email as taken until an admin removes it.
- The ESLint boundaries config gains the `persistence-schema` element and the
  rules described above. Architecture tests cover them.

## Trade-offs
Server-only auth gives up client-side session APIs (for example realtime) in
exchange for zero browser credentials and one place to authorize.

## Future considerations
- Email verification and password reset (M5).
- CAPTCHA or rate limiting on the public form (M5 security review).
- Several users per customer.
- Admin management of administrators.
