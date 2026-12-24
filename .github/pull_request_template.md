<!--
Write the open part for a person who has not seen the task: they should be able to decide from it alone. At most 250 words.
The folded part at the end is for the checks. The rules are in AGENTS.md, "Merge gates that exist".
-->

## What changes and why

<!-- What was wrong or missing, who it affects, and what happens now. Plain words, not a file tour. -->

## Pictures

<!-- Screen changes: before and after, phone and desktop. Use a raw.githubusercontent.com URL or a GitHub-uploaded image; relative paths do not render.
Nothing to see? Write "No visible change" and why. -->

## Look here first

<!-- The one to three files or decisions that need a person's eyes, and why. Name any CODEOWNERS path (packages/core/, packages/ai/, infra/). -->

## Risk and what was not checked

<!-- Low, Medium or High, and why. High: sign-in, tenancy, nutrition safety, Layer-3, infra or a breaking contract.
What nobody tested. Deploy order or migrations. How to undo it. -->

## Try it

<!-- Two to four steps and what should happen. -->

<details>
<summary>Checks, spec and review</summary>

## Track

<!-- Tick one. Name the slice, checklist item or task if there is one. -->

- [ ] Roadmap (Phase __ — slice __)
- [ ] Alignment (P__ — checklist item __)
- [ ] UI revamp (task __, `docs/revamp/`)
- [ ] AI-native / agent eval (task: `docs/evals/agent-tasks/…`)
- [ ] Bugfix / hotfix
- [ ] Infra / deploy
- [ ] Docs-only (no executable change)

## Spec / ADR

<!-- Required unless docs-only. Specs describe current behavior; update the spec in the same PR as the code. -->

- Link: `docs/specs/…` or `docs/adr/…`
- Invariant touched (one line):

## Tracker

<!-- One line, the Linear ticket URL without the title slug at the end (this repo is public):
"Fixes <LINEAR_ISSUE_URL>" when this PR finishes the ticket: the merge closes it.
"Part of <LINEAR_ISSUE_URL>" when more PRs will follow: links only.
"None" when there is no ticket. Never write security details here. -->

## Tests

<!-- The tests that failed before this change, and what each one proves. -->

## Safety

<!-- Copy the lines this PR touches to below this comment and say how each one holds. Nothing touched: write "Not touched".

Nutrition and AI
- Kcal, macros and targets come from Layers 1–2 only; Layer-3 emits no numbers
- Generation still produces `DRAFT`; nothing publishes by itself
- Layer-3 payloads pass `assertDeidentified`
- Allergen and restriction checks are unchanged or stronger, and never left to the model
- A failed LLM call still falls back to `fallbackNarrative`
- Prompt, adapter or guardrail change: offline eval green (`pnpm --filter @gymos/ai test`)
- Prompt or adapter promotion: canary and rollback plan (`docs/ai/prompt-canary.md`)
- Fix after an incident: golden fixture under `packages/ai/src/evals/`

Security and tenancy
- Authorization is enforced on the server, with a negative test
- No data crosses tenants (scoped queries, RLS, integration test)
- No secrets or PII in logs, and no PII to Layer-3
- No tenant-name conditionals

Architecture
- Domain writes go through `packages/modules` public barrels
- New routes are in `apps/api/src/routes/`, not `app.ts`
- No banned patterns (AGENTS.md, "Denied")
- OpenAPI regenerated when the HTTP contract changed
-->

## Verification

<!-- What you ran and its result: format:check, lint, typecheck, test (scope), web build, and `./scripts/eval-agent-diff.sh` for agent-eval or harness changes. Name what you skipped and why.
Not CI-gated, so do not claim them as gates: Maestro, Lighthouse, authenticated roster e2e. -->

## Review

<!-- Required unless docs-only. Run the reviewer subagent on the diff and paste its last line. -->

BLOCKERS: , NON-BLOCKING:

## Out of scope

<!-- Anything left out on purpose: a later phase, a follow-up slice. -->

</details>
