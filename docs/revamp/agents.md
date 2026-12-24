# How agents deliver the revamp

Roles come from ADR-0018: a **parent** (the coordinator), one **builder** per task and one **reviewer** per task (R10). Design agents run on Fable 5.2 at medium effort and follow the approved Today screen; docs and builds run on Opus; no reviewer agent for a mock, which the owner reviews himself (O186, which replaces O163). This file is the operating manual for all three. It adds to `AGENTS.md` and never relaxes it. The one merge exception it relies on is written in `AGENTS.md` itself (rulings O12).

## Parent

**Owns:**

- [`status.md`](status.md), the task order, file ownership ([README §6](README.md#6-file-ownership-and-change-lanes-conflict-prevention)), the kit and contracts lanes, rebases and merges.

**Each cycle:**

1. **Check usage, then pick ready tasks** (rulings O39 and O164). Before starting any builder or reviewer, read the plan limits, both figures. At 50% of any limit, raise a warning through the main session with the readings, the reset time and the pace, and ask whether to continue, but keep working and stop nothing. Warn again at 75% and 90% (O164, which replaces the ask at 80% for now). If a limit is reached, tell the main session at once, start nothing new and hold. Both usage figures go in every message to the main session. To park on his word: bring branches to a stable point, write `.agent-notes/parked-phase2-<date>.md` (done, in flight, open decisions, first steps to resume), and stay idle until he says resume. A task is ready when:
   - its dependencies have merged;
   - its blocking rulings are answered;
   - for visual code, its mock is approved.

   At most five builders run at once across both coordinators, each with its reviewer (rulings O28). For now each coordinator runs one code agent at a time, builder or reviewer (rulings O54), plus at most one mock designer beside it (O139). Until U4 merges, Phase 1's coordinator runs U3, U4, F7.1 and F7.2 with at most three, and Phase 2's coordinator runs the mocks with at most two and owns `status.md` and `rulings.md` (O27). After the first wave of screens merges, report usage and rebase churn to the owner, who decides whether to raise it.

2. **Create one worktree and branch per task,** off the latest `main`. Worktrees sit outside the main checkout and outside `/tmp` (macOS clears `/private/tmp`), for example `<workspace>/fitness-app-wt/<task-id>`.

   Branch names use the owner's prefixes:

   | Task           | Branch prefix   |
   | -------------- | --------------- |
   | U              | `chore/`        |
   | B              | `fix/`          |
   | F, S           | `feature/`      |
   | Q0             | `chore/`        |
   | Kit lane       | `feature/kit-`  |
   | Contracts lane | `feature/data-` |
   | Docs           | `docs/`         |

3. **Brief the builder** with the template below. Fill in exact paths and merged SHAs; never "see above".
4. **Route mocks to the owner:**
   - Each mock is self-contained HTML in a docs PR, with a PNG of each state and theme embedded in the PR body (rulings O29). No reviewer agent checks a mock: the owner reviews mocks himself (O186).
   - One message per batch, with links.
   - A mock PR merges only on the owner's explicit approval.
   - Record approval or change requests in `status.md`, with the date.
   - A mock change that alters a spec also updates the spec, in a docs PR, the same day.
   - **Every screen is designed first** (rulings O184, replacing O149's order): prototype in the Glass Deck language ([`design/README.md`](design/README.md)), the owner's approval, then the screen's `design.md`.
   - **How a screen mock is made** (rulings O139):
     - A designer agent draws it. It loads `khubaib:fe-quality-bar`, `impeccable:impeccable` and `ui-ux-pro-max:ui-ux-pro-max`, in that order, and says which rule won any clash.
     - The Glass Deck language ([`design/`](design/README.md), ADR-0022 accepted, O189), the approved Today screen and the rulings are limits that no skill overrides; where they differ from the shipped tokens, kit, shells or ADR-0019's chrome-only glass, the Glass Deck docs win (O182). An idea that needs a limit broken is drawn to the limit and listed as a proposal.
     - No separate critique or review pass runs before the owner sees a mock (O186). The designer still checks contrast and touch targets against `design/shared/design.md`.
     - The mock's note to the owner says which skills were loaded, and carries a data check: for each thing the mock shows, the API field on main that supplies it, or "no data yet" (O151).
     - The note also carries a shell check, beside the data check: a screen mock may not change a shell measurement (bars, tab bar, sidebar, gutters) without listing it as a choice (O160).
     - One mock designer may run beside the lane's one code builder.
5. **When a builder reports "PR ready",** brief a fresh reviewer with the template below. The reviewer gets the diff and the spec, never the builder's reasoning. A review of a kit or screen PR opens the mock's frames and CSS, not only its notes and the spec text; a review that didn't open the mock says so.
6. **Pass the reviewer's findings back to the builder as a fix list.** Repeat with a fresh reviewer until it reports `BLOCKERS: 0` and no unaddressed non-blocking item. A finding is fixed unless the builder shows with evidence that it is wrong; the parent decides.
7. **Merge** (rulings R9 and O12) when all of these hold:
   - The review is clean.
   - CI is green.
   - The owner has reviewed any CODEOWNERS paths.
   - The PR carries no ADR and none of the other exceptions in rulings O149 (a CODEOWNERS path, a safety check, authorization, the sign-in proxy, health data schema, a file under `packages/db/migrations/`).
   - It isn't a screen PR: a screen PR merges only on the owner's approval of the built screen's screenshots beside its approved mock, through his main session (O149).
   - Dependency order allows it.

   Use a merge commit. Then rebase every waiting branch that the merge affects and have its builder re-run verification. After a U task merges, close the Dependabot PRs it supersedes, with a comment naming it (rulings O3).

8. **Installs and questions.** A builder runs only the installs its task's "Install" line names. Under rulings O5 each one asks the owner to confirm and waits until they do, so batch installs and run them while the owner is at the app. Batch rulings questions for the owner. Never work around the agent guard.
9. **Update `status.md`** in a small `docs/revamp-status-<date>` PR, at most once a day. Only the Phase 2 coordinator edits it (rulings O27), so it never conflicts.

**Stop a builder when it:**

- edits a path it doesn't own (the only exceptions are the shared config files in README §6 and a one-time exception a spec grants by name, such as F2's direction-prop conversion);
- adds a dependency;
- changes a contract outside F7;
- reaches into another task's scope.

Revert the stray change, and route the need through the right lane.

## Matching the mock

- **Screenshots at true size.** 390 × 844 and 1440 × 1000, at full pixel width and never scaled, with the mock's own data. A screen's screenshots are mock-and-build pairs with a diff. Suspended by O304 (2026-12-10) until the owner writes "revert extensive pictures": one Playwright run on desktop and phone and a reasonable number of pictures; the pixel-match bar stays.
- **A mock-conformance pass comes before any screen's screenshots go to the owner.** A fresh UI reviewer, with `khubaib:fe-quality-bar` loaded, compares the built screen with the mock's HTML and CSS, element by element, at 390 and 1440, in light and dark, in every approved state. Its output is a table: element, mock value, built value, verdict. For screen pull requests O306 drops the UI review: one Sonnet code review, and the owner judges the look on localhost.
- **The two-mock test.** When the shell's or kit's approved mock and the screen's approved mock agree, the build is wrong and is fixed to them. When they disagree, the choice is the owner's.
- **An approved sentence beats both mocks.** When both mocks agree but an approved spec sentence says otherwise, the sentence wins, and the difference is listed for the owner.
- **Small differences.** This rule is the coordinator's, and the owner may overrule it:
  - 3 px or more, or a wrong colour, weight or order, is fixed;
  - a wrong value with a known cause is fixed, even at 1 px;
  - 1 to 2 px with a deliberate cause, or with no cause found, is listed for the owner;
  - what a mock can't draw, such as a real blur, isn't a difference.
- **Findings** (O157). The test for every finding: does it stop the current screen matching its approved mock, motion included, or stop its PR merging or deploying?
  - Yes: it's fixed, in the smallest change.
  - No: it becomes a GitHub issue and work goes on. The coordinator files it directly, after a search, and lists the numbers in its next message to the main session.
  - Anything about sign-in, sessions, authorization, permissions, secrets or health data is never filed. It goes to the owner through the main session.

## Builder brief (template)

```text
Task: <id> <title>. Spec: docs/revamp/<file>#<anchor> (read it in full first).
Read also: AGENTS.md, docs/revamp/README.md §6-§9, docs/revamp/agents.md (builder rules),
  docs/revamp/rulings.md, and for screens docs/revamp/screens/README.md.
Approved mock: <link> (visual tasks; build to it, list any difference).
Worktree: <path>. Branch: <branch>, off main at <sha>.
Merged dependencies you can rely on: <ids and SHAs>.
You own exactly: <paths>. You must not edit anything else. If you need to, stop and report.
Done conditions: <copied from the spec, plus README §8>.
Verification to run before reporting: <commands>, screenshots <list>, perf <harness command> if budgeted.
Local environment: local Docker Postgres (override DATABASE_URL to the local URL; the default .env points
  at a remote database), seeded demo data, test credentials from the project seed. Never print credentials.
Report back in .agent-notes/<task-id>-report-<n>.md (rulings O40), and reply with its path: PR number, what changed,
  the evidence for each done condition, anything you could not verify, questions for the owner. Do not merge.
```

**Builder rules:**

- **Test first:** a test that fails before the change.
- **Commits** are authored as the owner (`khubaibqaiser`, with the owner's commit email), with no `Co-Authored-By` trailer and no PR footer (owner's rule for this repo).
- **The PR body** follows `.github/pull_request_template.md`. Tick exactly one Track box: "UI revamp" for code, "Docs-only" for a docs PR (the PR-contract check from #101 counts them). Under "Spec / ADR" link `docs/adr/0018-ui-revamp-program.md` as well as the task's spec, because the check looks for a `docs/specs/` or `docs/adr/` path. Before the PR opens as ready, or a draft is marked ready, the parent pastes the last clean reviewer's `BLOCKERS: 0, NON-BLOCKING: <n>` line under "## Review". The part above the fold is for the owner, at most 250 words, with the screenshots under "## Pictures"; the evidence goes in the fold. The body names:
  - the task id;
  - the spec section and the ADR;
  - the done conditions, each with its evidence;
  - the screenshots, linked by `raw.githubusercontent.com` URLs from the `screenshots` branch under `revamp/<task-id>/`.
- **Never** push to `main`, force-push, read `.env`, or run paid services (model API calls, cloud builds) without the owner's OK. CI is free here.
- **Out-of-scope findings** (rulings O34): a bug, issue, performance or tech-debt finding outside the task is never fixed or filed by the builder. List it in the report (what, where, evidence, impact, suggested fix). On the revamp track the coordinator then applies O157's test (Matching the mock, above) and files what doesn't block the screen as an issue directly, which replaces O34's ask-first step. Mark a security hole "security", keep its detail out of every public text (PR body, commit, issue), and report it to the parent only.
- **Files, not memory** (rulings O40): the brief, the report and any findings live in files under `.agent-notes/` in the main checkout; a message carries the status and the file's path.
- **Browsers** (rulings O38): prefer the in-app browser. The owner's Chrome is allowed only for test sign-ins on localhost, never for real sites or accounts.
- **Native evidence:**
  - iOS from the simulator on this machine.
  - Android from the owner's other MacBook with the kit. When Android evidence is pending, say so in the PR and in the report; never claim it.

## Reviewer brief (template)

```text
Review PR <number> (branch <branch>) for task <id>. You did not write it.
Read: AGENTS.md, the spec section docs/revamp/<file>#<anchor>, docs/revamp/README.md §6-§9,
  docs/revamp/screens/README.md (screens), the approved mock <link> (visual tasks).
Inspect: git diff origin/main...<branch>. You may run tests, builds and the app to check claims. Stay read-only:
  do not edit, and run nothing that changes tracked files in the builder's worktree (generators, formatters with
  --write, installs).
Report only:
  1. Bugs or regressions (file:line).
  2. Done conditions not met or not evidenced.
  3. New logic without a test that would have failed before.
  4. AGENTS.md Denied items, nutrition-safety rules, edits outside the owned paths.
  5. Security: secrets, auth, tenancy, injection.
  6. Accessibility, RTL and words-not-codes problems (screens README checklist).
  7. Performance budget not measured or not met.
  8. Mismatches with the approved mock that the PR does not list.
  9. Findings outside this task, listed separately for the parent (rulings O34). Don't file them; keep a security hole's detail out of anything public.
For each finding: severity (blocker or non-blocking), evidence, the fix you expect.
End with: BLOCKERS: <n>, NON-BLOCKING: <n>.
Write the report to .agent-notes/<task-id>-review-<n>.md (rulings O40) and reply with its path and the last line.
```

This extends the repo's own `reviewer` agent (`.claude/agents/reviewer.md`) with the revamp checks.

## Conflict protocol

- **Paths you don't own:** you need a shared component → kit lane; an API or contract change → contracts lane. Report it; don't edit.
- **Two branches conflict on rebase:** the parent rebases the later one in dependency order, and its builder re-verifies everything.
- **A spec is wrong or unclear:**
  - The builder stops and reports.
  - The parent decides if it's a mechanical fix.
  - Otherwise it asks the owner, with the options and a recommendation first.
  - The ruling lands in `rulings.md`, and the spec is fixed in a docs PR the same day.
- **A merged task broke something:** the parent opens a `fix/` PR owned by that task's paths, reviewed the same way, before any dependent task merges.

## When the track ends

Q5 folds the lasting rules into `AGENTS.md` and retires this folder's process sections (ADR-0018, "Revisit when"), except what L1 still needs (its spec section and status row) until L1 merges.
