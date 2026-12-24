# Runbook: restore the database

Two ways back. Pick by how old the damage is.

| Damage                                        | Use                     | You get back                      |
| --------------------------------------------- | ----------------------- | --------------------------------- |
| Less than 6 hours old, Neon account works     | Neon instant restore    | Any minute of the last 6 hours    |
| Older, or the Neon project or account is lost | Nightly copy (ADR-0032) | The database as it was that night |

Changes made after the chosen moment are lost, and records deleted after it come back.

**Two rules, or OpenTofu deletes the whole Neon project:**

- Never edit the `branch` block of `neon_project.pilot` in `infra/paas/neon.tf`.
- No infra apply while a database named `gymos_damaged…` exists on `main`, whatever its ending. OpenTofu takes the oldest database for the project's own. Leave `PAAS_IAC_AUTO_APPLY` unset. After deleting it, run a plan, and apply only if it says that nothing is destroyed or replaced.

## First: keep new work out

Work entered from now on would be lost. Vercel dashboard → the API project → Settings → General → Pause Project. Coaches then see an error instead of saving into the damaged database. This stops production only; the swap below also closes the damaged database itself.

## Neon instant restore

This puts the whole `main` branch back in place, with every database on it. The address stays the same.

1. Neon Console → branch `main` → Backup & Restore → Restore from history. Choose a time before the damage, and check it with Time Travel Assist.
2. Restore. Neon keeps the state from before the restore as a branch named `main_old_…`. Child branches, such as the test branch, may move to it. Apply the next infra plan only if it destroys and replaces nothing.
3. End all sessions, connected as in "Connect" below with `PGDATABASE=gymos`:

   ```bash
   psql -X -c 'UPDATE public.sessions SET revoked_at = now() WHERE revoked_at IS NULL'
   ```

4. Go to "Open the app again".

## Nightly copy

