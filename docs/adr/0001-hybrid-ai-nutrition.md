# ADR-0001: Hybrid AI nutrition (deterministic numbers + language-only LLM)

- **Status**: Accepted
- **Date**: 2026-08-07
- **Amended by**: [ADR-0024](0024-coach-kitchen-and-ai-plan-tuning.md), accepted 2026-12-10

## Amendment

Amended by ADR-0024 (accepted by the owner 2026-12-10). The five sentences marked "(Amended by ADR-0024.)" below now read as follows; the original wording stays below for the record, and everything else in this ADR stands.

1. **Layer 3:** "Optional LLM, local by default, names meals and writes prep notes. Under ADR-0024 it may also propose food swaps, additions, removals and amounts for a coach to accept, and draft a food record as an unconfirmed draft for a coach to confirm. Schema-constrained; never emits nutrition numbers onto a plan: every plan number is computed in code from food data. Deterministic template fallback for naming; every other job fails closed."
2. **Intended use:** "Coach-facing meal naming and short prep notes, and coach-facing proposals of foods and amounts and drafts of food records, each accepted or confirmed by the coach. Foods and portions on a plan are chosen by Layers 1–2 or by a coach edit, which includes accepting a proposal."
3. **Not for:** "Medical diagnosis, any client-facing chat, putting a food into a plan that is not in the catalog or the coach's confirmed kitchen, computing plan kcal/macros/targets."
4. **Privacy:** "De-identified Layer-3 payloads only (food names, amounts, per-meal targets, restriction codes, structured rules; foods by per-request alias). No PII to the model. Local inference is the default and has no egress, and is the only model that receives the coach's free text. A hosted model is called only for the jobs in ADR-0024, only when the studio setting is on and its consent accepted, with structured requests only."
5. **Non-goal:** "A model that puts a food into a plan that is not in the catalog or the coach's confirmed kitchen, or that applies any change without the coach accepting it" replaces "RAG / multi-agent meal planners that invent foods".

## Context

GymOS generates meal plans for coaching clients. Letting an LLM invent calories or macros is unsafe and unauditable. Coaches still need readable meal names, prep notes, and a review workflow before anything is client-facing. We also need the system to improve from coach edits without turning the model into a medical authority.

## Decision

### Hybrid layers

1. **Layer 1** — Physiology + goal → macro targets (Mifflin–St Jeor / Katch–McArdle, safety floors). Pure code.
2. **Layer 2** — Deterministic meal solver over the food catalog. Seeded, reproducible. Default week mode is **daily_template**: solve one day, clone to days 1–7.
3. **Layer 3** — Optional local LLM (llama.cpp / Qwen) names meals and writes prep notes only. Schema-constrained; never emits nutrition numbers. Deterministic template fallback on any failure. (Amended by ADR-0024.)
4. **Layer 4** — Coach feedback events → food rankings that steer Layer-2 `rankScore`. Later: eval-gated LoRA adapters for narrative style only.

### Human review (mandatory)

- Generation always creates a `DRAFT` (or leaves `NEEDS_REVIEW` when dietary profile invalidates a plan).
- Client-facing publish requires an explicit coach confirm (“I reviewed this plan”).
- Never auto-publish on generate or adjustment apply.
- Off-target day totals after coach edits require a second drift acknowledgment.

### Coach overrides

- Food swap / portion change → macros recomputed from the food DB (`per100g × grams`).
- Coach may override item macros (`macrosSource: coach_override`); audited via `ai_feedback_events`.
- Plan-level safety floors and allergen checks remain engine-owned. Overrides do not bypass allergen filters on `foodId`.

### Learning and change control

- Preference signals: EDIT, SWAP, REGENERATE, PUBLISH_UNCHANGED, ADJUSTMENT_*.
- Ranking formula is deterministic and tested; nightly `learning.ranking-refresh` upserts `food_rankings`.
- Prompt and adapter versions are versioned artifacts. Promote only after offline eval CI green and online metrics (edit_distance, fellBack) not worse than control. Rollback = flip flag / previous GGUF.

### SLOs (initial)

- p95 Layer-3 narrate latency &lt; 8s when local LLM is healthy.
- fellBack rate &lt; 5% when `AI_MODE=local` and circuit is closed.
- Generation never fails solely because the LLM failed.

### System card (intended use)

|                     |                                                                                                                                                                |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Intended use**    | Coach-facing meal naming and short prep notes for plans whose foods and portions were chosen by Layers 1–2 (or coach edit). (Amended by ADR-0024.)             |
| **Not for**         | Medical diagnosis, unsupervised client chat, inventing foods outside the catalog, computing kcal/macros/targets. (Amended by ADR-0024.)                        |
| **Human oversight** | Required before publish.                                                                                                                                       |
| **Privacy**         | De-identified Layer-3 payloads only (food names + grams). No PII to the model. Local inference preferred; no egress from LLM container. (Amended by ADR-0024.) |

### Explicit non-goals

- End-client chat agent
- RAG / multi-agent meal planners that invent foods (Amended by ADR-0024.)
- Free-form medical advice
- Hosted fine-tuning on PII or raw coach notes with names
- Unsupervised auto-publish
- Replacing the adaptive check-in engine with an LLM judge

### Retention

- `raw_llm_output` and `llm_cache` rows: purge after 90 days (worker job).

## Consequences

**Easier:** Auditable nutrition math; safe degradation; coach control; measurable narrative quality; preference learning without model weight updates first.

**Harder:** Two systems (solver + LLM) to operate; coach UX must surface review, swaps, and drift; ranking/LoRA pipelines need ongoing eval discipline.

**Revisit when:** Multi-coach scale demands different quota/concurrency; regulatory requirements change; or offline eval shows narrative quality plateauing without adapters.
