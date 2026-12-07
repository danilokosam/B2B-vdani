# OPERATIONS.md — Running the hosted environments

How staging and production are set up, deployed and looked after. Decisions:
ADR-0018 §4 (environments), ADR-0022 (e-mail and hosted environments).
Open items: [PENDINGS.md](PENDINGS.md).

## 1. Environments

| | Local | Staging | Production |
|---|---|---|---|
| App | `pnpm dev` (http://localhost:3000) | https://b2b-vdani-staging.vercel.app (branch `staging`); every other pushed branch also gets its own Preview URL with the same variables | Vercel **Production** (branch `main`), https://b2b-vdani.vercel.app |
| Database | Local Supabase in Docker (ports 553xx) | Supabase `b2b-vdani-staging` (`qbtnsxsammdgwsbfnmwu`) | Supabase `b2b-vdani-production` (`rsifhfnohhxbolhbvjrt`) |
| Region / plan | — | `eu-central-1`, free plan, org DEVDANI2 | same |
| Data | Demo seed or tests | Demo profile only (fictitious) | Real customers only; never copied elsewhere |
| E-mail | Not sent (logged as «No enviado») | Not sent until `RESEND_API_KEY` + `EMAIL_FROM` are set; then redirected with `EMAIL_REDIRECT_TO` | Not sent until a domain is verified in Resend |

Vercel project: `b2b-vdani` (team `daniel-duartes-projects-74bb858f`).

**Stable staging URL (decided 2026-12-07, can be changed):**
- `b2b-vdani-staging.vercel.app` is a project domain assigned to the Git
  branch `staging`. It always serves the latest deployment of that branch,
  built with the Preview (staging) variables.
- The `staging` branch only follows `main`; nobody commits to it directly.
  After a merge to `main`: `git push origin main:staging` (fast-forward).
- To show a feature branch on the stable URL before merging, push it to
  `staging` (`git push --force-with-lease origin <branch>:staging`), then
  reset it to `main` afterwards.
- **To change it:** Vercel → Project → Settings → Domains, edit the domain's
  Git branch. A custom domain, e.g. `staging.<domain>` once a domain is
  bought, is added there the same way. Or remove the domain and use the
  per-branch Preview URLs only.

## 2. Configuration and secrets

All configuration is server-only (no `NEXT_PUBLIC_*`). Variables per
environment are set in Vercel (Production / Preview) and validated at start
(`src/shared/config/env.schema.ts`):

| Variable | Notes |
|---|---|
| `APP_URL` | Public URL, used in e-mail links. https required in production |
| `DATABASE_URL` | Transaction pooler, port 6543 |
| `DATABASE_POOL_MAX` | `1` on Vercel (one connection per serverless instance) |
| `BUSINESS_TIMEZONE` | `Europe/Madrid` |
| `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` | The secret key must be the **revealed** one (`supabase projects api-keys --reveal`) |
| `RESEND_API_KEY`, `EMAIL_FROM` | Optional. Both needed to send |
| `EMAIL_REDIRECT_TO` | Staging only. **Never** in production |

On the developer machine, hosted values live in the git-ignored
`.env.hosted-staging` and `.env.hosted-production`.

> **Never** name them `.env.production*` and never put hosted values in
> `.env.local`. `pnpm start` (production mode) and every script that calls
> `loadEnvConfig` load those files automatically. On 2026-12-07 this sent an
> E2E run to the production database; the test data was removed the same day.
> The Playwright config now refuses non-local databases.

To run a script against a hosted environment, load its file explicitly (it
takes precedence over `.env.local`):

```bash
node --env-file=.env.hosted-production node_modules/tsx/dist/cli.mjs \
  --conditions=react-server scripts/create-admin.ts --email <email> --name "<full name>"
```

`ADMIN_PASSWORD` must be set in the same shell. Only the product owner
creates production administrators.

**Secrets rotation** (after a leak, a team change, or yearly):
1. Database password: Supabase dashboard → Database → reset password; update
   `DATABASE_URL` in Vercel and in the local hosted file.
2. API keys: create a new secret key in Supabase (API keys), update
   `SUPABASE_SECRET_KEY` in Vercel, redeploy, then delete the old key.
3. Resend key: create a new key, update `RESEND_API_KEY`, redeploy, revoke the old one.
4. Redeploy so running instances pick up the new values, then run the smoke
   checks.

## 3. Deploying

The functions run in Frankfurt (`fra1`, `vercel.json`), the same region as
both Supabase projects (`eu-central-1`). Keep them together: each page makes
several sequential database queries, and a distant region multiplies their
latency (ADR-0028).

1. Work on a branch; push it. Vercel builds a Preview deployment with the
   staging variables.
2. Open a pull request to `main`. CI (quality, integration, E2E) must be green.
3. **Migrations first:** apply new migrations to staging, then to production,
   **before** merging code that needs them (see §4).
4. Merge with a merge commit. Vercel deploys `main` to production.
   When every check on `main` is green, update staging:
   `git push origin main:staging`. The **Smoke checks (staging)** workflow
   starts on that push, waits for Vercel to deploy staging and checks
   `https://b2b-vdani-staging.vercel.app`; a failed staging deployment
   fails the workflow too (ADR-0033).
5. Check production by hand: `pnpm smoke https://b2b-vdani.vercel.app` (GET
   requests only, nothing is written).

Rollback: in Vercel, promote the previous production deployment (Instant
Rollback). Migrations are additive; never roll back a migration by hand
without a backup.

## 4. Database migrations

Migrations live in `supabase/migrations` (drizzle-kit generated + hand-written
`rls_*.sql`). With the CLI linked to the target project:

```bash
supabase link --project-ref <ref>
SUPABASE_DB_PASSWORD=… supabase db push --remote --dry-run   # review the list
SUPABASE_DB_PASSWORD=… supabase db push --remote             # apply
```

Always staging first, then production. The CLI is normally linked to staging;
check `supabase/.temp/project-ref` before pushing. New projects also need
`supabase config push` and `supabase seed buckets --remote` (ADR-0022).

## 5. Monitoring and health

- `GET /salud` answers `{"status":"ok"}` (200) or `{"status":"unavailable"}`
  (503) when the database cannot be reached. Point an uptime monitor at it.
- `/admin/correos` shows every e-mail and its result; the admin home warns
  when e-mails failed.
- Logs: Vercel → project → Logs. Logs carry event names and codes, never
  customer personal data.

## 6. Backups and plans

- **Free plan limits:**
  - Supabase pauses free projects after about a week without activity;
  - free projects have no point-in-time recovery or downloadable daily
    backups.
- **Before real customers use production:**
  - move production to Supabase Pro (daily backups);
  - move production to Vercel Pro: the Hobby plan is for non-commercial use.
- **Manual backup:** until then, take one before every production migration:

  ```bash
  supabase db dump --db-url "$DATABASE_URL" -f backup-$(date +%F).sql          # schema
  supabase db dump --db-url "$DATABASE_URL" --data-only -f data-$(date +%F).sql
  ```

  - Use the session pooler or direct connection URL for dumps.
  - Store dumps encrypted, outside the repository. They contain personal data.
- **Restore test:** restore a dump into a local Supabase at least once before
  going live.

## 7. Demo profile on staging

`pnpm demo:seed` fills an empty database with the fictitious business. It
runs against the local Supabase, or against staging with `--staging`, and
only when both URLs point at the staging project. It sends no e-mails. It
refuses a database that already has customers.

```bash
node --env-file=.env.hosted-staging node_modules/tsx/dist/cli.mjs \
  --conditions=react-server scripts/seed-demo.ts --staging
```

The demo products get one photo each (`scripts/demo-images`, ADR-0027). To
add them to a demo created before the photos existed, append
`--images-only`. It only adds a photo to products that have none, and
changes nothing else.

## 8. Incident checklist

1. **Assess:**
   - Run `pnpm smoke <url>` and open `/salud`.
   - Check Vercel status, Supabase status and the project's logs.
2. **App broken after a deploy:** Instant Rollback in Vercel, then fix it on
   a branch.
3. **Database unreachable:**
   - Check whether the Supabase project is paused (free plan) and restore it
     from the dashboard.
   - Check connection limits (pooler).
4. **E-mails failing:**
   - Open `/admin/correos` and read the explanation shown for each failure.
   - Check the Resend dashboard and the key.
   - Retry the failed e-mails once it is fixed.
5. **Suspected leak of a secret:** rotate it (§2) at once, then review the
   logs.
6. **Wrong data written to an environment:**
   - Stop the writer.
   - Inventory the data with read-only queries.
   - Clean it up in one transaction that aborts on any unexpected row.
   - Record what happened.
7. **Personal data incident:** inform the product owner the same day. GDPR may
   require notifying the authority within 72 hours.
