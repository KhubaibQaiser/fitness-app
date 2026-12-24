# Runbook: restore the database

Two ways back. Pick by how old the damage is.

| Damage                                        | Use                     | You get back                      |
| --------------------------------------------- | ----------------------- | --------------------------------- |
| Less than 6 hours old, Neon account works     | Neon instant restore    | Any minute of the last 6 hours    |
| Older, or the Neon project or account is lost | Nightly copy (ADR-0032) | The database as it was that night |

Changes made after the chosen moment are lost, and records deleted after it come back.

## Neon instant restore

In the Neon Console, create a branch from a time before the damage, check the data there, then go to "Point the app at it".

## Nightly copy

`.github/workflows/db-backup.yml` runs at 21:23 UTC. It dumps the database, encrypts it with [age](https://github.com/FiloSottile/age) and stores `backups/pilot/<UTC time>.dump.age` in a private R2 bucket. Copies are removed after 30 days. Only the owner's private key opens them. Roles and their passwords are not in a copy.

You need the private key file, and on macOS `brew install age postgresql@17`. The tools must not be older: these keys need age 1.3 or later, and an older `pg_restore` may not read a version 17 copy.

### 1. Get the copy

Cloudflare dashboard → R2 → the backup bucket → `backups/pilot/` → newest file from before the damage → Download.

### 2. Make an empty database

- **Drill**: create a Neon branch of `main` named `restore-drill`. A branch starts with all of `main`'s data, so also create an empty database on it, named `restore_drill`, owned by `gymos`.
- **Real loss**: create an empty database named `gymos_restored`, owned by `gymos`, on the project's `main` branch, or a new Neon project (PostgreSQL 17, Singapore) when the project is gone.

### 3. Restore and count

Take the host from the Neon Console with "Connection pooling" off. From the repo root, in bash or zsh (for a real loss, use `gymos_restored`):

```bash
export PATH="$(brew --prefix postgresql@17)/bin:$PATH"
export PGHOST='<direct host>' PGUSER=gymos PGDATABASE=restore_drill
export PGSSLMODE=verify-full PGSSLROOTCERT=system
read -rs PGPASSWORD && export PGPASSWORD
scripts/backup/restore.sh ~/Downloads/<copy>.dump.age <private key file>
```

The script refuses a database that already has tables. It restores in one transaction, so a failure leaves the database empty. It ends with the row count of every table and the seconds it took.

### 4. Compare

Count the live database the same way:

```bash
PGHOST='<direct host of main>' PGDATABASE=gymos psql -X -f scripts/backup/counts.sql
```

Check `clients`, `vitals`, `check_ins`, `meal_plans` and `users`. They must match, apart from rows written since the copy. `drizzle.__drizzle_migrations` shows which migration the copy is at.

### 5. Finish

- **Drill**: delete the `restore-drill` branch, delete the downloaded copy, run `unset PGPASSWORD`, and add a line to the drill log.
- **Real loss**: continue below.

## Point the app at it

This part has not been rehearsed.

1. Stop writes to the damaged database.
2. Change `DATABASE_URL` in both places: the API's value comes from OpenTofu (`infra/paas/neon.tf`), the migrate job's is a GitHub secret.
3. Recreate any role other than `gymos`, with its grants. The backup role is in the setup below.
4. Redeploy the API, sign in, and open a client.

## When the nightly run fails

Open the failed run. If the step "Dump, encrypt, store" failed, nothing was stored, and the older copies stay. If only "Report success" failed, the copy is stored.

| Message                                 | Meaning                                                                                    |
| --------------------------------------- | ------------------------------------------------------------------------------------------ |
| `The clients table is empty`            | The database lost its data, or the role lost `BYPASSRLS`                                   |
| `The copy is smaller than … bytes`      | Same suspicion. The older copies are untouched                                             |
| `permission denied`                     | A new schema needs the grants in the setup below                                           |
| `server version mismatch`               | Neon was upgraded: raise `PG_MAJOR` in the workflow                                        |
| `PGHOST: parameter null or not set`     | A secret is missing in the `database-backup` environment                                   |
| `curl: …` in "Report success"           | The ping did not arrive: Healthchecks.io is down, or `BACKUP_PING_URL` is missing or wrong |
| Healthchecks.io mail, but no failed run | GitHub skipped or disabled the schedule                                                    |

Then start it again: `gh workflow run db-backup.yml`. GitHub turns off scheduled workflows in a public repository after 60 days without activity: `gh workflow enable db-backup.yml`.

## Setup (once, by the owner)

Do this before the workflow reaches `main`, or the first night fails.

1. **GitHub environment**, so that only `main` can read the backup secrets:

   ```bash
   repo=repos/KhubaibQaiser/fitness-app/environments/database-backup
   echo '{"deployment_branch_policy":{"protected_branches":false,"custom_branch_policies":true}}' | gh api -X PUT "$repo" --input -
   gh api -X POST "$repo/deployment-branch-policies" -f name=main -f type=branch
   ```

2. **Key pair**. The public half goes to GitHub, the private half stays with the owner:

   ```bash
   (umask 077 && age-keygen -o ~/gymos-backup-key.txt)
   age-keygen -y ~/gymos-backup-key.txt | gh variable set BACKUP_AGE_RECIPIENTS --env database-backup
   ```

   Keep the file in two places outside GitHub and Cloudflare, such as a password manager and an offline drive. **If the private key is lost, no stored copy can ever be opened, by anyone.** A new key only helps copies made after it. If it leaks, make a new pair and delete the old copies.

3. **Bucket**, private, with a 30-day expiry and a lock so that a leaked upload key cannot delete or replace recent copies:

   ```bash
   npx wrangler login
   npx wrangler r2 bucket create gymos-db-backups
   npx wrangler r2 bucket lifecycle add gymos-db-backups expire-30-days backups/ --expire-days 30
   npx wrangler r2 bucket lock add gymos-db-backups keep-29-days backups/ --retention-days 29
   echo gymos-db-backups | gh variable set BACKUP_R2_BUCKET --env database-backup
   ```

4. **Upload key**. Cloudflare dashboard → R2 → Manage API tokens → create one with "Object Read & Write" on `gymos-db-backups` only. Copy each value, then run its line:

   ```bash
   pbpaste | gh secret set BACKUP_R2_ACCESS_KEY_ID --env database-backup
   pbpaste | gh secret set BACKUP_R2_SECRET_ACCESS_KEY --env database-backup
   ```

5. **Read-only database role**. In `psql`, as `gymos`, on `main`. The password here is a throwaway: the role cannot sign in with it, and the next step replaces it.

   ```sql
   CREATE ROLE gymos_backup NOLOGIN BYPASSRLS PASSWORD '<throwaway, 12+ mixed characters>';
   ALTER ROLE gymos_backup SET default_transaction_read_only = on;
   GRANT USAGE ON SCHEMA public, drizzle TO gymos_backup;
   GRANT SELECT ON ALL TABLES IN SCHEMA public, drizzle TO gymos_backup;
   GRANT SELECT ON ALL SEQUENCES IN SCHEMA public, drizzle TO gymos_backup;
   ALTER DEFAULT PRIVILEGES IN SCHEMA public, drizzle GRANT SELECT ON TABLES TO gymos_backup;
   ALTER DEFAULT PRIVILEGES IN SCHEMA public, drizzle GRANT SELECT ON SEQUENCES TO gymos_backup;
   ```

   In the Neon Console, reset the password of `gymos_backup` and copy the new one:

   ```bash
   pbpaste | gh secret set BACKUP_PGPASSWORD --env database-backup
   ```

   Then allow sign-in: `ALTER ROLE gymos_backup LOGIN;`

6. **Host**. Copy the direct host (no `-pooler`) of `main` from the Neon Console:

   ```bash
   pbpaste | gh secret set BACKUP_PGHOST --env database-backup
   ```

7. **Alarm for a missing copy**. Create a free [Healthchecks.io](https://healthchecks.io) account and a check with a period of 1 day and a grace time of 6 hours, which mails you. A successful run pings it, with no data. Copy its ping URL. It is a secret, because anyone who has it can fake a success:

   ```bash
   pbpaste | gh secret set BACKUP_PING_URL --env database-backup
   ```

8. After the merge, run `gh workflow run db-backup.yml`, check that the file is in the bucket and that the check on Healthchecks.io is green, and do the first drill.

## Drill log

Drill every quarter. Note the date, the copy used, the seconds the script printed, the whole time from start to counts, and whether the counts matched.

- No drill has been done yet.
