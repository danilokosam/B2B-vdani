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
- User work runs in `withUserContext` → transaction-local role `authenticated` +
  transaction-local JWT claims. **Verified** not to leak across pooled
  connections, after rollback, or under concurrency
  (`tests/integration/db/rls-context.int.test.ts`).
- Privileged work: `withPrivilegedTransaction`, only for system operations
  (public registration, notification bookkeeping). Every new call site
  requires review. Notifications use it to write `notification_log` and to
  read only the company e-mail and name (`notificationContact`); the
  customer's contact is read under the acting user's RLS context.
- E-mail: the provider key is server-only; provider responses (which may
  echo addresses) are reduced to stable codes before being stored or logged,
  and operational logs carry the event name only. Staging redirects every
  e-mail to one address (`EMAIL_REDIRECT_TO`); production must not set it.
- Hosted environment secrets are kept in `.env.hosted-staging` /
  `.env.hosted-production`, never in files Next.js loads automatically
  (`.env.production*`, `.env.local`). The Playwright config refuses to run
  unless the database is local (ADR-0022). Order placement runs under the customer's RLS context;
  document numbers come from the narrow `SECURITY DEFINER` function
  `app.next_document_number()`.
- **Supabase Data API does not expose `public`** (`supabase/config.jsonc`
  `api.schemas`, `auto_expose_new_tables: false`). The same must be configured
  in each hosted project (Dashboard → API settings) — see checklist below.

## 3b. Product images (ADR-0016)
- Private bucket `product-images`; only the server uploads, with the secret
  key, after the admin use case authorizes the request.
- File type detected from the signature (JPEG/PNG/WebP), never from the name
  or the browser-reported type; ≤ 4 MB; ≤ 8 per product.
- Served only by `/imagenes/productos/[id]`: admins and active customers
  (401 anonymous, 404 otherwise, same answer for "missing" and "forbidden").
  Headers: `Cache-Control: private`, `X-Content-Type-Options: nosniff`,
  `Content-Security-Policy: default-src 'none'`. No Storage URL or key
  reaches the browser.

## 4. Server-side validation
- All external input parsed with zod at the presentation boundary; domain rules
  (quantities, dates, status transitions) re-validated in the domain.
- **Never trusted from the client:** prices, totals, VAT, roles, customer ids,
  order status, delivery note numbers.
- Prices and totals are computed on the server from the customer's price list.
  The customer's list is resolved in the database (`app.current_price_list_id()`),
  never taken from the request.
- Orders (M3): the browser sends only format ids, quantities, the chosen
  date, notes and the cart version. Prices, line nets, VAT, totals, order
  number and status are computed on the server; the delivery date is
  re-validated against the configured rules (ADR-0017).
- Order snapshots cannot be rewritten in the database by any role (trigger).
- Delivery notes (M4): the browser sends only delivered quantities, actual
  weights, observations, the valued choice and the void reason. Lines,
  prices, snapshot, number and status come from the server. Issued notes are
  frozen by database triggers for every role (ADR-0020 §6).
- CSV export guards cells that spreadsheets would run as formulas.
- Delivery-note PDFs and the company logo are served only to admins
  (`Cache-Control: no-store`). The logo must be PNG or JPEG, checked by its
  bytes, not its name.

## 5. Secrets management
- Secrets only in environment variables (`.env.local` locally, Vercel env in
  hosted environments). `.env*` files are git-ignored except `.env.example`.
- There are **no `NEXT_PUBLIC_*` variables**: all configuration, including
  the Supabase URL and keys, is server-only (tested in `env.schema.test.ts`).
- `SUPABASE_SECRET_KEY` is used only by the Auth admin adapter (create/delete
  accounts) and the Storage adapter (product images). `pnpm admin:create` reads the admin password from
  `ADMIN_PASSWORD`, never from command arguments.
- Server-only modules import `server-only` (database client, env, container).
- Env validation errors list variable names, never values (tested).
- Staging and production use **separate** Supabase projects, keys and
  Vercel environment variables; no secret is shared (ADR-0018 §4).
- Production customer data is never copied to staging, local machines or CI.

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
| Catalog/pricing RLS: archived rows, other lists' prices, non-active customers, admin-only writes, anon | `tests/integration/catalog/rls-catalog-pricing.int.test.ts` |
| E2E: pending customer cannot open the catalog; image route refuses anonymous users | `tests/e2e/catalog-pricing.spec.ts` |
| Authorization of every use case | Unit tests per use case (`*.test.ts` in each module) |
| Auth admin adapter against local Auth | `tests/integration/identity/supabase-auth-admin.int.test.ts` |
| E2E: pending customer and anonymous users cannot open admin/private pages | `tests/e2e/customer-onboarding.spec.ts` |
| Orders/cart RLS: isolation, PENDING-only inserts, frozen snapshots, insert-only items/history, numbering function, settings, anon | `tests/integration/orders/rls-orders.int.test.ts` |
| E2E: customer cannot open another customer's order URL (404) | `tests/e2e/ordering.spec.ts` |
| Delivery/company RLS: admin-only routes and notes, draft-only inserts and deletes, frozen issued notes and lines, settings readable by active customers only | `tests/integration/delivery/rls-delivery.int.test.ts` |
| E2E: customer cannot open admin order or note pages, the PDF or the CSV | `tests/e2e/admin-operations.spec.ts` |

## 8. Hosted environment checklist (Milestone 5, for staging and production)
Status 2026-12-07 (review: docs/reviews/m5-security-performance-review.md):
- [x] Data API: `public` not exposed; auto-expose disabled (both projects).
- [x] Transaction pooler URL for `DATABASE_URL` (`DATABASE_POOL_MAX=1`).
- [x] Secret key only in Vercel server env (revealed key; rotation: OPERATIONS.md §2).
- [x] Auth: public sign-up disabled, minimum password length 10.
- [ ] Auth redirect URLs / site URL for hosted projects (with password reset; PENDINGS.md).
- [ ] CAPTCHA / rate limiting for the public registration form (PENDINGS.md).
- [x] Security headers (CSP without script restrictions, HSTS, frame-ancestors). Script CSP pending.
- [ ] Backups / PITR (paid plan before go-live; manual dumps meanwhile, OPERATIONS.md §6).
- [x] Storage: bucket `product-images` **private** (4 MiB, JPEG/PNG/WebP) on both projects.

## 9. Reporting
Security issues: report privately to the project owner; do not open public issues.
