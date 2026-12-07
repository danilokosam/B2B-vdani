# PENDINGS.md — Open items within the MVP scope

Everything still open for the MVP (CLAUDE.md §2), in one place. Out-of-scope
ideas (invoicing, payments, route optimization, multi-tenancy…) are not
listed; see ROADMAP.md "Later". Keep this file current: remove an item when
it is done and say where it was recorded.

Last updated: 2026-12-07 (Milestone 5 in progress).

## 1. Waiting for the product owner

| # | Item | Why it matters | What to do |
|---|---|---|---|
| 1 | **Resend account for staging** | E-mails are logged but not sent until a key exists | Create a Resend account and an API key (`re_…`). Choose the test address (the Resend account e-mail). Then set `RESEND_API_KEY`, `EMAIL_FROM=onboarding@resend.dev` and `EMAIL_REDIRECT_TO` for **Preview** in Vercel (ADR-0022 §2) |
| 2 | **Domain for production e-mail** | Without a verified domain, production sends no e-mail to customers or the office | Buy a domain, verify it in Resend (DNS records), set `RESEND_API_KEY` and `EMAIL_FROM` (e.g. `pedidos@<domain>`) for **Production**. If the app moves to that domain, update `APP_URL` and the Supabase Auth URLs |
| 3 | **Production administrator** | Production has no users (verified empty 2026-12-07) | Create it yourself with the command in OPERATIONS.md §2 (explicit `.env.hosted-production`) |
| 4 | **Paid plans before real customers** | Vercel Hobby is for non-commercial use. Supabase free projects pause after inactivity and have no daily backups | Move production to Vercel Pro and Supabase Pro before go-live (OPERATIONS.md §6) |
| 5 | **Milestone 5 approval** | M5 was merged to `main` on request (2026-12-07, PR #11); the milestone closes with the owner's approval | Review production and staging and approve M5 |

## 2. Waiting for the manufacturer (ADR-0019, MILESTONE.md)

Do not implement until confirmed.

| # | Question | Blocks |
|---|---|---|
| 1 | Price basis for variable-weight products: ordered quantity, delivered quantity or actual weight? | Valued delivery-note amounts (FEATURES: PENDING CONFIRMATION) |
| 2 | Which products are by weight, which are packages with a nominal weight, and which are fixed units? | Catalog set-up with real products |
| 3 | Permitted weight tolerance? | Tolerance rules (not planned until requested) |
| 4 | Should customers see delivered quantities, weights and amounts? | Customers viewing their delivery notes |
| 5 | Recargo de equivalencia: needed, for whom, which rates? | Recargo support (not modelled, ADR-0018 §2) |
| 6 | Legal and sanitary data required on delivery notes | Delivery-note content |
| 7 | Wholesale prices shown with or without VAT? | Default price display mode |
| 8 | Delivery notes valued or non-valued by default? | Default in `/admin/ajustes` |

## 3. Technical work still open in Milestone 5

| # | Item | Notes |
|---|---|---|
| 1 | **Password reset** | Planned for M5 (ADR-0015). Customers must reach their own inbox, so it needs item 1.2 (domain). Until then the office cannot reset a password from the app. Decide whether an admin-assisted reset is wanted meanwhile |
| 2 | **E-mail verification** | ADR-0015 deferred it to M5; admin approval is the gate today. Decide together with password reset |
| 3 | **Supabase Auth URLs** | Hosted projects still use `site_url` = localhost. Matters only once Supabase sends auth e-mails (password reset). Set them to each environment's `APP_URL` then |
| 4 | **Abuse protection** | No rate limit on the public registration form or sign-in beyond Supabase Auth's own limits. Options: Vercel Firewall rules / BotID or CAPTCHA |
| 5 | **Script Content-Security-Policy** | Current CSP does not restrict scripts (nonces conflict with partial prerendering). Revisit with Next.js support for nonces under PPR. The inline theme script (ADR-0026) then needs its hash in `script-src` |
| 6 | **PWA evaluation** | Listed in ROADMAP M5; not evaluated yet. Decide whether "add to home screen" is wanted for the MVP |
| 7 | **Uptime monitor and backups** | Point a monitor at `/salud`; take a manual backup before each production migration and do one restore test (OPERATIONS.md §6) |
| 8 | **Photos on staging** | The local demo has them. To add them to the staging demo: `--images-only --staging` (OPERATIONS.md §7). It writes to staging storage (about 0.5 MB) |
| 9 | **Smaller admin uploads (optional)** | Uploads are stored as sent (up to 4 MB). Converting them to WebP or AVIF on upload would make each first view lighter. Needs an image library on the server and, for AVIF, the buckets' allowed types (ADR-0027) |
| 10 | **Shared image cache (optional)** | `'use cache: remote'` would download each image from the bucket once for everyone, not once per browser. Check Vercel's cost and entry size limits first (ADR-0027) |
| 11 | **Staging URL on a custom domain** | Today `b2b-vdani-staging.vercel.app` follows the `staging` branch (OPERATIONS.md §1). When a domain is bought, consider `staging.<domain>`; any change is made in Vercel → Domains |
| 12 | **Option: switch tours off** | Every signed-in screen has a tour that starts on its first visit (ADR-0030). If users find it too much, add a «no mostrar más recorridos» choice; the replay button would stay |
| 13 | **Statistics, next steps (ADR-0031)** | Delivered amounts from delivery notes once the pricing basis for variable weight is confirmed (MILESTONE pending question 1); small charts on the customer and product detail screens; amounts per route; CSV export |

## 4. Accepted risks to re-check

| Item | Re-check when |
|---|---|
| `esbuild` ≤ 0.24.2 advisory through `drizzle-kit` (dev only, GHSA-67mh-4wv8-2f99) | `drizzle-kit` updates its loader |

## 5. Planned after the MVP core, not yet scheduled

| Item | Notes |
|---|---|
| User manual (per screen, view and download as PDF) | FEATURES "NOT STARTED"; reuses `PAGE_HELP` (ADR-0021) |
