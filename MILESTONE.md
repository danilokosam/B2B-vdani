# MILESTONE.md — Current milestone

Previous milestones: [Milestone 0](docs/milestones/milestone-0.md) (approved 2026-12-06).

## Milestone 1 — Authentication and customer management

**Status:** ✅ COMPLETED — awaiting product-owner review (started and finished 2026-12-06).

### Objectives
Customers can apply for a B2B account, administrators review and approve or
reject applications, and every private page and database row is protected by
role and ownership.

### Scope
In: Supabase Auth adapter behind identity ports; ADMIN/CUSTOMER roles; B2B
registration; approval / rejection / deactivation / reactivation; customer
profile (permitted fields); admin customer list, detail and editing; price-list
assignment (from a minimal `price_lists` table); RLS policies and helper
functions; first-admin bootstrap command; E2E journeys 1–3.

Out (later milestones): price-list management and prices (M2), customer order
history (needs orders, M3), emails such as "registration received" (M5),
password reset and email change (M5, with transactional email), CAPTCHA /
anti-spam for the public form (M5 security review).

### Decisions taken for this milestone (ADR-0015)
1. **Account provisioning:** registration creates the Supabase Auth user with
   the admin API, then the customer rows in one privileged transaction; if the
   database step fails the auth user is deleted (compensation).
2. **No email verification in the MVP:** admin approval is the gate (the admin
   validates the business before activating it). Revisit in M5.
3. **Pending, rejected and deactivated customers can sign in** but only see a
   status page; catalog and ordering require an ACTIVE customer.
4. **Price lists:** M1 creates a minimal `price_lists` table with a default
   "Tarifa general" list (migration), so approval can require a price list.
   Price-list CRUD and prices come in M2.
5. **Customer-editable fields:** contact person, phone and delivery address.
   Business name, tax id, billing address, business type, status and price list
   are admin-only (enforced by use case **and** by a database trigger).
6. **Status transitions:** PENDING_APPROVAL → ACTIVE (approve, requires price
   list) · PENDING_APPROVAL → REJECTED (reason required) · ACTIVE → DEACTIVATED ·
   DEACTIVATED → ACTIVE. REJECTED is terminal in the MVP.
7. **Supabase keys are server-only** (`SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`,
   `SUPABASE_SECRET_KEY`): sign-in happens in Server Actions, so no Supabase
   client or key is shipped to the browser.
8. **First admin:** created with `pnpm admin:create` (CLI using the same use case).
9. **Public sign-up disabled** in Supabase Auth; minimum password length 10.
10. **Loopback exception:** `APP_URL` may be plain http in production only for
    `localhost`/`127.0.0.1` (local production build and E2E).

### Tasks and acceptance criteria

| # | Task | Acceptance criteria | Status |
|---|---|---|---|
| 1 | Tax id validation | NIF, NIE and CIF check digits validated; normalized (uppercase, no spaces/hyphens) | ✅ |
| 2 | Customer domain | Status transitions above; invalid transitions return `INVALID_STATUS_TRANSITION`; reason required to reject; price list required to approve | ✅ |
| 3 | Registration use case | Validated input; duplicate email → `EMAIL_ALREADY_REGISTERED`; duplicate tax id → `TAX_ID_ALREADY_REGISTERED`; customer created PENDING_APPROVAL with user link and delivery address; auth user removed if persistence fails | ✅ |
| 4 | Session & authorization | Session resolved from auth user + `app_users` + customer link; disabled users get no session; admin-only use cases return `forbidden` for customers | ✅ |
| 5 | Admin customer management | List with status filter and search; detail; approve / reject / deactivate / reactivate; edit; assign price list | ✅ |
| 6 | Customer profile | Customer reads own profile and edits only permitted fields | ✅ |
| 7 | Schema + migrations | `app_users`, `customers`, `customer_users`, `customer_delivery_addresses`, `price_lists`; constraints and indexes from DATABASE.md | ✅ |
| 8 | RLS | Helpers `app.is_admin()`, `app.current_customer_id()`; policies per table; protected-columns trigger; no `anon` privileges | ✅ |
| 9 | RLS tests | Customer A cannot read/update customer B (customer row, users, addresses, price list); customer cannot change protected columns; admin can; anon sees nothing | ✅ |
| 10 | Supabase Auth adapters | Sign in / sign out / current user via cookies; admin create/delete user; session refresh in `proxy.ts` | ✅ |
| 11 | UI (Spanish, mobile-first) | `/registro`, `/acceso`, `/cuenta`, `/cuenta/perfil`, `/admin/clientes`, `/admin/clientes/[id]`; loading, error, empty and success states | ✅ |
| 12 | First-admin command | `pnpm admin:create` creates an ACTIVE admin | ✅ |
| 13 | E2E | Registration → admin approval → customer login → profile edit; customer cannot open admin pages | ✅ |
| 14 | CI | E2E job runs against local Supabase with migrations applied | ✅ |
| 15 | Docs | DATABASE, SECURITY, ARCHITECTURE, FEATURES, ADR-0015, README updated | ✅ |

### Results (local, 2026-12-06)
| Suite | Result |
|---|---|
| Unit + architecture (`pnpm test`) | 215 passed (19 files) |
| Integration (`pnpm test:integration`, local Supabase) | 32 passed (5 files) |
| E2E (`pnpm test:e2e`, mobile + desktop Chromium) | 18 passed |
| `pnpm typecheck` / `pnpm lint` / `pnpm build` | clean |

Mutation checks: making role/claims session-scoped, dropping the
protected-columns trigger or loosening the address insert policy each makes the
corresponding integration test fail.

### Known limitations / follow-ups
- No email verification, password reset or "registration received" email (M5).
- No CAPTCHA / rate limiting on the public form beyond Supabase Auth limits (M5).
- Customer order history in the admin detail arrives with orders (M3).
- Orphan auth user possible only if compensation itself fails (ADR-0015).

### Definition of Done
- [x] Tests written first; unit, integration, E2E green locally
- [ ] Green in CI (pull request)
- [x] `pnpm check` green; docs updated
- [ ] PR merged with all checks green
- [ ] Product-owner review and explicit approval before Milestone 2
