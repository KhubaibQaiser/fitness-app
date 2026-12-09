# ADR-0024: Coach kitchen and AI plan tuning (would amend ADR-0001)

- **Status**: Proposed
- **Date**: 2026-12-09
- **Would amend**: [ADR-0001](0001-hybrid-ai-nutrition.md) (hybrid AI nutrition), in the sentences quoted under "Amendments to ADR-0001". It also conflicts with [ADR-0015](0015-meal-ai-planner-portion-realism-and-coach-overrides.md) D2 and with a line in `AGENTS.md`; see "Open questions for the owner".

**Proposed, not accepted.** Only the owner accepts an ADR. Until he does, ADR-0001 and `AGENTS.md` stand unchanged and bind every PR: no code may rely on this ADR. ADR-0001 is not edited in this PR; the amendments below take effect only when this ADR is accepted, and the PR that accepts it applies them to ADR-0001 (and to `AGENTS.md` and ADR-0015 if the open questions are answered that way).

## Context

ADR-0001 keeps nutrition numbers in code: Layer 1 sets targets, Layer 2 picks foods and grams, and Layer 3, a language model, only names meals and writes prep notes. It lists "RAG / multi-agent meal planners that invent foods" as a non-goal and prefers a local model with no egress.

That design is safe but leaves the coach without control. In the owner's words (2026-12-09), generation is "too brittle"; the planner "often suggests weird meal items like 600g of chicken and 200g of beef qeema in the same meal"; the coach "has to go over the generated meal plan manually item by item"; the food list is small and "adding them means a code change"; and "each coach may have their own set of food items that they prefer so one meal set doesnt fit all coaches". He asked for AI inside the app "to fine tune meals while ensuring clients dietry or allergy or other restrictions".

In the requirements interview for the Plan screen and meal planner rework he chose, each time over a more conservative option put to him:

- the AI may propose foods **and portions** ("AI also sets portions"), over "AI picks what, code picks how much";
- the AI may draft a new food's data for the coach to confirm ("AI fills it in, coach reviews, fine tune if needed, and confirm"), after being advised against AI-suggested calories and allergens;
- the AI is reached through a chat thread per client, over a single instruction box;
- a local model is free, a hosted model is the paid feature, with a per-coach trial allowance that blocks access "completely and securely" when used up.

This is phase 2 of that rework (its own track, with migrations; requirements P2.1 to P2.5 and P2.10). Phase 1 (inside the UI revamp, no migration: household units, options per meal, resize on regenerate, seeded portion caps, one meat per meal) does not depend on this ADR.

## Decision

### 1. The coach kitchen (no model involved)

- A coach owns a kitchen: their own foods, per-food settings over catalog foods (on or off, default household unit, maximum portion `max_units`), go-to meals, and kitchen rules. Each client gets saved client rules.
- Coach-owned foods and rules are scoped to that coach's tenant and are never visible to another coach (ADR-0003 isolation applies to every new table).
- **Rules are data, not model memory.** A rule exists only once the coach confirms it; it is listed and editable; and code enforces it on every generation and every proposal. Only rules of a structured type that code can check are enforced (for example "at most one meat per meal", "exclude food X", "unit for food X is tablespoon"); free text stays narration-only as in ADR-0015 D2.
- **Order of authority:** the client's allergy, intolerance, medical and religious or ethical restrictions (never overridable by a rule, a proposal or a coach acceptance), then the client's rules, then the kitchen's rules, then model suggestions. A rule that would break a restriction is refused with the reason.

### 2. Layer 3 gains two jobs

1. **Proposing plan changes.** For one client's DRAFT (or NEEDS_REVIEW) plan, the model may propose: swap, add or remove a food, and an amount for each food in that food's serving unit. A proposal is data in a fixed schema (a food reference and an amount), never free text that code must interpret.
2. **Drafting a food record** for a food the coach names: energy and macros per 100 g, allergen tags, dietary flags, serving unit and maximum portion. The record does not exist until the coach confirms it.

A hosted model is allowed for these two jobs only, behind a studio setting that is off by default, as the paid tier. The local model stays the default for meal names and prep notes.

### 3. Safety: exactly how each non-negotiable rule still holds

**Numbers come only from the solver and verified data.**

- A proposal carries a food reference and an amount, nothing else. The schema has no field for energy, macros, targets or safety floors; any extra field fails parsing and the proposal is dropped.
- Every amount is clamped in code to the food's `max_units` (the coach's value in the kitchen, else the catalog's) and rounded to the serving unit's step. The clamp is shown on the proposal card.
- Energy and macros of every plan item are computed in code from the food record (`per100g x grams`), exactly as for a manual edit. A model's number is never stored as nutrition on a plan item.
- Code, not the model, computes the result against the meal's share of the Layer-1 targets and the studio's tolerance, and shows "in range" or the difference on the card before the coach decides.
- Targets and safety floors stay in Layer 1. No proposal or rule can change them.
- A model-drafted food record (job 2) is the one place a model writes energy and macro values. They are held as an unconfirmed draft, labelled "AI estimate, check against the label", rejected by code when energy and macros do not agree within a set margin (4/4/9 kcal per gram), and become food data only when the coach confirms them. The record stores who confirmed it and when, and that mark shows wherever the food is used. See open question 1: this conflicts with `AGENTS.md` as written.

