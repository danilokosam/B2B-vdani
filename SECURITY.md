# Security

Decisions: ADR-0003 (authentication), ADR-0004 (authorization and RLS),
ADR-0006 (error handling), ADR-0015 (registration, provisioning, sessions).

## 1. Authentication
- Supabase Auth (email + password) behind the `identity` module's auth ports.
- **Server-only:** sign-in/sign-out run in Server Actions; the session lives in
  HTTP-only cookies (`@supabase/ssr`) and is verified on the server with
  `auth.getClaims()` (JWT signature and expiry). No Supabase client or key
  reaches the browser.
- `src/proxy.ts` only refreshes the session cookie; it never authorizes.
- **Public sign-up is disabled** on the Supabase project; accounts are created
  only by the server (registration use case, `pnpm admin:create`) through the
  Auth admin API.
- Wrong email and wrong password give the same message (no account
  enumeration). Passwords: 10–72 characters (Auth `minimum_password_length`
  and our schema).
- New registrations are `PENDING_APPROVAL`; they can sign in but only see a
  status page. Catalog and prices require an ACTIVE customer (checked
  server-side on every request). DISABLED users get no session.
- No email verification in the MVP: admin approval is the gate (ADR-0015).

## 2. Roles and authorization
| Role | Can |
|---|---|
| `ADMIN` | Manage customers, catalog, prices, orders, routes, documents. |
| `CUSTOMER` | Own profile, catalog with own prices, own cart and orders. |

- Roles are read from `app_users`, **never** from client input or JWT metadata.
- Every use case authorizes explicitly (role, ownership, status).
- UI hiding is never an authorization mechanism.
- Page guards (`src/app/_components/guards.ts`) only choose where to send the
  user; every use case authorizes again (`requireAdmin`, `requireCustomer`).
- Customers can change only contact person, phone and delivery address: the
  schema strips other fields **and** a database trigger rejects changes to
  protected columns.
- Admin status changes use an optimistic status check (no silent overwrite).

## 3. Row Level Security (defence in depth)
- RLS enabled on all application tables; deny by default.
- User work runs in `withUserContext` → `set local role authenticated` +
  transaction-local JWT claims. **Verified** not to leak across pooled
  connections, after rollback, or under concurrency
  (`tests/integration/db/rls-context.int.test.ts`).
- Privileged work: `withPrivilegedTransaction`, only for system operations
  (public registration, counters, notification bookkeeping). Every new call
  site requires review.
- **Supabase Data API does not expose `public`** (`supabase/config.jsonc`
  `api.schemas`, `auto_expose_new_tables: false`). The same must be configured
  in each hosted project (Dashboard → API settings) — see checklist below.

## 4. Server-side validation
- All external input parsed with zod at the presentation boundary; domain rules
  (quantities, dates, status transitions) re-validated in the domain.
- **Never trusted from the client:** prices, totals, VAT, roles, customer ids,
  order status, delivery note numbers.
- Prices and totals are computed on the server from the customer's price list.

## 5. Secrets management
- Secrets only in environment variables (`.env.local` locally, Vercel env in
  hosted environments). `.env*` files are git-ignored except `.env.example`.
- There are **no `NEXT_PUBLIC_*` variables**: all configuration, including
  the Supabase URL and keys, is server-only (tested in `env.schema.test.ts`).
- `SUPABASE_SECRET_KEY` is used only by the Auth admin adapter (create/delete
  accounts). `pnpm admin:create` reads the admin password from
  `ADMIN_PASSWORD`, never from command arguments.
- Server-only modules import `server-only` (database client, env, container).
- Env validation errors list variable names, never values (tested).

## 6. Data protection
- Personal data: contact names, emails, phones, addresses, tax ids.
- Do not log personal data or secrets; log ids and error codes.
- Errors returned to clients are generic; details stay in server logs.
- Customer data is in the EU (choose an EU Supabase region; document in M5).
- GDPR: export/erasure procedures to be defined before production (M5).

## 7. Security testing
| What | Where |
|---|---|
| RLS context isolation and leak prevention | `tests/integration/db/rls-context.int.test.ts` |
| Architecture boundaries (no infra from domain/routes) | `tests/architecture/boundaries.test.ts` |
| Env secrets not echoed / not public | `src/shared/config/env.schema.test.ts` |
| Per-table RLS: isolation, protected columns, admin, anon | `tests/integration/customers/rls-policies.int.test.ts` |
| Authorization of every use case | Unit tests per use case (`*.test.ts` in each module) |
| Auth admin adapter against local Auth | `tests/integration/identity/supabase-auth-admin.int.test.ts` |
| E2E: pending customer and anonymous users cannot open admin/private pages | `tests/e2e/customer-onboarding.spec.ts` |
| E2E: customer cannot open another customer's order URL | Milestone 3 |

## 8. Hosted environment checklist (Milestone 5)
- [ ] Data API: remove `public` from exposed schemas; disable auto-expose.
- [ ] Use transaction pooler URL for `DATABASE_URL`.
- [ ] Rotate keys; secret key only in Vercel server env.
- [ ] Auth: disable public sign-up, minimum password length 10, rate limits,
      redirect URLs (email confirmation decision: ADR-0015, revisit in M5).
- [ ] CAPTCHA / rate limiting for the public registration form.
- [ ] Security headers (CSP, HSTS, frame-ancestors).
- [ ] Backups / PITR enabled.

## 9. Reporting
Security issues: report privately to the project owner; do not open public issues.
