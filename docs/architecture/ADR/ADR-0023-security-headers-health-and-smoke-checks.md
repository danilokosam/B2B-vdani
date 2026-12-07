# ADR-0023: Security headers, health check and smoke checks

- **Status:** Accepted (Milestone 5 review, 2026-12-07; subject to the product owner's M5 review)
- **Date:** 2026-12-07
- **Refines:** ADR-0018 §4 (staging, no production data in tests), ADR-0022

## Context
Milestone 5 requires a security review before production and non-destructive
checks of staging after each deploy. The app sent no security headers and had
no endpoint a monitor could call. On the same day an E2E run reached the
production database: `pnpm start` auto-loads `.env.production.local`, where
hosted values had been stored.

## Decision
1. **Headers on every response** (`src/shared/config/security-headers.ts`):
   - a Content-Security-Policy with `frame-ancestors 'none'`,
     `object-src 'none'`, `base-uri 'self'` and `form-action 'self'`;
   - `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`,
     `Referrer-Policy: strict-origin-when-cross-origin`;
   - a restrictive `Permissions-Policy` and HSTS (two years).

   The CSP does **not** restrict scripts. A nonce-based `script-src` makes
   every page dynamic, which conflicts with partial prerendering
   (`cacheComponents`). Recorded as pending.
2. **Public health check `GET /salud`:**
   - answers `ok` / `unavailable` after a bounded `select 1`;
   - never cached;
   - says nothing else: no version, no error details.
3. **Smoke checks are GET-only and target staging:**
   - `pnpm smoke <url>` checks the public pages, `/salud`, the sign-in
     redirect of an admin page, and the headers;
   - `.github/workflows/smoke.yml` runs them after each successful Vercel
     **Preview** deployment;
   - production is checked by hand with the same command; it only reads.
4. **Hosted secrets never live in files Next.js loads automatically:**
   - they are kept in `.env.hosted-staging` / `.env.hosted-production`;
   - scripts load them explicitly with `node --env-file=…`;
   - the Playwright config refuses to start unless `DATABASE_URL` and
     `SUPABASE_URL` (as `pnpm start` would see them) are loopback.

## Consequences
- **Headers:** clickjacking, MIME sniffing and form or `<base>` hijacking are
  blocked; script injection still relies on React's escaping.
- **Monitoring:** monitors and smoke checks can see whether the database is
  reachable without signing in.
- **Test isolation:** a hosted env file can no longer send tests to a hosted
  database by accident.

## Alternatives considered
- **Nonce-based strict CSP now:** rejected. It would turn every page dynamic
  and lose partial prerendering.
- **Smoke checks with Playwright against staging (`E2E_BASE_URL`):**
  rejected. The E2E journeys create data; smoke checks must not write.
- **Smoke checks on production after every deploy:** not automated. Manual
  only, to keep the "staging only" acceptance criterion.
