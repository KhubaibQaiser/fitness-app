# ADR-0024: Coach kitchen and AI plan tuning (amends ADR-0001 and ADR-0015)

- **Status**: Accepted
- **Date**: 2026-12-09 (proposed); accepted 2026-12-10 by the owner, Khubaib, with his answers to the six open questions (see "Decisions on the open questions")
- **Amends**: [ADR-0001](0001-hybrid-ai-nutrition.md) (hybrid AI nutrition), in the sentences quoted under "Amendments to ADR-0001"; [ADR-0015](0015-meal-ai-planner-portion-realism-and-coach-overrides.md) D2 and its alternatives sentence on Layer 3; and the nutrition line of `AGENTS.md`. Each carries an "Amended by ADR-0024" note.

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

1. **Proposing plan changes.** For one client's DRAFT or NEEDS_REVIEW plan, the model may propose: swap, add or remove a food, and an amount for each food in that food's serving unit. A proposal is data in a fixed schema (a food reference and an amount), never free text that code must interpret.
2. **Drafting a food record** for a food the coach names: energy and macros per 100 g, allergen tags, dietary flags, serving unit and maximum portion. The record is an unconfirmed draft until the coach confirms it, and is not food data before then.

A hosted model is allowed for these two jobs only, behind a studio setting that is off by default, as the paid tier, and receives structured requests only (decision 3). The local model stays the default for meal names and prep notes, and is the only model that receives the coach's free chat text.

### 3. Safety: exactly how each non-negotiable rule still holds

**Numbers on a plan come only from the solver and verified data.**

- A proposal carries a food reference and an amount, nothing else. The schema has no field for energy, macros, targets or safety floors; any extra field fails parsing and the proposal is dropped.
- Every amount is clamped in code to the food's `max_units` (the coach's value in the kitchen, else the catalog's) and rounded to the serving unit's step. The clamp is shown on the proposal card.
- Energy and macros of every plan item are computed in code from the food record (`per100g x grams`), exactly as for a manual edit. A model's number is never stored as nutrition on a plan item.
- Code, not the model, computes the result against the meal's share of the Layer-1 targets and the studio's tolerance, and shows "in range" or the difference on the card before the coach decides.
- Targets and safety floors stay in Layer 1. No proposal or rule can change them.
- A model-drafted food record (job 2) is the one place a model writes energy and macro values, and the one exception to `AGENTS.md`'s "Never emit kcal or macros from an LLM". The values are held as an unconfirmed draft, labelled "AI estimate, check against the label", rejected by code when energy and macros do not agree within a set margin (4/4/9 kcal per gram), and usable only after the coach confirms them. The record stores who confirmed it and when, and that mark shows wherever the food is used. An unconfirmed draft cannot enter any candidate pool or plan.

**Restrictions are checked by code on every proposal, by two independent checks each.**

- Check one, the candidate pool: a proposed food must be in the client's candidate pool as built by `candidatesForRestrictions` (the same query generation uses), which excludes allergens and applies the religious, ethical and dislike filters (halal status, vegetarian, vegan, no beef, no pork, no alcohol), plus the client's and kitchen's structured rules.
- Check two, independent post-checks on the composition after the change: `assertNoRestrictedFoods`, the allergen post-check generation already runs, and a new dietary-flag post-check (halal, vegetarian, vegan, no beef, no pork, no alcohol and the like). So religious and ethical restrictions hold by two checks, as allergens do.
- All checks run before a card is shown and again, against current data, when the coach accepts it. A conflict refuses the proposal; no acknowledgement overrides it.
- A model-drafted food has no default for allergens or dietary flags: the coach must pick each, or pick "none". Until confirmed it cannot enter any candidate pool.
- **Clients with a MEDICAL restriction.** The owner allowed AI chat for these clients (the coordinator had recommended no chat for them). What still protects such a client: restrictions are never overridable by a rule, a proposal or a coach acceptance; both checks run before a card is shown and again on accept; the plan stays NEEDS_REVIEW as today; and only a coach publishes.

**Payloads are de-identified, and hosted models get structured requests only.**

- The coach's free chat text goes only to the local model. A hosted model receives only fixed-format requests: foods by alias, amounts, units, per-meal targets, restriction codes and the confirmed structured rules; never the coach's words.
- Foods are referenced by short per-request aliases mapped back to ids in code, because food ids are UUIDs and `assertDeidentified` rejects UUIDs.
- What may not be sent to any model: client name, contact details, date of birth, ids, free-text notes, check-in comments. Every payload, local or hosted, passes `assertDeidentified` before it leaves the process.

