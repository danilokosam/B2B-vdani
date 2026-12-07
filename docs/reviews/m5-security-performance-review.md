# Milestone 5 — Security and performance review (2026-12-07)

Scope: M5 task 8. What was checked, what was fixed, and what is recorded as
pending ([PENDINGS.md](../../PENDINGS.md)).

## Fixed in this review

| Finding | Fix |
|---|---|
| No security headers on pages | `src/shared/config/security-headers.ts`, applied to every response in `next.config.ts`. CSP restricts framing, plugins, `<base>` and form targets; plus `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, HSTS. Unit + E2E tests; smoke checks verify them after each staging deploy |
| No health endpoint for monitors | `GET /salud` (database ping, no details, `no-store`) |
| Hosted env file auto-loaded by `pnpm start`. The E2E run on 2026-12-07 reached the production database | Files renamed to `.env.hosted-*`. The Playwright config refuses non-local databases. Production test data removed and verified empty (OPERATIONS.md §2) |

## Checked, no change needed

- **RLS and grants:** compared local and staging with read-only catalog
  queries; they are identical.
  - RLS is enabled on every `public` table.
  - `anon` has no table privileges.
  - `authenticated` has only the grants the policies expect;
    `notification_log` is `SELECT` only.
  - `document_counters` has no grants and no policies by design. It is
    reached only through `app.next_document_number()`.
  - All `SECURITY DEFINER` functions set `search_path = ''`, and `anon`
    cannot execute them.
- **Data API:** `public` is not exposed (`supabase config push`); public
  sign-up is disabled.
- **Secrets:**
  - everything is server-only; no `NEXT_PUBLIC_*`;
  - the Resend key is used only in the server adapter;
  - provider responses are reduced to stable codes;
  - logs carry event names only.
- **Authorization:** every admin page redirects visitors without a session to
  `/acceso` (also verified on the Preview deployment). Use cases authorize
  independently of pages.
- **Dependencies:**
  - `pnpm audit --prod`: no known vulnerabilities.
  - `pnpm audit` (dev included): one moderate advisory, `esbuild` ≤ 0.24.2
    (GHSA-67mh-4wv8-2f99), reached only through `drizzle-kit`. It affects
    esbuild's development server, which the project does not run. Accepted;
    revisit when `drizzle-kit` updates.

## Recorded as pending

- **Script CSP:** a nonce-based `script-src` would make every page dynamic,
  which conflicts with partial prerendering. Today's main XSS defences:
  - React escapes all output;
  - no user HTML is rendered;
  - e-mail templates escape their data.
- **Abuse protection:** nothing limits the rate of the public registration
  form (it creates accounts through the Auth admin API) or of sign-in
  attempts beyond Supabase Auth's own limits.
  - Options: Vercel Firewall rate-limit rules or BotID, or a CAPTCHA
    (ADR-0015 future considerations).
- **Lighthouse:** not run in this session (the tool could not be downloaded
  here). To run it, start the production build locally
  (`pnpm build && pnpm start --port 3100`), then
  `npx lighthouse http://127.0.0.1:3100/acceso --view`.
  - Also run it on the catalog and cart pages while signed in as a demo
    customer on staging.
- **Free plans:** backups and pausing (OPERATIONS.md §6).
