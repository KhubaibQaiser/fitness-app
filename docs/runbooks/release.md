# Release: putting a commit live

A merge to `main` changes nothing for coaches. A **release** puts one commit of `main` live: database, API, then web app.
Releases need the owner's approval ([ADR-0035](../adr/0035-staging-and-approved-releases.md)).

| Step                 | Who                 | What happens                                                                                      |
| -------------------- | ------------------- | ------------------------------------------------------------------------------------------------- |
| 1. Check the commit  | Coordinating agent  | "Check before asking" below                                                                       |
| 2. Start the release | Coordinating agent  | `gh workflow run release.yml -f sha=<commit>`                                                     |
| 3. What goes live    | GitHub              | Checks that CI is green and an approval is set up, and writes the list of changes on the run page |
| 4. Approve or reject | **Only the owner**  | Nothing has changed yet. The keys are not readable before the approval                            |
| 5. Production        | GitHub, then Vercel | Migrations → API → web app → check of `/health/live`, `/health/ready` and `/login`                |
| 6. Look at it        | Coordinating agent  | Opens the live app and reports to the owner                                                       |

How often: once a day when something new is merged, and at once for an urgent fix.

## Check before asking (until staging exists)

Nobody has seen the merged commits together yet, so the agent runs that exact commit on this machine first.

1. Pick the commit and make a clean copy of it:

   ```bash
   git fetch origin main
   git worktree add --detach ../release-check <commit>
   ```

2. CI is green for it: `gh run list --workflow ci.yml --branch main --commit <commit>`.
3. In the copy, start the local databases and run the app as in the main [README](../../README.md), with made-up clients.
   `DATABASE_URL` must name `localhost`. Never use the production address here.
4. The migrations run on a database that has the **live** version's tables: check out the live commit, `pnpm db:migrate && pnpm db:seed`,
   then check out the new commit, `pnpm install --frozen-lockfile`, and run `pnpm db:migrate` again.
5. With new migrations: start the **live** commit's API on the new tables and open a client. It must still work, because the old API
   runs on the new tables for some minutes during a release.
6. `pnpm --filter @gymos/web e2e`, then sign in and open each screen that the merged pull requests touch, on phone and desktop size.
7. Take a picture of each of those screens.

Anything red or odd: no release. Fix it or revert it on `main`, then start again from step 1.

## What the owner gets

Before the approval is asked for, the agent sends:

- what coaches will notice, in plain words, one line for each change
- the pictures from step 7
- the result of each check above, and what was not checked
- database changes: yes or no, and what they do
- the link to the run

The run page itself shows a summary: the pull requests since the last release with links, whether database, hosting or sign-in files
changed, and that CI is green.

To answer: open the run → **Review deployments** → tick `production` → **Approve and deploy** or **Reject**
([GitHub's steps](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/review-deployments)).

## Rules

- **One at a time.** Answer or cancel a waiting release before starting the next one.
- **Always start a new run.** Don't use "Re-run all jobs" on an old release: its list of changes is out of date.
- **Run it again after a failure** by starting a new release with the same commit. It repeats the steps that are already done, without harm.
- **A migration must work with the live version.** Add first, remove one release later.
- **An unwanted merge** is reverted on `main` first, or the release stops at an older commit.

## If something stops

After any red or cancelled run, look at both projects in Vercel first: a build that had started may have gone live after the run stopped.
The summary of the next run compares with the last **green** release, which can be another version than the live one.

| What happened               | What is live                             | What to do                                                                |
| --------------------------- | ---------------------------------------- | ------------------------------------------------------------------------- |
| Cancelled while it ran      | See the project in Vercel                | Start the release again                                                   |
| Rejected                    | As before                                | Fix or revert on `main`, then a new release                               |
| "What goes live" is red     | As before                                | Read its last line: wrong commit, CI not green, or no approval set up     |
| "Check the settings" is red | As before                                | The named secret is missing in the environment `production`               |
| "Run migrations" is red     | As before: all migrations or none        | Fix the migration on `main`                                               |
| "Deploy the API" is red     | New tables, old web app, API: see Vercel | Open the build link in the log. Fix on `main`, or start the release again |
| "Deploy the web app" is red | New tables, new API, web app: see Vercel | The same                                                                  |
| "Check the live app" is red | Everything new, but something is ill     | Roll back                                                                 |
| "is built but not live"     | The project's old version                | The next section                                                          |

## Built but not live

Vercel built the version but did not give it the live address within 15 minutes. Two known reasons:

1. **A required check is missing.** Vercel → project → Settings → Build and Deployment → Deployment Checks. Only `CI OK` belongs there.
   A check that no longer exists is waited for without end ([Deployment Checks](https://vercel.com/docs/deployment-checks)).
2. **An Instant Rollback is still active.** Vercel then stops giving new versions the live address. The owner opens the project →
   Production Deployment → **Manage** → selects the new deployment → **Confirm** ([Instant Rollback](https://vercel.com/docs/instant-rollback)).

Then start the release again with the same commit.

## Roll back

- **Fast (seconds), by the owner:** Vercel → project → Production Deployment → **Instant Rollback** → Continue → **Confirm Rollback**. Do it for
  `gymos-pilot` (web) and `gymos-api` (API). The free plan goes back one version only. Before the next release, undo it as in "Built but not live".
- **Normal (minutes):** a release with an older commit: `gh workflow run release.yml -f sha=<older commit>`. The same approval.
- **The database never goes back.** A bad migration is fixed with a new one. Damaged data: [restore-from-backup](restore-from-backup.md).

## Urgent fix

The same path, asked for at once: pull request, review, green CI, merge, the checks above for the touched screens, release. If the live
version is broken, roll back first and fix afterwards.

## The first release

It proves what tests can't. Run it once, when the environment `production` has its reviewer and both Vercel tokens. Choose a commit
**without a new migration**. The agent runs the commands, the owner answers in GitHub.

```bash
R=KhubaibQaiser/fitness-app
SHA=$(gh api "repos/$R/commits/main" --jq .sha)
live() { gh api -X GET "repos/$R/deployments" -f environment='Production – gymos-pilot' -f per_page=1 --jq '.[0] | "\(.id) \(.sha)"'; }
newest() { gh run list -R "$R" --workflow release.yml --limit 1 --json databaseId --jq '.[0].databaseId'; }

# 1. Before: write this line down
live

# 2. A merge no longer deploys: the line above must not name the newest commit of main
echo "$SHA"

# 3. First run. Wait for "waiting", then the owner opens the run, reads the list and presses REJECT
gh workflow run release.yml -R "$R" -f sha="$SHA"
sleep 15; RUN=$(newest); gh run view "$RUN" -R "$R" --json status,url

# 4. Nothing changed: conclusion "failure", 0 steps in the production job, and the same line as in 1
gh run view "$RUN" -R "$R" --json conclusion,jobs --jq '.conclusion, (.jobs[] | "\(.name): \(.conclusion), \(.steps | length) steps")'
live

# 5. Second run. The owner presses APPROVE AND DEPLOY
gh workflow run release.yml -R "$R" -f sha="$SHA"
sleep 15; RUN=$(newest); gh run watch "$RUN" -R "$R" --exit-status

# 6. The log ends with "live: …" for both projects and three "ok" lines
gh run view "$RUN" -R "$R" --log | grep -E 'READY|live: |ok /'
```

Then the owner opens both projects in Vercel: the Production Deployment shows the commit from step 2. Also compare the pictures of the
live app with those from "Check before asking".

If step 4 shows any step in the production job, stop: the approval does not hold. Don't start step 5.
