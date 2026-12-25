# Pilot go-live — free PaaS path (worker stripped)

Use this when you cannot get an Oracle VM and want **$0** hosting for a short
pilot. Full VM checklist remains in [`pilot-go-live.md`](./pilot-go-live.md).

Infrastructure is code under [`infra/paas/`](../infra/paas/) (OpenTofu: Neon,
Vercel web and Vercel API). Read that README for apply details.

## Tradeoffs (accepted)

- No `apps/worker` / pg-boss / queue-db → no nightly check-in roll, attention
  refresh, ranking refresh, or cleanup.
- Completing a check-in still schedules the next DUE row (request-path).
- `AI_MODE=fallback` only (template meal names).

## 1. Accounts

- [ ] Neon, Vercel (GitHub app)
- [ ] OpenTofu ≥ 1.6; `NEON_API_KEY` + `VERCEL_API_TOKEN` in the shell

## 2. Apply IaC

```bash
cd infra/paas
cp terraform.tfvars.example terraform.tfvars   # set neon_org_id + github_repo
tofu init && tofu apply
```

Find `neon_org_id` in Neon Console → your org → **Settings** → **General**
(Organization ID looks like `org-…`). Neon requires this for API project creation.

- [ ] API secrets in the GitHub environment `production-infra` (limited to `main`), applied by `.github/workflows/infra-paas.yml` (see the `infra/paas` README): `API_JWT_ACCESS_SECRET`, `API_OTP_PEPPER`, `RESEND_API_KEY`, `TURNSTILE_SECRET_KEY`; `TURNSTILE_SITE_KEY` as a variable; `EMAIL_FROM` as a variable (`GymOS <onboarding@khubaibqaiesr.com>`, a verified domain, never `resend.dev`)
- [ ] Set the `PAAS_API_ORIGIN` variable to the Vercel API origin; `API_ORIGIN` on the web project follows it

## 3. GitHub

Repo → Settings → Environments → `production`, limited to `main`, with the owner as required reviewer. A release refuses to start
without a reviewer. How a release works: [`runbooks/release.md`](runbooks/release.md).

| Kind     | Name                   | Value                                                        |
| -------- | ---------------------- | ------------------------------------------------------------ |
| Secret   | `DATABASE_URL`         | Neon **direct** URL (`tofu output -raw database_url_direct`) |
| Secret   | `VERCEL_TOKEN_API`     | Vercel token limited to the project `gymos-api`              |
| Secret   | `VERCEL_TOKEN_WEB`     | Vercel token limited to the project `gymos-pilot`            |
| Variable | `PILOT_DEPLOY_ENABLED` | `false` (keep VM deploy off)                                 |

## 4. Data + smoke

```bash
DATABASE_URL=<direct> pnpm db:migrate
DATABASE_URL=<direct> PILOT_COACH_PASSWORD=<your own, 12+ characters> pnpm db:seed  # required, no default
```

- [ ] Open the Vercel URL → sign in as `coach@pilot.local` (seed password)
- [ ] Create client → generate draft plan → publish → complete a check-in

## 5. Leaving this path

When you get a VM (Oracle / Hetzner): follow [`pilot-go-live.md`](./pilot-go-live.md),
set `PILOT_DEPLOY_ENABLED=true`, start no more releases, and tear
down or idle the Vercel free services.
