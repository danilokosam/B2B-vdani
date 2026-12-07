# MILESTONE.md — Current milestone

Previous milestones: [Milestone 0](docs/milestones/milestone-0.md) ·
[Milestone 1](docs/milestones/milestone-1.md) ·
[Milestone 2](docs/milestones/milestone-2.md) ·
[Milestone 3](docs/milestones/milestone-3.md) ·
[Milestone 4](docs/milestones/milestone-4.md) (all approved 2026-12-06) ·
[Visual design and in-app guidance](docs/milestones/interim-design-guidance.md) (approved 2026-12-07).

## Milestone 5 — Notifications and production readiness

**Status:** 🚧 IN PROGRESS (approved to start by the product owner on
2026-12-07). Scope: ROADMAP M5, ADR-0011 (notifications), ADR-0018 §4
(staging).

### Objectives
- Customers and the office receive short e-mails at the key moments, and a
  failed e-mail never undoes an order.
- Two hosted environments, **staging** and **production**, fully separate
  (own Supabase project in the EU, own variables, no shared secrets).
- Staging hosts the **demo profile**: the invented business from
  `pnpm demo:seed`, so the client can try the app before going live.
- A security and performance review before production, and the operations
  documentation to run it.

### Tasks and acceptance criteria
| # | Task | Acceptance criteria | Status |
|---|---|---|---|
| 1 | `notifications` module (ADR-0011) | `NotificationSender` port; Resend adapter over HTTP (no new dependency); in-memory adapter for tests; `notification_log` (PENDING → SENT/FAILED, attempts, error code without PII); sent after commit, a failure never fails the business operation | ✅ `notifications` module, `notification_log` (+ RLS), Resend adapter, redirect for staging; the demo seed sends nothing |
| 2 | Spanish e-mail templates | Registration received (customer) and new request (office); account approved / rejected (with reason); order received (customer) and new order (office); order confirmed, cancelled by the office (with reason), out for delivery | ✅ Plain text + simple HTML, escaped; exact euro and date formatting |
| 3 | Retry and visibility | Admin page lists failed e-mails and retries them; unit + integration tests | ✅ `/admin/correos`, home warning; unit, integration (log + RLS) and E2E tests |
| 4 | Staging and production on Supabase | Two projects (EU), migrations applied to staging first (`supabase db push`), Storage bucket, Auth settings (sign-up disabled, redirect URLs) | ✅ Both projects created (2026-12-07): migrations, config (Data API without `public`, sign-up disabled), private bucket. Production gets the notifications migrations before the M5 merge; Auth URLs pending (PENDINGS.md) |
| 5 | Vercel deployment | Production deploys `main`; Preview uses only staging variables; server-only secrets; build green | ✅ Project `b2b-vdani`; Preview deploys every branch with staging values. Stable staging URL `b2b-vdani-staging.vercel.app` follows the `staging` branch (OPERATIONS.md §1) |
| 6 | Demo profile on staging | Demo seed runs against staging only through an explicit opt-in; never against production | ✅ `--staging` + both URLs must be staging; staging seeded 2026-12-07 |
| 7 | Smoke checks | Non-destructive checks against staging after each deploy (home, sign-in page, health); nothing runs against production data | ✅ `GET /salud`; `pnpm smoke <url>` (GET only); workflow `smoke.yml` on each push to `staging`, after its deployment (ADR-0033; the first trigger never fired) |
| 8 | Security and performance review | Headers, RLS and grants re-checked, dependency audit, Lighthouse on key pages; findings fixed or recorded | ✅ Headers added; RLS/grants re-checked on local, staging and production; audit clean for production deps; Lighthouse 90–97 performance, 100 accessibility. Fonts trimmed, skeletons and view transitions (ADR-0024). Report: [docs/reviews/m5-security-performance-review.md](docs/reviews/m5-security-performance-review.md) |
| 9 | Operations documentation | `OPERATIONS.md`: environments, deploy, migrations, backups, secrets rotation, incident checklist | ✅ [OPERATIONS.md](OPERATIONS.md) |
| 10 | Docs | ADR(s) for the decisions taken, FEATURES, ARCHITECTURE, SECURITY, TESTING, DATABASE, README | ✅ Updated; open items in [PENDINGS.md](PENDINGS.md) |

### Decisions (product owner, 2026-12-07; ADR-0022)
- **E-mails:** the list in task 2 is approved. Office e-mails go to the company e-mail set in `/admin/ajustes`.
- **No domain yet:**
  - staging redirects every e-mail to one test address;
  - production sends nothing until a domain is verified in Resend.
- **Accounts:** Vercel account available. Supabase projects go in the DEVDANI2 organization (EU), free plan; another project is paused to free the second slot.

### Order statistics (requested by the owner, 2026-12-07; ADR-0031, accepted)
Outside the MVP list; built on request. First version merged in #19; the
owner left the open points to the implementer, asking that every figure
explain itself.

| # | Acceptance criteria | Status |
|---|---|---|
| S1 | Only admins see the figures (use case `requireAdmin` + RLS); customers and anonymous users get `FORBIDDEN` / the sign-in page | ✅ |
| S2 | Amounts are the net tax base of non-cancelled orders from the order snapshot, grouped by requested delivery date in ISO weeks (Mon–Sun, business time zone); money stays in integer cents | ✅ |
| S3 | Period of 4, 12, 26 or 52 weeks ending with the current week (default 12); any other value falls back to 12; weeks without orders show zero; the current week is marked «en curso» | ✅ |
| S4 | Top 10 formats by amount, each with its quantity in its own unit; quantities are never added across formats (ADR-0008) | ✅ |
| S5 | Top 10 customers by amount with order count and last delivery date | ✅ |
| S6 | «Clientes a los que llamar»: active customers whose last order is 30+ days old, oldest first, at most 20; deactivated customers and customers who never ordered are not listed | ✅ |
| S7 | Admin home shows orders to confirm, orders for today and this week vs the whole last week (change in %; no % when last week was zero; says the week has not ended); each figure links to its screen | ✅ |
| S8 | No new dependency; bars in theme tokens (light and dark); every value is also readable as text; empty period shows a plain message | ✅ |
| S9 | `PAGE_HELP` entry, menu item and guided tour; unit, integration (aggregates + RLS) and E2E tests | ✅ |
| S10 | Orders already placed for the next 13 weeks shown apart, per week and in total, never added to the period | ✅ |
| S11 | «Cómo se calculan estas cifras» always visible; every block and figure says what it shows and what it is compared with | ✅ |

Edge cases: period with no orders; a format whose name changed (latest snapshot name is shown); a week with only cancelled orders (zero); amounts above 2^53 cents stay exact (bigint); time zone around midnight on Sunday/Monday; no upcoming orders.

### Pending manufacturer confirmation (unchanged, ADR-0019; still open)
1. Pricing basis for variable weight: ordered quantity, delivered quantity or
   actual weight? The same for every product?
2. Which products are sold by weight, which are packages with a nominal
   weight, and which are fixed units?
3. Is there a permitted weight tolerance?
4. Should customers see the delivered quantities, actual weights and
   amounts?
5. Recargo de equivalencia: needed? where? which rates?
6. Which legal or sanitary data do delivery notes need?
7. Wholesale prices with or without VAT? This sets the default display mode.
8. Delivery notes valued or non-valued by default?

### Definition of Done
- [x] Tests green (unit, integration, E2E); `pnpm check` green
- [x] Green in CI (pull request)
- [x] Staging and production deployed; smoke checks green on staging
- [x] Docs updated (open items: PENDINGS.md)
- [ ] Product owner review and approval (merged to `main` on request, 2026-12-07)
