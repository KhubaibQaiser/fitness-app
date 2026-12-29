# FR-C6 — Plan generate, edit, publish

## Invariant

Generation always creates a `DRAFT` (or leaves `NEEDS_REVIEW` when a later dietary write invalidates a published plan). The LLM never writes kcal or macros. Publish requires `reviewed: true` on the request body and at least one item, and checks the plan against the client's current dietary profile (FR-C7). A day off target or with no items requires `acknowledgeDrift: true`. A client has at most one live (`PUBLISHED`) version.

## Acceptance

- Given a successful generate, When the row is read, Then status is `DRAFT` and item macros come from `food_db` (or an audited `coach_override`), not from Layer-3 output.
- Given generate with `AI_MODE=fallback` or a Layer-3 timeout/guardrail fail, When generate returns, Then meal names come from `fallbackNarrative` and a `DRAFT` still exists (`fellBack` / template path). Generation must not fail solely because the LLM failed.
- Given the client's newest version is a `DRAFT` with no items, When generate succeeds, Then that draft is filled in place (same id, version and creation date) and no second `DRAFT` is left (O17). Any other newest version gets a new version after it.
- Given a `DRAFT`, When `POST /v1/meal-plans/{id}/publish` omits `reviewed: true` or sends no body, Then 422 `VALIDATION_FAILED` (Zod: `publishBody.reviewed` is `z.literal(true)`) and the plan stays a draft. Domain `REVIEW_REQUIRED` is 422 if the service is called with `reviewed: false`.
- Given a `DRAFT` with a day (1–7) whose totals sit outside tenant kcal/macro tolerance, or a day with no items, When publish without `acknowledgeDrift: true`, Then 422 `DRIFT_ACK_REQUIRED` with those days in `detail` (O17).
- Given a `DRAFT` or `NEEDS_REVIEW` plan with no items, When publish (even with `acknowledgeDrift: true`), Then 422 problem+json `PLAN_EMPTY` and the plan keeps its status. The coach editor offers no Publish while the plan has no items.
- Given a publish that carries `shown` (every food of the reviewed plan, by item id, food and amount to a tenth of a gram), When the plan holds anything else, Then 409 `PLAN_CHANGED` and the plan keeps its status. Calories and macros are not compared. Without `shown` the plan is not compared.
- Given a publish succeeds, When the client's other versions are read, Then the old live version and any `NEEDS_REVIEW` version are `SUPERSEDED`.
- Given a version, When `GET /v1/meal-plans/{id}/drift`, Then each day 1–7 has its kcal, macros and fiber, whether it is in band (the rule publish applies; an empty day never is), and the days in band, plus the dietary-profile check publish runs.
- Given a version, When `GET /v1/meal-plans/{id}/diff`, Then it lists the changes from the client's live version (`diffPlanItems`); without a live version, `live` is null and there are no entries. Meals are matched by kind, and two snacks by the foods they share, so a meal that only moved is not a change. An entry names the meal's place in this version, or in the live version when the meal is only there.
- Given a `DRAFT`, When `DELETE /v1/meal-plans/{id}`, Then 204, the plan becomes `ARCHIVED` with its items kept, an audit entry is written, and the version list leaves it out. Any other status answers 422 `PLAN_NOT_DISCARDABLE`.
- Given the plan reads (`GET /v1/clients/{clientId}/meal-plans`, `GET /v1/meal-plans/{id}`), Then each version carries its `mealCount` (its generation's, or the one its last snack change stored) and the check-in it came from (`checkIn`, null when generated from the goal), and the version its meals were copied from (`startedFrom`), with ISO timestamps.
- Given `regenerateMeal`, When it picks the meal's template, Then it uses the plan's `mealCount`, and any meal of that pattern can be regenerated, an empty one included. The coach editor still infers the pattern from the items until S06 moves onto `mealCount`.
- Given a `PUBLISHED` plan, When `PATCH /v1/meal-plans/{id}`, Then 422 `PLAN_NOT_EDITABLE`.
- Given an added food, a removed option or one new meal, When the request carries `shown` (the option's foods on screen, by item id and food) and they are not what the option holds now, Then 409 `PLAN_CHANGED` and nothing is saved. Amounts are not compared. Without `shown` the option is not compared.
- Given a swap on a `DRAFT`, When the food exists, Then macros are recomputed as `per100g × grams` and an `ai_feedback_events` row of kind `SWAP` is written.
- Given an editable plan of 3 or 4 meals, When `POST /v1/meal-plans/{id}/snacks`, Then it has one more snack and `mealCount` goes up by one. The first snack is between lunch and dinner; with a second one, the first moves to the morning and the new one is in the afternoon. The planner fills the new snack with one option, or leaves it empty when it finds none in range (`snack.empty`). At 5 meals: 422 `SNACK_LIMIT`.
- Given a client who is under 16, pregnant or has a medical restriction, When a snack is added without `override.reason` (5 to 500 characters), Then 403 `BLOCKED_REQUIRES_OVERRIDE`, each time. The reason is kept in the audit log. Removing a snack never asks. The client is read again before the snack is stored.
- Given an editable plan of 4 or 5 meals, When `POST /v1/meal-plans/{id}/snacks/remove`, Then the snack and its options are gone, `mealCount` goes down by one, and a snack that stays is between lunch and dinner. A `mealIndex` that is not a snack: 422 `SNACK_NOT_FOUND`.
- Given a snack change, When the other options are off their meal's new target, Then their amounts are resized with the same foods. An option whose foods can't reach the new energy, or that holds a `coach_override`, keeps its foods and amounts and is named in `notResized`. An option that still fits is not changed. The day's targets stay, and nothing counts in the monthly limit.
- Given a snack change, When `mealCount` or `shown` is not what the plan holds, or the plan changes meanwhile, Then 409 `PLAN_CHANGED` and nothing is saved. After a snack change every item has a new id, so a request made from the plan before it is refused the same way.
- Given a live version and no draft with meals, When `POST /v1/meal-plans/{id}/draft`, Then a `DRAFT` has its name, `mealCount`, options, foods and typed macros. Options off their meal's new target are resized as after a snack change, and `notResized` names those that can't be. The live version does not change. An empty newest draft is filled in place and keeps its own name if it has one.
- Given a live version, When a new draft is started, Then its targets are made today from the goal and the latest weight. If the live version's targets come from a check-in, they are kept, also through copies and new meals, until a new goal is made, or the goal type, pace, activity, start weight or typed calories of the goal change, after the check-in was applied. A goal saved with none of those changed (only another target weight, or calories worked out again after a birthday) keeps them. The change is read from the goal's entries in the audit log, so those entries must stay. A kept energy outside today's safe range (the one a check-in uses) moves to its nearest end, with the protein kept.
- Given a client with a live version (`PUBLISHED`, else `NEEDS_REVIEW`), When a whole new plan is generated, Then its targets follow the same rule as a new draft's. An applied check-in brings its own targets.
- Given a whole new plan or new meals, When the meals are stored, Then the client and the food rules are read again, with the same answers as at the start of the request.
- Given a client with a draft that has meals, When a new draft is started, Then 409 `DRAFT_EXISTS` with that draft's id in `detail` (`planId=...`), and nothing changes. Two requests at once make one draft. A version that is not `PUBLISHED`: 409 `PLAN_NOT_LIVE`.
- Given a live version with a food the client may no longer eat, When a new draft is started, Then the food is copied, `GET .../drift` names it, and publish refuses it (422 `ALLERGEN_CONFLICT` or `FOOD_RULE_CONFLICT`).
- Given a client who is under 16, pregnant or has a medical restriction, When a new draft is started without `override.reason`, Then 403 `BLOCKED_REQUIRES_OVERRIDE`. The reason is stored as for generate.
- Given a client whose activity level is not one of the five known ones, When targets are made (generate or a new draft), Then 422 `CLIENT_PROFILE_INCOMPLETE` names `activityLevel`.
- Given a new draft made from a live version, When the monthly plan limit is counted, Then it does not count, and a gym at its limit can still start one. New meals made in that draft count, and clear `startedFrom`. A copy that is published without an edit writes no `PUBLISH_UNCHANGED` event, and copies are left out of the generation rates.
- Given a plan's PDF, Then one snack is called "Snack" and two are "Morning snack" and "Afternoon snack" by their place in the plan, also when one of them is empty.

## Proven by

- `packages/modules/src/nutrition/plans.ts` (`generatePlan`, `publishPlan`, `patchPlan`, `planDrift`, `diffAgainstLive`, `discardPlan`)
- `packages/modules/src/nutrition/plan-snacks.ts`, `plan-snacks.test.ts`, `apps/api/tests/plan-snacks.test.ts` (adding and removing a snack)
- `packages/modules/src/nutrition/plan-new-draft.ts`, `plan-new-draft.test.ts`, `apps/api/tests/plan-new-draft.test.ts` (a new draft from the live version)
- `packages/ai/src/narrate.ts` (fail-closed fallback)
- `apps/api/tests/pilot-loop.test.ts`, `apps/api/tests/plan-versions.test.ts`
- `packages/modules/src/nutrition/plan-ops.test.ts` (if present) / `plan-ops.ts`
