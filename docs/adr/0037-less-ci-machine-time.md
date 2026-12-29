# ADR-0037: Spend less machine time in CI

- **Status**: Proposed
- **Date**: 2026-12-29
- **Amends**: ADR-0023, decision 4

## Context

ADR-0023 split the single CI job into parallel jobs to shorten the wait. Each job installs the workspace again. The
owner chose total machine time as the goal on 2026-12-29.

In PR run [52472070039](https://github.com/KhubaibQaiser/fitness-app/actions/runs/52472070039) the jobs added up to
1,042 seconds. Installing took 23 to 37 seconds in each of nine jobs. The secret scan spent 100 seconds downloading 559
branches, including the screenshot branches, and the Docker image job spent 45 seconds downloading the same history to
list changed files.

## Decision

1. Format, typecheck, the repo script tests, the diff scorer, the production audit and the OpenAPI drift check run as
   steps of one `Checks` job with one install. Every check is kept. A step runs even when an earlier one failed, so one
   run still reports every failure. `CI OK` stays the job to require.
2. `lint` depends on `transit`, as `typecheck` and `test` already do, instead of `^lint`. Packages lint without waiting
   for each other, and a change in a package still re-runs lint in every package that depends on it.
3. On a pull request, gitleaks scans the pull request's own commits. On `main` it still scans the full history.
4. The secret scan on pull requests and the Docker image job clone without old file contents (`filter: blob:none`).

Not changed: `main` still re-runs every Turbo task without the cache.

## Consequences

- A pull request shows one `Checks` result instead of five. The failed step's name says which check broke.
- A secret that is already in old history, and that only a newer gitleaks version detects, shows on `main` and not on
  the pull request. The pre-push hook still scans the full history on the author's machine.
- Not adopted: splitting the Playwright and unit tests across machines. It shortens the wait but adds an install per
  machine. Revisit it if the wait matters more than machine time.
