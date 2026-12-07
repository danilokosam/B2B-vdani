# ADR-0033: Smoke checks run on each push to `staging`

- **Status:** Accepted (product owner asked for the fix, 2026-12-07)
- **Date:** 2026-12-07
- **Refines:** ADR-0023 §3 (when the smoke checks run)

## Context
ADR-0023 ran `.github/workflows/smoke.yml` on `deployment_status`, after
each successful Vercel Preview deployment. The workflow **never ran**:
- this Vercel project reports each deployment only as a GitHub commit
  status (context `Vercel`) and creates no GitHub deployments, so
  `deployment_status` never fires;
- production (`main`) and staging (`staging`) deploy the **same commit**,
  so a commit status alone does not say which deployment finished.

Checked on 2026-12-07: no runs of the workflow, no GitHub deployments in
the repository, and two pairs of `Vercel` statuses (pending, success) on
each merge commit, one per deployment.

## Decision
1. The workflow runs on **push to `staging`** (and by hand with
   `workflow_dispatch` and a URL).
2. Before checking, it **waits for the staging deployment of that commit**:
   - it notes the `Vercel` statuses already on the commit (production's,
     since `staging` is only updated after `main` is green, OPERATIONS.md §1);
   - it waits for a new one: `success` goes on, `failure` or `error` fails
     the job with the reason; nothing after 20 minutes fails it too;
   - then it waits 20 s for the stable domain to move to the new
     deployment.
3. It checks the stable URL `https://b2b-vdani-staging.vercel.app` with
   `pnpm smoke` (GET only, nothing written, unchanged).
4. `/salud` keeps saying nothing about the version (ADR-0023 §2): exposing
   the commit was considered to tell builds apart and rejected.
5. Permissions: `contents: read` and `statuses: read` only.
6. Previews of other branches are no longer smoke-checked automatically:
   their changes are covered by CI before merging, and staging is what the
   client sees.

## Consequences
- Every update of staging is followed by its smoke checks, and a failed
  staging deployment shows up as a failed workflow.
- If `staging` is pushed while production is still deploying the same
  commit, the first new status may be production's; the checks then run
  against the previous staging build. The documented order (merge, wait
  for `main` to be green, then push `staging`) avoids it.
- If Vercel ever creates GitHub deployments, nothing changes here.
