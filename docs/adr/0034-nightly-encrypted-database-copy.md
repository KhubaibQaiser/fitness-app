# ADR-0034: Nightly encrypted database copy on R2

- **Status**: Accepted (owner, 2026-12-24)
- **Date**: 2026-12-24
- **Relates to**: [ADR-0016](0016-vercel-api-hosting-and-cron-worker.md), [ADR-0029](0029-security-and-tenancy-hardening.md) (row-level security, scale path). Runbook: [restore-from-backup](../runbooks/restore-from-backup.md). Issue 695.

## Context

Neon Free can go back 6 hours at most. The runbook promised a nightly dump that nothing made, so damage noticed the next morning could not be undone. On 2026-12-24 the owner chose a nightly encrypted copy on Cloudflare R2, kept for 30 days, with a restore drill, while staying on Neon Free. The repository is public, and so are its workflow logs.

## Decision

- **Where it runs**: a scheduled GitHub Actions workflow with a manual start and no other trigger. The API's cron route is a short web request and cannot run `pg_dump`.
- **Encryption**: `pg_dump` is piped into `age`, so no plain copy touches the disk. GitHub holds only the public key. The owner alone holds the private key. age 1.4.0 comes from its release page, pinned by checksum, because Ubuntu 24.04 packages 1.1.1, which cannot use the post-quantum keys that `age-keygen` now makes.
- **Database access**: a role that can only read. It has `BYPASSRLS`, because `pg_dump` stops with an error on a table whose row-level security applies to its role. It uses the direct address, as Neon asks.
- **Secrets**: in a GitHub environment that only `main` can use.
- **Storage**: its own private bucket and its own key. A lifecycle rule removes copies after 30 days. A bucket lock stops the upload key from deleting or replacing them earlier.
- **Refusals**: the run fails, and stores nothing, when any part of the pipe fails or when `clients` is empty.
- **Which file is ours**: age hides a file's content but does not prove who made it. The run prints the sha256 of each copy, and the restore script refuses a file with another one.
- **Putting a restored copy into service**: the databases swap names on the same Neon branch, so no address changes. All sessions are ended.
- **Alarm**: GitHub can delay or drop scheduled runs. A successful run pings Healthchecks.io, which mails the owner when no ping arrives in time (owner, 2026-12-24). The ping carries no data, and its address is a secret.

## Consequences

- After a swap, no infra apply until the damaged database is deleted from `main` and a plan destroys and replaces nothing. The OpenTofu provider takes the oldest database on the branch for the project's own, and another name there means a new project. `prevent_destroy` makes OpenTofu refuse that plan, which also blocks every other infra change until the damaged database is gone.
- Up to a day of work can be lost. Copies survive the loss of the Neon account.
- Encryption protects the stored copies, not the login that makes them. That login can read the whole live database, so whoever obtained it could too. It cannot write, only jobs on `main` can use it, and a password reset in Neon ends it.
- If the private key is lost, every copy is useless.
- The copy proves nothing until the owner has done a restore drill.
- A partial loss of data does not fail the run. The older copies are the protection.
- Raise `PG_MAJOR` when Neon's major version changes, and `AGE_VERSION` with its checksum by hand: Dependabot does not see either.
- Revisit when the first paying gym arrives: add a paid Neon plan's longer history window.
