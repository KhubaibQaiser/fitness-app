# Frontend quality rollout

Khubaib approved a standing merge rule on 2026-12-29 for behavior-preserving frontend quality changes, including eligible open PRs. This updates the per-PR approval rule for that scope in the [frontend work order](https://github.com/KhubaibQaiser/fitness-app/pull/895). Keep the work order and [pilot decisions](guides-deck.md).

## Run the queue

1. Refresh `origin/main`. Check the open PRs and active branches. Skip folders held by active work, including the protected work in PRs 907 and 911.
2. Pick small tasks in the work order. Run up to three builders in isolated worktrees on disjoint files. Keep fixes separate from folder moves. For each folder, use its existing tests and audit before editing.
3. Require scoped checks and a regression test. A fresh reviewer checks the exact candidate head. A strict-scope test in `scripts/lint/` checks config with `calculateConfigForFile` and does not call `lintFiles`: the Lint job already lints the same files, and each repeat added about 4 seconds to every CI run. Resolve findings and recheck the affected code. Open a PR with the test evidence and reviewer’s result.
4. Use the PR watch for CI. The coordinator merges eligible PRs one at a time with merge commits. Before merging, verify that the reviewed head is unchanged, current with `main`, has zero blockers and unresolved threads, and has passed all applicable checks with none pending or failing. A skipped check needs a documented reason.
5. Reference [KHU-120](https://linear.app/khubaib-engineering/issue/KHU-120) in each rollout PR. After each merge, refresh `main` and continue with the next eligible task. Keep working on independent tasks when one needs a decision. Pause the queue if `main` goes red or two tasks fail in a row.

## Owner decisions

Get the owner’s approval for visible or behavior changes, screen screenshot approval, new lint exceptions or workarounds, dependency installs, ADR decisions, release actions, and protected paths under the repo contract. Leave those items open while eligible work continues. Do not change CI, branch protection, hooks, or review requirements to make a task eligible.
