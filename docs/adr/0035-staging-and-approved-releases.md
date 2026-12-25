# ADR-0035: A staging copy, and production changes only after an approval

- **Status**: accepted (owner, 2026-12-25, O768)
- **Date**: 2026-12-25

## Context

Every merge to `main` changes production within minutes: CI passes, the migration runs, and Vercel puts the new
web app and API live. There is no other copy of the app, so a change is first seen running on the live site.
The repo has one maintainer and several coding agents. The owner asked for a staging environment and for a manual
approval in front of production, for web, API and mobile (2026-12-25).

## Decision

1. `main` stays the only long-lived branch. A merge that passes CI is deployed to staging automatically.
2. Production changes only through the `Release` workflow, started by hand for one commit on `main` and approved
   by the owner through the GitHub environment `production`. One approval covers migration, API and web, in that order.
3. One reusable workflow deploys both environments, so a staging deploy rehearses the production deploy.
4. Vercel's automatic Git deployments are off for all branches. The workflow starts deployments for an exact commit.
   Vercel's Deployment Checks still require `CI OK`.
5. Staging is a separate Neon project and two separate Vercel projects, defined by the same OpenTofu files with their
   own state. It holds seeded, made-up data only, sends no email and no error reports, and uses Cloudflare's test keys.
6. Infrastructure changes and mobile releases are started by hand and need the same approval.
7. A migration must work with the version that is live. Columns and tables are removed one release after the last
   code that uses them.

This replaces decision 3 of ADR-0023 (migrations run from CI on `main`).

## Consequences

- Easier: a change is seen on staging before coaches meet it, and flows with email codes can be tested without a mailbox.
- Harder: going live needs a person. A release bundles several merges, so an unwanted one must be reverted first.
- A staging deploy and a release each use two of the daily deployments, so staging stops early enough to leave room for a release.
- A rollback puts older code live, never an older database.
- Revisit when: the repo becomes private, a second maintainer joins, the Vercel plan changes, or the first mobile release is planned.
