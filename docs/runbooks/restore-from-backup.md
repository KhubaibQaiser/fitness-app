# Runbook: restore the database

Two ways back. Pick by how old the damage is.

| Damage                                        | Use                     | You get back                      |
| --------------------------------------------- | ----------------------- | --------------------------------- |
| Less than 6 hours old, Neon account works     | Neon instant restore    | Any minute of the last 6 hours    |
| Older, or the Neon project or account is lost | Nightly copy (ADR-0034) | The database as it was that night |

Changes made after the chosen moment are lost, and records deleted after it come back.

**Two rules. Break one, and OpenTofu plans to replace the whole Neon project.** `prevent_destroy` makes it refuse that plan, but then no other infra change goes through either, until this is put right:

- Never edit the `branch` block of `neon_project.pilot` in `infra/paas/neon.tf`.
- No infra apply while a database named `gymos_damaged…` or `gymos_restored…` exists on `main`, whatever its ending. OpenTofu takes the oldest database for the project's own. An apply starts by hand and asks the owner first. How to delete them and run a plan: last step of "Open the app again".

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

A **drill** follows the same steps on a separate Neon branch: create a branch of `main` named `restore-drill` and use its host everywhere. The Neon Console [deletes a new branch after 1 day by default](https://neon.com/docs/manage/branches): turn that off when you create it, or finish within a day. Don't pause the API project for a drill. **Check `echo $PGHOST` before each step: the drill must not run on `main`.**

### 1. Connect

Take the host from the Neon Console: the project → Connect. In the window, choose the branch (`main`, or `restore-drill` in a drill) and turn "Connection pooling" off. Check that the window shows the branch you mean, then copy the host. Run this from the repo root, in bash or zsh. At the last line nothing appears: type the password and press Enter. It stays out of the shell history:

```bash
export PATH="$(brew --prefix postgresql@17)/bin:$PATH"
export PGHOST='<direct host>' PGUSER=gymos PGDATABASE=gymos
export PGSSLMODE=verify-full PGSSLROOTCERT=system
read -rs PGPASSWORD && export PGPASSWORD
```

### 2. Get the copy and its sha256

- The file: Cloudflare dashboard → R2 → the backup bucket → `backups/pilot/` → newest file from before the damage → Download. The time in the name is UTC.
- The sha256: GitHub → Actions → "Database backup (nightly)" → the run that stored that file. The log prints the file name and its `sha256`.

A file that no run lists was not made by the workflow. Don't restore it.

### 3. Restore into an empty database

If `gymos_restored` already exists, don't delete it: it can hold work entered after a swap. Give it another name first: `psql -X -c 'ALTER DATABASE gymos_restored RENAME TO gymos_restored_20261224'`.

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

Only one person runs this, in one terminal.

```bash
scripts/backup/swap.sh
```

It asks you to type the host. Open Neon's Connect window again (see step 1), check that it shows the branch you mean, and type the host from there, not from your own terminal. Then it ends all sessions in the restored database, closes `gymos`, and renames `gymos` to `gymos_damaged` and `gymos_restored` to `gymos`. The API, the migrate job and the nightly copy keep their address.

**Swapped by mistake, or want to give up a swap that stopped?** This puts the old database back. Work entered since the swap is lost to the app, but stays in `gymos_restored`:

```bash
scripts/backup/swap.sh back
```

If a damaged database with a date in its name exists, it changes nothing and lists the names. Run it again with the right one after `back`. Plain `gymos_damaged` is from the latest swap.

**If either command stops, run the same command again.** It looks at the names first and goes on from there. If it refuses, list the databases. One of these three connects:

```bash
psql -X -d gymos -c 'SELECT datname, datallowconn FROM pg_database'
psql -X -d gymos_restored -c 'SELECT datname, datallowconn FROM pg_database'
psql -X -d rename_helper -c 'SELECT datname, datallowconn FROM pg_database'
```

`datallowconn = f` means closed: nobody can connect to that database, the app included.

| `gymos`      | `gymos_restored` | `gymos_damaged` | Do                                                                                                                                                                  |
| ------------ | ---------------- | --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| open         | no               | no              | Nothing was restored. Go to step 3                                                                                                                                  |
| open         | open             | no              | Not swapped. Run `swap.sh`, or leave it as it is                                                                                                                    |
| open         | open             | yes             | Not swapped. Rename the older damaged one with the command below, then run `swap.sh` again                                                                          |
| open         | no               | yes             | The swap is done. `psql -X -c 'DROP DATABASE IF EXISTS rename_helper'`                                                                                              |
| open         | closed           | any             | The old database is back. `psql -X -c 'DROP DATABASE IF EXISTS rename_helper'`. If `back` was a mistake, see below the table. To restore another copy, go to step 3 |
| closed or no | any              | any             | It stopped halfway, and the app is down. `swap.sh back` puts the old database back. If `gymos_restored` is open, `swap.sh` goes on with the swap instead            |

**`back` was a mistake?** The work entered since the swap is still in `gymos_restored`. Open it again, then swap. If a plain `gymos_damaged` exists, rename it first with the command after this one:

```bash
psql -X -c 'ALTER DATABASE gymos_restored WITH ALLOW_CONNECTIONS true'
scripts/backup/swap.sh
```

The date in a name has no hyphens. For a second one on the same day, add a letter (`gymos_damaged_20261224b`). Never delete a damaged database during a restore:

```bash
psql -X -c 'ALTER DATABASE gymos_damaged RENAME TO gymos_damaged_20261224'
```

If it says `permission denied to terminate process` or `being accessed by other users`, a session is still open. Wait a minute and run the same command again. If that does not help, look for a prepared transaction (the app makes none): `psql -X -d rename_helper -c 'SELECT gid, database FROM pg_prepared_xacts'`.

If `back` stays stuck and `gymos` is in the list, open it again. The app then runs on the restored data, as before `back`. End the transaction, then run `swap.sh back` again:

```bash
psql -X -d rename_helper -c 'ALTER DATABASE gymos WITH ALLOW_CONNECTIONS true'
psql -X -d gymos -c "ROLLBACK PREPARED '<gid>'"
```

### 6. Finish

- **Drill**: check that `psql -X -f scripts/backup/counts.sql` shows the restored counts. Repeat it on the pooled address, which the API uses: the same host with `-pooler` after the first part (`ep-…-pooler.…`), set for that one command with `PGHOST='<pooled host>'`. Delete the `restore-drill` branch and the downloaded copy, run `unset PGPASSWORD PGHOST`, and add a line to the drill log.
- **Real loss**: if another role besides `gymos` and `gymos_backup` uses the database, repeat its grants. Then open the app again.

## Open the app again

1. Bring the schema up to date: `gh workflow run release.yml -f sha=<live commit> -f database_only=true`. The owner approves the run; then wait until it is green. The live commit is the one that Vercel shows on the Production Deployment of `gymos-api`. How a release works: [release](release.md). The restored database can be older than the last migration.
2. Vercel dashboard → the API project → Settings → General → Resume Project.
3. Sign in and open a client. Every coach must sign in again, and a password changed after the restored moment is the old one again.
4. Make a new copy: `gh workflow run db-backup.yml`.
5. After a swap, keep `gymos_damaged` until nobody needs it. To look inside, run `psql -X -c 'ALTER DATABASE gymos_damaged WITH ALLOW_CONNECTIONS true'`. It counts towards Neon's storage limit, and it blocks infra applies (see the top).
6. When nobody needs it, delete it. This is final, so read the name twice. No `gymos_damaged…` or `gymos_restored…` may be left before an infra apply. A `gymos_restored…` can hold work entered after a swap, so it goes only when the owner has checked it:

   ```bash
   psql -X -c 'DROP DATABASE gymos_damaged'
   psql -X -c "SELECT datname FROM pg_database WHERE datname LIKE 'gymos%'"
   gh workflow run infra-paas.yml
   ```

   The last line makes a plan and applies nothing. Apply only if it says that nothing is destroyed or replaced.

## The Neon project or account is gone

This has not been rehearsed, and it takes longer.

1. Create a new Neon project: PostgreSQL 17, Singapore, role `gymos`, database `gymos`.
2. Connect to it and restore the newest copy straight into the empty `gymos`. No swap is needed. End all sessions with the command under "Neon instant restore".
3. Repeat setup steps 5 and 6 below, for the backup role and the new host. Set the `DATABASE_URL` secret of the GitHub environment `production` to the new direct address.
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

4. **Upload key**. Cloudflare dashboard → R2 → Manage API tokens → create one with "Object Read & Write" on `gymos-db-backups` only.

   Save its two values, and those of steps 5 to 7, with this block in zsh, the Mac's default shell. It asks for each value by name. Paste the value and press Enter: nothing shows. Enter alone skips a name, so you can run the block again for a later step:

   ```bash
   for name in BACKUP_R2_ACCESS_KEY_ID BACKUP_R2_SECRET_ACCESS_KEY BACKUP_PGPASSWORD BACKUP_PGHOST BACKUP_PING_URL; do
     read -rs "value?$name: "; echo
     if [[ -n "$value" ]]; then printf %s "$value" | gh secret set "$name" --env database-backup; fi
   done; unset value name
   ```

5. **Read-only database role**. Connect to `main` as in "Connect" above, then start `psql -X`. The password here is a throwaway: the role cannot sign in with it, and the next step replaces it.

   ```sql
   CREATE ROLE gymos_backup NOLOGIN BYPASSRLS PASSWORD '<throwaway, 12+ mixed characters>';
   ALTER ROLE gymos_backup SET default_transaction_read_only = on;
   \i scripts/backup/grants.sql
   ```

   In the Neon Console, reset the password of `gymos_backup` and save the new one as `BACKUP_PGPASSWORD` with the block from step 4.

   Then allow sign-in: `ALTER ROLE gymos_backup LOGIN;`

6. **Host**. Copy the direct host (no `-pooler`) of `main`, found as in "Connect" above, and save it as `BACKUP_PGHOST` with the block from step 4.

7. **Alarm for a missing copy**. Create a free [Healthchecks.io](https://healthchecks.io) account and a check with a period of 1 day and a grace time of 6 hours, which mails you. A successful run pings it, with no data. Copy its ping URL and save it as `BACKUP_PING_URL` with the block from step 4. It is a secret, because anyone who has it can fake a success.

   Then clear the clipboard, and the history of a clipboard manager if you use one: `pbcopy < /dev/null`. Run `unset PGPASSWORD` too.

8. After the merge, run `gh workflow run db-backup.yml`, check that the file is in the bucket and that the check on Healthchecks.io is green, and do the first drill.

## Drill log

Drill every quarter. Note the date, the copy used, the seconds the restore took, the whole time from start to a finished swap, and whether the counts matched.

- No drill has been done yet.
