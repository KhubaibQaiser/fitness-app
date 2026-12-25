# ADR-0023: Retire Render, and run migrations only after CI passes

- **Status**: Proposed
- **Date**: 2026-12-08

## Context

ADR-0016 moved the API from Render to Vercel and kept Render running until the cutover was stable. The API has served
production from Vercel for a long time, and the owner asked to remove Render. The repo still carried the Render
Blueprint (`render.yaml` at the root and in `infra/paas/`), a `RENDER=true` branch in the API's client-IP resolver,
the `render_api_url` Terraform variable that `api_origin` fell back to, and Render steps in the go-live docs.

The migration workflow (`deploy-paas.yml`) ran on every push to `main` in parallel with CI, so a commit that failed CI
could still migrate the production database. Vercel deploys from git outside this repo and did not wait for either.

## Decision

1. Remove Render from the repo: both Blueprints, the `RENDER` env var and its client-IP branch (the API now treats a
   Render host like any other Node host: socket address), Render steps in the docs and the README of `infra/paas`.
   `apps/api/Dockerfile` and the VM path stay: `deploy.yml` builds that image for the Oracle/Hetzner option.
2. Terraform: drop `render_api_url`; `api_origin` has no default and must be an `https://` origin, so a plan without
   `PAAS_API_ORIGIN` fails instead of pointing the web app at nothing. Edited only; nothing was planned or applied.
3. **Replaced by [ADR-0035](0035-staging-and-approved-releases.md) (2026-12-25): migrations run in an approved release.**
   Migrations: `ci.yml` calls `deploy-paas.yml` (now `workflow_call` plus `workflow_dispatch`) on `main` after the
   aggregate `CI OK` job passes. A running CI run on `main` is never cancelled, so a started migration finishes;
   GitHub keeps one pending run per concurrency group, so a waiting `main` run can be replaced by a newer push,
   whose migration then covers both commits.
4. CI: the single serial `quality` job is split into parallel jobs (format, lint, typecheck, test, OpenAPI drift, repo
   scripts, web build and Playwright smoke, audit) that share one setup action with the pnpm store cache. Every gate is
   kept. `CI OK` needs all jobs and is the check to require. Lint, typecheck and test restore the Turbo cache with
   `actions/cache`; on `main` `TURBO_FORCE=true` re-runs everything, so `main` never trusts a cached result. For a
   cache hit to be safe, each cached task's hash must cover its dependencies: `lint` depends on `^lint`, and
   `typecheck` and `test` on a `transit` task (`dependsOn: ["^transit"]`), so a change in `packages/core` re-runs
   the typecheck and tests of every package that depends on it.
5. Not adopted: `turbo --affected` and strict env mode. `--affected` picks packages from the git diff, not from task
   inputs, so it would skip `@gymos/ui#test` when only its declared inputs outside the package change (tokens JSON, ADR-0019,
   `infra/tenants/pilot.json`, `packages/app/src`) and would miss root config changes; the Turbo cache already skips
   work whose real inputs did not change. Strict env mode needs every env var each task reads declared first; an
   undeclared one would be stripped and fail only in CI. Env set in `ci.yml` is covered instead by putting the
   workflow file's hash in the cache key.

## Consequences

- Shutting down the live Render service, and removing Render state from Terraform if any exists, stay with the owner.
- Branch protection must require `CI OK` in place of the old `Format · lint · typecheck · test` check.
- **Changed by ADR-0035: the only required check is `CI OK`, because a release runs the migration before it deploys.**
  For app deploys to wait for CI and the migration, both Vercel projects need Deployment Checks requiring `CI OK` and
  `Migrate / Migrate Neon (PaaS pilot)`. Until then Vercel can promote a deploy before the migration runs, and the
  migration now starts later than before (after CI), so a schema change must work with the app version already
  serving until the migration lands.
- Docs-only commits now run the migration job too (it was skipped by `paths-ignore`); with no new migration it is a
  no-op.
- Each job installs on its own; the pnpm store cache keeps that to the link step.
- The Turbo cache only grows: each run restores the previous `.turbo/cache`, adds to it and saves a new entry.
  GitHub evicts the oldest caches past the repository's 10 GB limit, which can push out the pnpm, Next and Playwright
  caches; revisit with a pruning step or a size cap if that shows up.
- `migrate` passes secrets with `secrets: inherit` so `DATABASE_URL` reaches the called workflow whether it is a
  repository or a `production` environment secret; narrow it once that is known.
- Revisit `--affected` if the Turbo cache stops paying off, and strict env mode once task env vars are audited.