**Fails closed.**

- If the payload fails `assertDeidentified`, the model call times out or errors, the reply fails schema parsing, a reference is not in the alias map, the studio setting is off, or the coach's allowance is used up: no proposal or food draft is created, nothing is applied, and the thread shows an error or locked state with a retry where a retry makes sense. There is no fallback to sending a less filtered payload, to a different model, or to a client-side gate.
- Meal naming keeps its existing fallback to `fallbackNarrative`. Ordinary plan generation still never fails because the model failed, and every manual control works without any model.

**A coach approves everything, and plans stay DRAFT until a coach publishes.**

- Proposals arrive as before-and-after cards; the coach accepts or rejects each. Nothing applies silently. Accepting a card is a coach edit to a draft through the same plan-ops path as a manual edit; it never publishes.
- Publishing keeps the existing review confirmation and drift acknowledgement. Nothing a model produces reaches a client without it.
- Accept and reject are stored as `ai_feedback_events` (new feedback kinds), so Layer 4 learning can use them.
- The thread declines questions that are not about changing this plan, medical questions included.

### 4. Other guardrails

| Risk                                          | Guardrail                                                                                                                                                                                                                                                                                                                         |
| --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Prompt injection through coach text or a name | Output is parsed against the schema and every reference is looked up in the alias map; anything else is dropped. Coach text reaches only the local model. Rule and message text is sanitised as coach instructions already are (ADR-0015 D2)                                                                                      |
| Hosted spend and the trial                    | A per-coach allowance and a monthly cap enforced on the server, beside the existing generation quota. At the limit the endpoint refuses; the screen shows the locked state                                                                                                                                                        |
| Egress and provider terms                     | The hosted call is the only new outside call. The studio setting is off by default and shows a consent text the coach must accept. A provider is allowed only if its terms state no training on inputs, inputs kept at most 30 days, and the processing region. Raw requests and replies fall under the existing 90-day retention |

### 5. Data

New tables in the meal planner's own track: coach-owned foods and per-coach food settings (with who confirmed a food and when); go-to meals; kitchen rules and client rules; the per-client thread with its proposals and outcomes; PDF settings per coach. The schema is designed in that track's spec, not here.

## Decisions on the open questions

The owner, Khubaib, answered each question himself on 2026-12-10 and chose "Accept now, as answered".

1. **New food data** (`AGENTS.md` says "Never emit kcal or macros from an LLM"). His pick: "AI drafts numbers, coach confirms". The model may draft a new food's energy and macros per 100 g as an unconfirmed draft, labelled "AI estimate, check against the label", rejected by code when energy and macros disagree beyond the set margin, usable only after the coach confirms, with who confirmed and when stored and shown. `AGENTS.md` gets exactly this one exception, written narrowly.
2. **Proposals and ADR-0015 D2.** His pick: "Yes, amend ADR-0015 (Recommended)". The model may propose food swaps and portion amounts for a DRAFT or NEEDS_REVIEW plan; code clamps every amount, computes every energy and macro figure, and checks restrictions; a model's number is never stored as nutrition on a plan item. ADR-0015 D2 is amended accordingly.
3. **Privacy of free text.** His pick: "Structured requests only (Recommended)". Free chat text goes only to the local model. A hosted model receives only fixed-format requests (foods by alias, amounts, units, per-meal targets, restriction codes, confirmed structured rules), never the coach's words. Every payload still passes `assertDeidentified`.
4. **Restrictions.** His pick: "Add a 2nd check, allow medical". A second, independent dietary-flag check is added for proposals, so religious and ethical restrictions hold by two checks as allergens do. AI chat is allowed for a client with a MEDICAL restriction; the plan is still marked NEEDS_REVIEW as today. The coordinator had recommended no chat for these clients; the owner chose to allow it. What still protects them is stated in decision 3.
5. **Hosted provider.** His pick: "Consent text + strict terms (Recommended)". The studio setting is off by default, shows a consent text the coach must accept, and a provider is allowed only if its terms state: no training on inputs, inputs kept at most 30 days, and the processing region.
6. **Fail-closed.** His pick: "Confirm as written (Recommended)". Decision 3's fail-closed behaviour stands: a model failure, timeout or unparseable answer shows an error and changes nothing on the chat and food-draft paths; ordinary plan generation still never fails because the model failed.

## Amendments to ADR-0001

Applied to ADR-0001 on acceptance, as an "Amended by ADR-0024" note there. Everything in ADR-0001 not listed here stays as written.

