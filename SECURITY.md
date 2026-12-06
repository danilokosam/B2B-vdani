# Security

Decisions: ADR-0003 (authentication), ADR-0004 (authorization and RLS),
ADR-0006 (error handling).

## 1. Authentication
- Supabase Auth (email + password) behind the `identity` module's auth port.
- Sessions in HTTP-only cookies via `@supabase/ssr` (Milestone 1).
- New registrations are `PENDING_APPROVAL`; no catalog/price access until an
  admin approves (status checked server-side on every request).

## 2. Roles and authorization
| Role | Can |
|---|---|
| `ADMIN` | Manage customers, catalog, prices, orders, routes, documents. |
| `CUSTOMER` | Own profile, catalog with own prices, own cart and orders. |

- Roles are read from `app_users`, **never** from client input or JWT metadata.
- Every use case authorizes explicitly (role, ownership, status).
- UI hiding is never an authorization mechanism.
- `proxy.ts` does optimistic redirects only.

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
- `NEXT_PUBLIC_*` variables are public by definition; the client env schema
  contains only the Supabase URL and publishable key (tested).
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
| Per-table RLS cross-customer tests | Milestone 1+ (mandatory per table) |
| Authorization of every use case | Unit tests per use case (M1+) |
| E2E: customer cannot open another customer's order URL | Milestone 3 |

## 8. Hosted environment checklist (Milestone 5)
- [ ] Data API: remove `public` from exposed schemas; disable auto-expose.
- [ ] Use transaction pooler URL for `DATABASE_URL`.
- [ ] Rotate keys; secret key only in Vercel server env.
- [ ] Auth: email confirmation on, password policy, rate limits, redirect URLs.
- [ ] Security headers (CSP, HSTS, frame-ancestors).
- [ ] Backups / PITR enabled.

## 9. Reporting
Security issues: report privately to the project owner; do not open public issues.
