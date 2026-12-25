# PaaS pilot infra (stripped worker) — change hosting from git

This path runs **web + API only** on free tiers so you can pilot without a VM.
Nightly worker jobs (check-in roll, attention, ranking refresh, cleanup) and the
local LLM are off. Product core (login, clients, plans, check-in complete) stays.

| Piece                   | Where                    | Defined in             |
| ----------------------- | ------------------------ | ---------------------- |
| Postgres                | Neon free                | OpenTofu (`neon.tf`)   |
| Web (Next.js)           | Vercel free              | OpenTofu (`vercel.tf`) |
| API (Hono)              | Vercel free              | OpenTofu (`vercel.tf`) |
| Media                   | Cloudflare R2 (optional) | unchanged / manual     |
| Worker / queue-db / LLM | **not deployed**         | —                      |

The Oracle/Hetzner VM stack under `infra/vm/` remains available; flip back when
you want always-on jobs again.

## Prerequisites

1. Accounts: Neon, Vercel (GitHub app installed).
2. CLI: [OpenTofu](https://opentofu.org/) `>= 1.6` (Terraform `>= 1.6` also works).
3. API tokens in your shell (never commit):

```bash
export NEON_API_KEY=...
export VERCEL_API_TOKEN=...
# export VERCEL_TEAM_ID=...   # if the Vercel project lives on a team
```

## One-time apply

```bash
cd infra/paas
cp terraform.tfvars.example terraform.tfvars
# edit: neon_org_id (required), github_repo, neon_region_id, api_origin (required)
# neon_org_id: Neon Console → org switcher → Settings → General → Organization ID

tofu init
tofu plan
tofu apply
```

Then:

1. Migrate + seed (direct URL, from repo root). Seed needs `PILOT_COACH_PASSWORD`
   (≥12 chars) in the env you run seed with:

```bash
export DATABASE_URL="$(cd infra/paas && tofu output -raw database_url_direct)"
pnpm db:migrate && pnpm db:seed
```

2. Open the Vercel deployment → sign in as `coach@pilot.local` with the seed password.

## Day-2 changes (all from git)

| Change                                                        | Edit                                                            |
| ------------------------------------------------------------- | --------------------------------------------------------------- |
| Neon CU                                                       | `neon.tf` / `terraform.tfvars` → `tofu apply`                   |
| Delete/replace Neon project (also a new region or PG version) | first remove `prevent_destroy` in `neon.tf`, in its own PR      |
| Vercel build/root/API_ORIGIN                                  | `vercel.tf` / `variables.tf` → `tofu apply`                     |
| API env, region                                               | `vercel.tf` / `variables.tf` → `tofu apply`                     |
| Re-enable worker later                                        | abandon this path; use `infra/vm/` + set `PILOT_DEPLOY_ENABLED` |

## Database time limits

Migration `0023_time_limits` sets three limits on the role that runs it: 5 seconds waiting for a
lock, 20 seconds for a statement, 15 seconds for an idle transaction. A role setting is how
[Neon's pooler](https://neon.com/docs/connect/connection-pooling) takes them, and it reaches a
pooled connection when that connection is next opened. `pnpm db:migrate` asks for a connection
without them, which the pooler refuses, so it needs the direct URL (a host without `-pooler`).
Error code `08P01` from `pnpm db:migrate` means that the address is the pooled one.

The API must sign in as the role that migrates, or the limits don't reach it. To check, run this in
the Neon SQL editor while the app is open; no secret is shown:

```sql
-- the role that migrates owns the tables
SELECT DISTINCT tableowner FROM pg_tables WHERE schemaname = 'public';
-- the role the API uses is connected now; this session is left out
SELECT usename, count(*) FROM pg_stat_activity
WHERE datname = 'gymos' AND pid <> pg_backend_pid() GROUP BY 1;
-- after the migration: the role that has the limits
SELECT rolname, rolconfig FROM pg_roles WHERE rolconfig IS NOT NULL;
```

The first two must name the same role. No row from the second means that the API was not connected:
open the app, load a page and run it again.

To take a limit away, signed in as that role: `ALTER ROLE CURRENT_USER RESET statement_timeout;`
(or `lock_timeout`, or `idle_in_transaction_session_timeout`).

## GitHub Actions

`.github/workflows/release.yml` is the only way code goes live ([ADR-0035](../../docs/adr/0035-staging-and-approved-releases.md)).
It is started by hand, waits for the owner's approval, and then calls `deploy-paas.yml`: migrations, API, web, check.
A push deploys nothing (`git.deploymentEnabled` is `false` in both `vercel.json` files). Steps, rollback and problems:
[`docs/runbooks/release.md`](../../docs/runbooks/release.md). Keep `PILOT_DEPLOY_ENABLED` (VM) **false** while on PaaS
so the two paths do not fight.

## Tradeoffs (intentional)

- No overdue auto-alerts / ranking learning until a VM worker returns.
- `AI_MODE=fallback` only (no local Qwen).

## Deploy from CI only (ADR-0016)

`.github/workflows/infra-paas.yml` is the only way this stack is planned and applied. PRs run the format, validity and script checks;
merging to `main` runs `tofu plan` (summary on the run). Applying needs either the repo variable `PAAS_IAC_AUTO_APPLY=true` or a manual run with `apply=true` after you have read the plan (then it smoke-tests the Vercel API).
State is on Cloudflare R2 (the `demo-infra` bucket, own key `gymos/paas`), encrypted client-side. `scripts/infra/paas-import.sh`
adopts the Neon and Vercel web resources that were first created from a laptop. Nothing runs locally.

The infra jobs use their own GitHub environment, `production-infra`, limited to `main`. A run started from another branch stops at `Plan`.
Production secrets go into an environment limited to `main`, never into the repo-wide list.

One-time GitHub setup. Create the environment and its branch rule before the first run, because GitHub
[creates a missing environment without rules](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments):

- Settings → Environments → `production-infra` → Deployment branches and tags → Selected branches and tags → `main`
- secrets in `production-infra`: `NEON_API_KEY`, `VERCEL_API_TOKEN`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `GYMOS_STATE_PASSPHRASE` (>= 16 chars, letters and digits only)
- secrets in `production-infra`: `API_JWT_ACCESS_SECRET` (>= 32 chars), `API_OTP_PEPPER`, `RESEND_API_KEY`, `TURNSTILE_SECRET_KEY`
- optional secret in `production-infra`: `POSTHOG_PROJECT_TOKEN` (unset leaves the setting off the API project)
- repo variables (Settings → Secrets and variables → Actions): `CLOUDFLARE_ACCOUNT_ID`, `NEON_ORG_ID`, `EMAIL_FROM`, `TURNSTILE_SITE_KEY`, `PAAS_IAC_ENABLED=true`, `PAAS_API_ORIGIN`, `VERCEL_TEAM_ID` (team accounts only)

`GYMOS_STATE_PASSPHRASE` encrypts the state. `TF_STATE_PASSPHRASE` is the previous passphrase, used by OpenTofu's
[`fallback`](https://opentofu.org/docs/language/state/encryption/) to read state saved before the change. Both are required, and a run
fails without either, until the fallback is removed from `scripts/infra/tf-env.sh`.

Remove the fallback and `TF_STATE_PASSPHRASE` only after a run whose `Apply` job itself is green. A green run is not enough: `Apply` is
skipped when the plan shows no change, even with `apply=true`, and the state then keeps the previous passphrase. Once an apply has
started, don't go back to a `tf-env.sh` without `GYMOS_STATE_PASSPHRASE`: the state may already be saved with it.

The workflow only runs its checks until `PAAS_IAC_ENABLED=true`.

## Vercel API (ADR-0016)

See [`docs/adr/0016-vercel-api-hosting-and-cron-worker.md`](../../docs/adr/0016-vercel-api-hosting-and-cron-worker.md)
and [`docs/specs/vercel-api-hosting.md`](../../docs/specs/vercel-api-hosting.md). `ci.auto.tfvars` turns on
`manage_neon_test_branch` and `manage_vercel_api`. Other switches:

These switches are GitHub repository **variables**, passed to OpenTofu by the workflow:

| Repo variable                | Terraform variable      | Effect                                                                                           |
| ---------------------------- | ----------------------- | ------------------------------------------------------------------------------------------------ |
| `PAAS_API_USE_PRODUCTION_DB` | `api_use_production_db` | **Step 1.** Points the Vercel API at the production Neon branch. Acceptance pass goes read-only. |
| `PAAS_API_ORIGIN`            | `api_origin`            | Origin web proxies `/v1`, `/gate`, `/health` to. Required: unset fails the plan (ADR-0023).      |

Changing `PAAS_API_ORIGIN` needs the web app rebuilt (rewrites are read at build time): run the workflow with `apply=true redeploy_web=true`.

`web_domain` / `api_domain` stay Terraform variables (DNS CNAMEs live in the `demo-infra` repo). `WEB_ORIGIN` is the web
app's address: `web_domain`, or `api_web_origin` while `web_domain` is empty. Allow a new `web_domain` in the Turnstile widget before you set it.

The API project's variables (`DATABASE_URL`, `JWT_ACCESS_SECRET`, `OTP_PEPPER`, `RESEND_API_KEY`, `TURNSTILE_SECRET_KEY`, and the optional `POSTHOG_PROJECT_TOKEN`) come from the `production-infra` secrets above, and
`CRON_SECRET` is generated by OpenTofu. All are sensitive project variables; none are typed into the Vercel dashboard. The build copies
`infra/tenants/*.json` into `apps/api/tenants/` so `vercel.json` can bundle it without the "files outside the Root Directory" setting.

If the repo secret `PILOT_COACH_PASSWORD` exists, the smoke job also runs `scripts/infra/vercel-api-acceptance.sh`: login, create a client, both PDFs,
generate and publish a plan, complete a check-in, with timings. It writes data, so it is for the Neon test branch only: **delete that secret (and the PILOT_COACH_EMAIL variable) before
pointing the API at production (`api_use_production_db`)**.

The test-branch URL carries the production role's password, so it goes stale if that password is reset; recreate the branch then.
