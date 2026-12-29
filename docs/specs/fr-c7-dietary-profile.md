# FR-C7 — Dietary profile and allergen dual-check

## Invariant

Severe allergies are data, not UI-only warnings. Foods are hard-filtered by allergen tags before the solver (Layer 2). After composition, `assertNoRestrictedFoods` runs again. A coach's manual add, swap or apply-day-to-week obeys the same allergen rule. Neither check is delegated to the LLM. Changing the active profile re-validates the published plan, and publish checks the plan against the client's current dietary profile.

## Acceptance

- Given restrictions that include `ALLERGY_SEVERE` / `allergen:*` codes, When `generatePlan` runs, Then candidate foods exclude overlapping `allergenTags` (`candidatesForRestrictions`).
- Given a restriction whose code the server doesn't know (an allergy or intolerance outside `allergen:` plus `ALLERGENS`, a religious rule outside `religious:` plus `RELIGIOUS_CODES`, or a dislike or preference that isn't `dislike:` or `preferred:` plus a food id), When the profile is saved or previewed or a client is onboarded, Then 422 `VALIDATION_FAILED` names the code and nothing is written. A code of the same type that the client's active profile already holds is accepted, so a client stored with one can still be edited; it stays stored and filters no food.
- Given a composed week that still contains a restricted allergen, When the post-check runs, Then generate returns `ALLERGEN_POSTCHECK_FAILED` (422 at the HTTP boundary) and does not persist a client-facing plan.
- Given a client whose active profile has an `allergen:*` restriction of type `ALLERGY_SEVERE`, `ALLERGY_MILD` or `INTOLERANCE` (the same set `restrictedAllergenCodes` gives the Layer-2 filter), When `PATCH /v1/meal-plans/{id}` adds or swaps in a food tagged with that allergen, or applies a day holding such a food to the week, Then 422 problem+json `ALLERGEN_CONFLICT` (detail `allergen=<code>, foodId=<id>`) and the plan is unchanged: the whole batch of ops rolls back. This holds for `DRAFT` and `NEEDS_REVIEW` plans.
- Given a `PUBLISHED` plan, When `putProfile` writes a new restriction version that the current items violate, Then the plan status becomes `NEEDS_REVIEW` and a HIGH `PLAN_NEEDS_REVIEW` notification is raised.
- Given the body `PUT /v1/clients/{clientId}/dietary-profile` takes, When it is sent to `POST /v1/clients/{clientId}/dietary-profile/preview`, Then the answer says whether that save would move the `PUBLISHED` plan to `NEEDS_REVIEW` (`planFlagged`), names that plan (`plan`: id and version, or null without one) and each conflicting item, and nothing is written. `putProfile` runs the same check (`previewProfile`) after its write, so the two agree on one body. It needs `dietary.write` on the client and a coach account, as the save does.
- Given a `DRAFT` or `NEEDS_REVIEW` plan with an item whose food carries an allergen of the client's current profile, When publish (even with `acknowledgeDrift: true`), Then 422 problem+json `ALLERGEN_CONFLICT` whose detail names each such item, and the plan keeps its status. With the item removed, publish succeeds. `GET /v1/meal-plans/{id}/drift` reports the same check (`allergens`): the codes the generation filtered on before solving, the current allergen codes, and each conflicting item.
- Given Layer-3 narration, When the model names a tracked food absent from that meal, Then `runGuardrails` fails closed (`ungrounded`) and the fallback template is used.

## Proven by

- `packages/modules/src/nutrition/foods.ts` (`candidatesForRestrictions`)
- `packages/modules/src/nutrition/plans.ts` (post-check; `planRestrictionCheck` at publish)
- `apps/api/tests/plan-versions.test.ts` (publish and the current dietary profile)
- `packages/modules/src/nutrition/plan-ops.ts` (`applyAdd`, `applySwap`, `applyDayToWeek`)
- `apps/api/tests/pilot-loop.test.ts` (O16: manual add and swap)
- `packages/modules/src/nutrition/dietary.ts` (`putProfile`, `previewProfile`)
- `apps/api/tests/dietary-preview.test.ts` (the preview: shape, no write, agreement with the save, authorization)
- `packages/modules/src/nutrition/dietary.ts` (`newUnknownRestrictions`)
- `packages/core/src/nutrition/restrictions.ts` / `restrictions.test.ts`
- `packages/ai/src/guardrails.ts`