1. **Layer 3.** Was: "Optional local LLM (llama.cpp / Qwen) names meals and writes prep notes only. Schema-constrained; never emits nutrition numbers. Deterministic template fallback on any failure."
   Now: "Optional LLM, local by default, names meals and writes prep notes. Under ADR-0024 it may also propose food swaps, additions, removals and amounts for a coach to accept, and draft a food record as an unconfirmed draft for a coach to confirm. Schema-constrained; never emits nutrition numbers onto a plan: every plan number is computed in code from food data. Deterministic template fallback for naming; every other job fails closed."
2. **System card, intended use.** Was: "Coach-facing meal naming and short prep notes for plans whose foods and portions were chosen by Layers 1–2 (or coach edit)."
   Now: "Coach-facing meal naming and short prep notes, and coach-facing proposals of foods and amounts and drafts of food records, each accepted or confirmed by the coach. Foods and portions on a plan are chosen by Layers 1–2 or by a coach edit, which includes accepting a proposal."
3. **System card, not for.** Was: "Medical diagnosis, unsupervised client chat, inventing foods outside the catalog, computing kcal/macros/targets."
   Now: "Medical diagnosis, any client-facing chat, putting a food into a plan that is not in the catalog or the coach's confirmed kitchen, computing plan kcal/macros/targets."
4. **System card, privacy.** Was: "De-identified Layer-3 payloads only (food names + grams). No PII to the model. Local inference preferred; no egress from LLM container."
   Now: "De-identified Layer-3 payloads only (food names, amounts, per-meal targets, restriction codes, structured rules; foods by per-request alias). No PII to the model. Local inference is the default and has no egress, and is the only model that receives the coach's free text. A hosted model is called only for the jobs in ADR-0024, only when the studio setting is on and its consent accepted, with structured requests only."
5. **Explicit non-goals.** Was: "RAG / multi-agent meal planners that invent foods"
   Now: "A model that puts a food into a plan that is not in the catalog or the coach's confirmed kitchen, or that applies any change without the coach accepting it"

## Alternatives considered

- **Kitchen and structured rules only, no model proposals.** Keeps ADR-0001 whole. Gives coaches control over which foods and how much, but not the chat tuning he asked for. Declined by the owner.
- **The model picks foods, code picks amounts.** The writer's recommendation in the interview: the solver sizes every portion, so no model number reaches a plan even as a proposal. Declined by the owner in favour of "AI also sets portions", with clamps and recomputation as the bound.
- **The coach types a new food's values from the label; the model fills only name, unit and suggested tags.** Keeps "never emit kcal or macros from an LLM" literally true. Declined by the owner in favour of "AI drafts numbers, coach confirms".
- **Coach free text to a hosted model, with name redaction.** Declined in favour of "Structured requests only": a regex guard cannot catch every name or medical note.
- **No AI chat for clients with a MEDICAL restriction.** The coordinator's recommendation. Declined by the owner ("Add a 2nd check, allow medical").
- **Local model only.** No egress, no spend, but likely too weak for chat tuning and no paid tier. Declined; local stays free and the default.
- **Model memory instead of rules.** Rejected: cannot be audited or enforced; rules as data replace it.

## Consequences

**Easier:** a coach steers generation instead of repairing it; the food list grows without a code change; a client's rules survive every regeneration; the paid tier has a clear feature.

**Harder:** a second, hosted model path to operate, pay for and evaluate; a larger attack surface (free text into a local model that proposes edits); more tables holding health-adjacent data; a new dietary-flag post-check; new `ai_feedback_events` kinds and Layer-4 handling.

**Accepted risk, stated plainly:** letting a model draft energy, allergen and dietary data, and set portions, is weaker than ADR-0001's original line. The guardrails bound it (clamps, recomputation, two restriction checks, coach confirmation, publish), but a coach who confirms a wrong allergen tag or halal status on their own food defeats the checks for that food, because both checks trust food data. Allowing chat for clients with a MEDICAL restriction adds proposals for the clients most at risk; they rest on the same checks, NEEDS_REVIEW and coach publishing. The owner chose both with these risks put to him.

**No code relies on this ADR yet.** Nothing is built until phase 2's own tasks and spec are written; phase 2 has migrations and is its own track, outside the UI revamp.

**Not decided here:** the hosted provider and model (within decision 4's terms); the consent text's wording; the trial allowance and the monthly cap; the energy and macro agreement margin's exact tolerance; whether the local model is good enough to offer any chat tuning for free (a trial on de-identified plans should measure quality and cost first); how long threads are kept; billing.

**Revisit when:** the trial's numbers are in; a client app exists (clients commenting on meals changes what reaches the thread); a regulator or an incident changes what a coach may confirm.