`.github/workflows/db-backup.yml` runs at 21:23 UTC. It dumps the database, encrypts it with [age](https://github.com/FiloSottile/age) and stores `backups/pilot/<UTC time>.dump.age` in a private R2 bucket. Copies are removed after 30 days. Only the owner's private key opens them. Roles, their passwords and their grants are not restored from a copy.

You need the private key file, and on macOS `brew install age postgresql@17`. The tools must not be older: these keys need age 1.3 or later, and an older `pg_restore` may not read a version 17 copy.

A **drill** follows the same steps on a separate Neon branch: create a branch of `main` named `restore-drill` and use its host everywhere. Don't pause the API project for a drill. **Check `echo $PGHOST` before each step: the drill must not run on `main`.**

### 1. Connect

Take the host from the Neon Console with "Connection pooling" off. Run this from the repo root, in bash or zsh. The password is typed at a hidden prompt, so it stays out of the shell history:

```bash
export PATH="$(brew --prefix postgresql@17)/bin:$PATH"
export PGHOST='<direct host>' PGUSER=gymos PGDATABASE=gymos
export PGSSLMODE=verify-full PGSSLROOTCERT=system
read -rs PGPASSWORD && export PGPASSWORD
```

### 2. Get the copy and its sha256

- The file: Cloudflare dashboard → R2 → the backup bucket → `backups/pilot/` → newest file from before the damage → Download.
- The sha256: GitHub → Actions → "Database backup (nightly)" → the run that stored that file. The log prints the file name and its `sha256`.

A file that no run lists was not made by the workflow. Don't restore it.

### 3. Restore into an empty database

If `gymos_restored` is left over from an earlier try, delete it first. Read the name twice: `psql -X -c 'DROP DATABASE gymos_restored'`.

```bash
psql -X -c 'CREATE DATABASE gymos_restored'
PGDATABASE=gymos_restored scripts/backup/restore.sh ~/Downloads/<copy>.dump.age <private key file> <sha256>
```

The script refuses a file with another sha256, and a database that already has tables. It restores in one transaction, so a failure leaves the database empty. It ends with the row count of every table and the seconds it took.

### 4. Compare

Count the current database the same way:

```bash
psql -X -f scripts/backup/counts.sql
```

In a drill, `clients`, `vitals`, `check_ins`, `meal_plans` and `users` must match, apart from rows written since the copy. In a real loss, check that what was lost is there. `drizzle.__drizzle_migrations` shows which migration the copy is at.

### 5. Swap the names

```bash
scripts/backup/swap.sh
```

It shows the host and asks you to type it. Then it ends all sessions in the restored database, closes `gymos`, and renames `gymos` to `gymos_damaged` and `gymos_restored` to `gymos`. The API, the migrate job and the nightly copy keep their address.

If it stops, list the databases. If the first command cannot connect, use the second:

```bash
psql -X -d gymos_restored -c 'SELECT datname, datallowconn FROM pg_database'
psql -X -d gymos -c 'SELECT datname, datallowconn FROM pg_database'
```

| `gymos` | `gymos_restored` | `gymos_damaged` | Do                                                                                                                                                           |
| ------- | ---------------- | --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| yes     | yes              | no              | Run the script again                                                                                                                                         |
| yes     | yes              | yes             | Nothing was changed. `psql -X -c 'ALTER DATABASE gymos_damaged RENAME TO gymos_damaged_<date>'`, then run the script again. Never delete it during a restore |
| no      | yes              | yes             | `psql -X -d rename_helper -c 'ALTER DATABASE gymos_restored RENAME TO gymos'`                                                                                |
| yes     | no               | yes             | The swap is done. `psql -X -c 'DROP DATABASE IF EXISTS rename_helper'`                                                                                       |

If it says `permission denied to terminate process` or `being accessed by other users`, a session is still open. Wait a minute and run it again. If that does not help, look for a prepared transaction with `SELECT gid, database FROM pg_prepared_xacts`. The app makes none.

**Swapped by mistake?** Go back to the old database. Work entered since the swap is lost:

```bash
psql -X -c 'DROP DATABASE IF EXISTS rename_helper' -c 'CREATE DATABASE rename_helper'
psql -X -d rename_helper -v ON_ERROR_STOP=1 <<'SQL'
ALTER DATABASE gymos WITH ALLOW_CONNECTIONS false;
SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = 'gymos' AND usename IS NOT NULL;
ALTER DATABASE gymos RENAME TO gymos_restored;
ALTER DATABASE gymos_damaged RENAME TO gymos;
ALTER DATABASE gymos WITH ALLOW_CONNECTIONS true;
SQL
psql -X -c 'DROP DATABASE rename_helper'
```

### 6. Finish

- **Drill**: check that `psql -X -f scripts/backup/counts.sql` shows the restored counts. Repeat it on the pooled address, which the API uses: the same host with `-pooler` after the first part (`ep-…-pooler.…`), set for that one command with `PGHOST='<pooled host>'`. Delete the `restore-drill` branch and the downloaded copy, run `unset PGPASSWORD PGHOST`, and add a line to the drill log.
- **Real loss**: if another role besides `gymos` and `gymos_backup` uses the database, repeat its grants. Then open the app again.

## Open the app again

1. Bring the schema up to date: `gh workflow run deploy-paas.yml`, and wait until it is green. The restored database can be older than the last migration.
2. Vercel dashboard → the API project → Settings → General → Resume Project.
3. Sign in and open a client. Every coach must sign in again, and a password changed after the restored moment is the old one again.
4. Make a new copy: `gh workflow run db-backup.yml`.
5. After a swap, keep `gymos_damaged` until nobody needs it. To look inside, run `psql -X -c 'ALTER DATABASE gymos_damaged WITH ALLOW_CONNECTIONS true'`. It counts towards Neon's storage limit, and it blocks infra applies (see the top). Deleting it is final.

## The Neon project or account is gone

This has not been rehearsed, and it takes longer.

1. Create a new Neon project: PostgreSQL 17, Singapore, role `gymos`, database `gymos`.
2. Connect to it and restore the newest copy straight into the empty `gymos`. No swap is needed. End all sessions with the command under "Neon instant restore".
3. Repeat setup steps 5 and 6 below, for the backup role and the new host. Set the migrate job's `DATABASE_URL` secret to the new direct address.
4. The API's address comes from OpenTofu, whose state still describes the lost project. The new project has to be imported into that state first. Read the plan line by line, and apply only when it neither creates nor deletes a Neon project.
5. Go to "Open the app again".

## When the nightly run fails

Open the failed run. If the step "Dump, encrypt, store" failed, nothing was stored, and the older copies stay. If only "Report success" failed, the copy is stored.

| Message                                      | Meaning                                                                     |
| -------------------------------------------- | --------------------------------------------------------------------------- |
| `The clients table is empty`                 | The database lost its data, or the role lost `BYPASSRLS`                    |
| `permission denied`                          | A new schema needs the grants in the setup below                            |
| `server version mismatch`                    | Neon was upgraded: raise `PG_MAJOR` in the workflow                         |
| `PGHOST: parameter null or not set`          | A secret is missing in the `database-backup` environment                    |
| `The ping did not count` in "Report success" | Healthchecks.io does not know the check, or the address is wrong or missing |
| Healthchecks.io mail, but no failed run      | GitHub skipped or disabled the schedule                                     |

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

   Keep the file in two places outside GitHub and Cloudflare, such as a password manager and an offline drive. **If the private key is lost, no stored copy can ever be opened, by anyone.** A new key only helps copies made after it. If it leaks, make a new pair and delete the old copies. The lock from step 3 blocks deleting, so remove it first and add it back afterwards:

   ```bash
   npx wrangler r2 bucket lock remove gymos-db-backups --id keep-29-days
   ```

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

5. **Read-only database role**. Connect to `main` as in "Connect" above, then start `psql -X`. The password here is a throwaway: the role cannot sign in with it, and the next step replaces it.

   ```sql
   CREATE ROLE gymos_backup NOLOGIN BYPASSRLS PASSWORD '<throwaway, 12+ mixed characters>';
   ALTER ROLE gymos_backup SET default_transaction_read_only = on;
   \i scripts/backup/grants.sql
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

   Then clear the clipboard, and the history of a clipboard manager if you use one: `pbcopy < /dev/null`. Run `unset PGPASSWORD` too.

8. After the merge, run `gh workflow run db-backup.yml`, check that the file is in the bucket and that the check on Healthchecks.io is green, and do the first drill.

## Drill log

Drill every quarter. Note the date, the copy used, the seconds the restore took, the whole time from start to a finished swap, and whether the counts matched.

- No drill has been done yet.
