# Agent start check

Run this before the first edit when you start work on a machine you have not checked in this session, or when you start a new wave or phase. It takes a few minutes and stops an agent from building on a broken setup.

## How to run it

1. **Verify.** Run every check in the table that applies to your task. Change nothing while you do.
2. **Report.** Give the owner one table: check, result, evidence. Evidence is the command you ran and what it printed, never a guess.
3. **If something fails**, add a suggested fix for each failed check, and say who has to do it (you, or the owner). Then ask. Do not install, repair, reset or start anything until the owner says so.
4. **If everything passes**, say so in one line and start the work you were given. You do not need to ask again.

A check you could not run is reported as "not checked", with the reason. It is not a pass.

## The checks

| #   | Check                 | How                                                                                                                        | Needed for          |
| --- | --------------------- | -------------------------------------------------------------------------------------------------------------------------- | ------------------- |
| 1   | Checkout              | `git status` is clean; after `git fetch`, `main` matches `origin/main`                                                     | all work            |
| 2   | Node and pnpm         | Node 22 (the pin; 24 also works), pnpm at the version in `package.json`                                                    | all work            |
| 3   | Dependencies          | `node_modules` exists and `pnpm install --frozen-lockfile` has nothing to do                                               | all work            |
| 4   | Guard and hooks       | the repo's hooks are installed and the owner's agent guard, if this machine has one, reports clean                         | all work            |
| 5   | GitHub                | `gh auth status` is signed in with push access to this repository                                                          | any pull request    |
| 6   | Usage                 | read the account's plan limits; several machines may share one account                                                     | before any subagent |
| 7   | Environment file      | ask the owner whether it exists                                                                                            | running the app     |
| 8   | Local database        | Docker is up, both Postgres containers run, `pnpm db:migrate` reports nothing pending                                      | running the app     |
| 9   | App runs              | web answers on :3000 and the login page loads; the API's `/health/live` answers 200 on :8080                               | UI and API work     |
| 10  | Sign-in               | the owner signs in himself on the local app                                                                                | signed-in screens   |
| 11  | Screenshot tooling    | Playwright's Chromium is installed                                                                                         | UI pull requests    |
| 12  | iPhone simulator      | `xcrun simctl list runtimes` shows an iOS runtime; `pod --version` works                                                   | native work         |
| 13  | What others are doing | read `docs/revamp/rulings.md` and the open pull requests for work running elsewhere that touches the files you will change | all work            |

## Limits that hold during the check

- Never read, print or write an environment file or any other secrets file. Check 7 is a question to the owner.
- Never type or set the owner's password. Check 10 is his to do.
- Local instances only. Never point a check at a deployed database or sign in to a deployed site.
- The guard blocks installs. If check 3 needs one, the suggested fix is "the owner runs `pnpm install`".
- Close what you started for a check (dev servers, the simulator) unless your task needs it next.

## After the check

Read [`AGENTS.md`](../AGENTS.md) and the brief or spec for your task. For the UI revamp that is [`docs/revamp/design/build.md`](revamp/design/build.md), the screen's `design.md`, the shared `design.md` and [`docs/revamp/rulings.md`](revamp/rulings.md).