**Restrictions are checked by code on every proposal, twice.**

- Check one: a proposed food must be in the client's candidate pool as built by `candidatesForRestrictions` (the same query generation uses), which excludes allergens and applies the religious, ethical and dislike filters (halal status, vegetarian, vegan, no beef, no pork, no alcohol), plus the client's and kitchen's structured rules.
- Check two: the composition after the change must pass `assertNoRestrictedFoods`, the independent allergen post-check generation already runs.
- Both run before a card is shown and again, against current data, when the coach accepts it. A conflict refuses the proposal; no acknowledgement overrides it.
- A model-drafted food has no default for allergens or dietary flags: the coach must pick each, or pick "none". Until confirmed it cannot enter any candidate pool.

**Payloads are de-identified.**

- What may be sent: food names, amounts and serving units, per-meal targets, restriction codes, and the confirmed structured rules. Foods are referenced by short per-request aliases mapped back to ids in code, because food ids are UUIDs and `assertDeidentified` rejects UUIDs.
- What may not be sent: client name, contact details, date of birth, ids, free-text notes, check-in comments. Every payload, local or hosted, passes `assertDeidentified` before it leaves the process.
- The coach's chat messages are free text and can contain a name or a medical detail that today's regex guard does not catch. See open question 3.

**Fails closed.**

- If the payload fails `assertDeidentified`, the model call times out or errors, the reply fails schema parsing, a reference is not in the alias map, the studio setting is off, or the coach's allowance is used up: no proposal is created, nothing is applied, and the thread shows an error or locked state with a retry where a retry makes sense. There is no fallback to sending a less filtered payload, to a different model, or to a client-side gate.
- Meal naming keeps its existing fallback to `fallbackNarrative`. Generation and every manual control work without any model.

**A coach approves everything, and plans stay DRAFT until a coach publishes.**

- Proposals arrive as before-and-after cards; the coach accepts or rejects each. Nothing applies silently. Accepting a card is a coach edit to a draft through the same plan-ops path as a manual edit; it never publishes.
- Publishing keeps the existing review confirmation and drift acknowledgement. Nothing a model produces reaches a client without it.
- Accept and reject are stored as `ai_feedback_events` (new feedback kinds), so Layer 4 learning can use them.
- The thread declines questions that are not about changing this plan, medical questions included.

### 4. Other guardrails

| Risk                                          | Guardrail                                                                                                                                                                                           |
| --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Prompt injection through coach text or a name | Output is parsed against the schema and every reference is looked up in the alias map; anything else is dropped. Rule and message text is sanitised as coach instructions already are (ADR-0015 D2) |
| Hosted spend and the trial                    | A per-coach allowance and a monthly cap enforced on the server, beside the existing generation quota. At the limit the endpoint refuses; the screen shows the locked state                          |
| Egress                                        | The hosted call is the only new outside call and is off unless the studio setting is on. Raw requests and replies fall under the existing 90-day retention                                          |

### 5. Data

New tables in the meal planner's own track: coach-owned foods and per-coach food settings; go-to meals; kitchen rules and client rules; the per-client thread with its proposals and outcomes; PDF settings per coach. The schema is designed in that track's spec, not here.

## Amendments to ADR-0001

Each would take effect only when this ADR is accepted. Everything in ADR-0001 not listed here stays as written.

1. **Layer 3.** Current: "Optional local LLM (llama.cpp / Qwen) names meals and writes prep notes only. Schema-constrained; never emits nutrition numbers. Deterministic template fallback on any failure."
   Proposed: "Optional LLM, local by default, names meals and writes prep notes. Under ADR-0024 it may also propose food swaps, additions, removals and amounts for a coach to accept, and draft a food record for a coach to confirm. Schema-constrained; never emits nutrition numbers onto a plan: every plan number is computed in code from food data. Deterministic template fallback for naming; every other job fails closed."
2. **System card, intended use.** Current: "Coach-facing meal naming and short prep notes for plans whose foods and portions were chosen by Layers 1–2 (or coach edit)."
   Proposed: "Coach-facing meal naming and short prep notes, and coach-facing proposals of foods and amounts and drafts of food records, each accepted or confirmed by the coach. Foods and portions on a plan are chosen by Layers 1–2 or by a coach edit, which includes accepting a proposal."
