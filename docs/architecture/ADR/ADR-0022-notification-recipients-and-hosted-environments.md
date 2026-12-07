# ADR-0022: Notification recipients, sending without a domain, and hosted environments

- **Status:** Accepted (product owner, 2026-12-07; Milestone 5)
- **Date:** 2026-12-07
- **Refines:** ADR-0011 (notifications), ADR-0018 §4 (staging)

## Context
Milestone 5 adds e-mail notifications and the hosted environments. On
2026-12-07 the product owner:
- approved the proposed list of e-mails;
- has no domain yet, so Resend cannot send to customers from a verified
  address;
- has a Vercel account;
- chose to create both Supabase projects in the "DEVDANI2" organization on
  the free plan, pausing another of their projects to stay within the free
  limit of two active projects.

They asked that all of this be written down so it can change later, for
example once a domain is bought.

## Decision

### 1. Who gets which e-mail
| Moment | Customer (account e-mail) | Office (company e-mail in `/admin/ajustes`) |
|---|---|---|
| Registration sent | "We received your request" | "New request from …" |
| Account approved | "Your account is active" | — |
| Account rejected | "Request not approved", with the reason | — |
| Order placed | "We received your order …" | "New order …" |
| Order confirmed by the office | "Order confirmed" | — |
| Order cancelled by the office | "Order cancelled", with the reason | — |
| Order out for delivery | "Your order is on its way" | — |

- **No e-mail** for the customer's own cancellation (they just did it) or
  for preparation steps. Delivered orders and delivery notes are not
  e-mailed yet.
- If the company e-mail is empty, office e-mails are recorded as skipped.
- **To change the list:** edit the customers and orders notifiers and the
  templates in the `notifications` module, then update this table.

### 2. Sending without a domain
- `RESEND_API_KEY` not set: nothing is sent. Each notification is recorded
  as skipped, so local development and CI never send e-mail.
- `EMAIL_REDIRECT_TO` set (staging): every e-mail goes to that single
  address, with the original recipient stated at the top.
  - This works with Resend's test sender (`onboarding@resend.dev`), which
    only delivers to the Resend account owner's address.
  - Staging holds fictitious data only.
- **Production** must not set `EMAIL_REDIRECT_TO`. Until a verified domain
  exists, production keeps `RESEND_API_KEY` unset, so e-mails are recorded
  but not sent.
- **When a domain is bought:**
  1. verify it in Resend (DNS records);
  2. set `EMAIL_FROM` (e.g. `pedidos@<dominio>`) and `RESEND_API_KEY` in the
     production variables;
  3. redeploy.
  No code change is needed.

### 3. Hosted environments
| | Staging | Production |
|---|---|---|
| Supabase project | `b2b-vdani-staging` (`qbtnsxsammdgwsbfnmwu`) | `b2b-vdani-production`, created when a free slot is available |
| Organization / region | DEVDANI2 / `eu-central-1` (Frankfurt) | same |
| Vercel | Preview environment | Production (branch `main`) |
| Data | Fictitious only (demo profile) | Real customers; never copied elsewhere |

- **Secrets:**
  - database passwords and keys live only in each environment's variables
    and in the git-ignored `.env.hosted-staging` / `.env.hosted-production`
    on the developer machine. Never name them `.env.production*` or
    `.env.local`: Next.js and every script that calls `loadEnvConfig` load
    those automatically (`pnpm start` runs in production mode), which would
    point local runs, E2E tests included, at a hosted database. The
    Playwright config refuses to start unless the database is local;
  - keep a copy in a password manager.
- **Setup per project, in this order:**
  1. `supabase db push`, applying migrations to staging first;
  2. `supabase config push` (Data API without `public`, sign-up disabled,
     auth settings);
  3. `supabase seed buckets` (private `product-images`).
- **Database connection:** the application connects through the
  transaction pooler (port 6543, `prepare: false`) with
  `DATABASE_POOL_MAX=1` per serverless instance.

## Consequences
- E-mails can be tested end to end on staging before a domain exists.
  Customers receive nothing until production has a verified domain.
- The free plan pauses projects after a week without activity, and keeps no
  point-in-time backups. Before real customers use production, revisit the
  plan (Pro) and backups (OPERATIONS.md).

## Alternatives considered
- **Sending to customers from `onboarding@resend.dev`:** not possible;
  Resend only delivers it to the account owner.
- **One Supabase project with two schemas:** rejected, because ADR-0018
  requires fully separate environments.