3. **System card, not for.** Current: "Medical diagnosis, unsupervised client chat, inventing foods outside the catalog, computing kcal/macros/targets."
   Proposed: "Medical diagnosis, any client-facing chat, putting a food into a plan that is not in the catalog or the coach's confirmed kitchen, computing plan kcal/macros/targets."
4. **System card, privacy.** Current: "De-identified Layer-3 payloads only (food names + grams). No PII to the model. Local inference preferred; no egress from LLM container."
   Proposed: "De-identified Layer-3 payloads only (food names, amounts, per-meal targets, restriction codes, structured rules; foods by per-request alias). No PII to the model. Local inference is the default and has no egress; a hosted model is called only for the jobs in ADR-0024 and only when the studio setting is on."
5. **Explicit non-goals.** Current: "RAG / multi-agent meal planners that invent foods"
   Proposed: "A model that puts a food into a plan that is not in the catalog or the coach's confirmed kitchen, or that applies any change without the coach accepting it"

## Alternatives considered

- **Kitchen and structured rules only, no model proposals.** Keeps ADR-0001 whole. Gives coaches control over which foods and how much, but not the chat tuning he asked for. Declined by the owner.
- **The model picks foods, code picks amounts.** The writer's recommendation in the interview: the solver sizes every portion, so no model number reaches a plan even as a proposal. Declined by the owner in favour of "AI also sets portions", with clamps and recomputation as the bound.
- **The coach types a new food's values from the label; the model fills only name, unit and suggested tags.** Keeps "never emit kcal or macros from an LLM" literally true. Declined by the owner in favour of an AI draft the coach confirms. Still available as the answer to open question 1.
- **Local model only.** No egress, no spend, but likely too weak for chat tuning and no paid tier. Declined; local stays free and the default.
- **Model memory instead of rules.** Rejected: cannot be audited or enforced; rules as data replace it.

## Consequences

**Easier:** a coach steers generation instead of repairing it; the food list grows without a code change; a client's rules survive every regeneration; the paid tier has a clear feature.

**Harder:** a second, hosted model path to operate, pay for and evaluate; a larger attack surface (free text into a model that proposes edits); more tables holding health-adjacent data; new `ai_feedback_events` kinds and Layer-4 handling.

**Accepted risk, stated plainly:** letting a model draft energy, allergen and dietary data, and set portions, is weaker than ADR-0001's original line. The guardrails bound it (clamps, recomputation, two restriction checks, coach confirmation, publish), but a coach who confirms a wrong allergen tag or halal status on their own food defeats the check for that food, because both checks trust food data. The owner chose this with that risk put to him.

**Not decided here:** the hosted provider and model; the trial allowance and the monthly cap; whether the local model is good enough to offer any chat tuning for free (a trial on de-identified plans should measure quality and cost first); how long threads are kept; billing.

**Revisit when:** the trial's numbers are in; a client app exists (clients commenting on meals changes what reaches the thread); a regulator or an incident changes what a coach may confirm.

## Open questions for the owner

1. **`AGENTS.md` says "Never emit kcal or macros from an LLM" and "Layer-3 (`packages/ai`) names meals and writes prep notes."** Drafting a food record (job 2) has the model emit kcal and macros per 100 g, and job 1 has it propose portions. Accepting this ADR as written needs `AGENTS.md` changed in the same acceptance PR. The alternative is to narrow job 2 so the coach types label values and the model drafts only name, unit and suggested tags.
2. **ADR-0015 D2 says coach authority is "narration only, never portions or macros", and its alternatives section says putting any selection decision under Layer 3 violates ADR-0001 "unconditionally".** The draft this ADR came from said ADR-0015 D2 stays as it is; it cannot while this ADR stands. ADR-0015 would need the same acceptance-time amendment.
3. **De-identification of free text.** `assertDeidentified` is a regex check for emails, phone numbers, UUIDs, URLs and long digit runs. It does not catch a client's name, a date of birth written in words, or a medical note, and chat messages are free text. Options: send chat text only to the local model; redact the client's known name fields before the call and refuse on a match; or have the model call accept structured intents only. Which one gates the hosted path?
4. **Religious, ethical and medical restrictions after the fact.** The independent second check (`assertNoRestrictedFoods`) covers allergen-type restrictions only; halal, vegetarian and similar are enforced only by the candidate pool. Should a second, independent dietary-flag check be added for proposals, so "never overridable" holds by two checks as allergens do? And may the chat be used at all for a client with a MEDICAL restriction, which today sends a plan to NEEDS_REVIEW?
5. **Hosted provider terms.** Even de-identified, targets and restriction codes are health-adjacent. Should the studio setting carry a consent text, and what provider terms are required (no training on inputs, retention, region)?
6. **Fail-closed rule.** Section 3 states the fail-closed behaviour this ADR proposes for the chat and food-draft paths; the source draft said only that generation never fails because the model failed. Confirm it as written.
