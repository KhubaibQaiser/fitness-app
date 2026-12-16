# Kitchen: coach-owned foods, caps, patterns and rules (ADR-0024 phase 2)

- **Status**: Proposed. Nothing here is built. Every table, column and migration below is a proposal; the owner decides each open item in section 8 before any Kitchen code is written.
- **Date**: 2026-12-16
- **ADR**: [ADR-0024](../adr/0024-coach-kitchen-and-ai-plan-tuning.md) (Accepted 2026-12-10). Also bound by [ADR-0001](../adr/0001-hybrid-ai-nutrition.md), [ADR-0003](../adr/0003-shared-schema-tenant-isolation.md), [ADR-0015](../adr/0015-meal-ai-planner-portion-realism-and-coach-overrides.md), [ADR-0026](../adr/0026-meal-targets-and-patterns.md) and [ADR-0029](../adr/0029-security-and-tenancy-hardening.md).
- **Owner rulings this spec follows (2026-12-16)**: "Kitchen today"; keep the engine bench (PR 522); skip the separate engine logic fixes (one meat per meal, a large meal's protein, meal shares), because they become Kitchen rules and patterns; no Kitchen code until the owner approves the schema. Also the reach check stays (O370, section 3.9) and Kitchen lives inside a renamed Settings screen (O371, section 3.10).
- **Code read**: `main` at f0cacfd2. Line numbers below are from that commit.

Unlike the other specs in this folder, this one describes behaviour that does not exist yet. When each PR in section 7 lands, the part it builds moves into "current behaviour" in the same PR, with its tests cited.

## Invariant

Kitchen changes only **where the engine's inputs come from**: which foods are candidates, each food's cap and serving unit, the meal template (shares and patterns) and a set of structured rules. It never changes who owns the numbers. Layers 1 and 2 compute every target, portion, kcal and macro; Layer 3 never puts a number on a plan; plans stay `DRAFT` until a coach publishes; allergen and dietary restrictions are checked in code before and after every solve, and no Kitchen setting or rule can loosen them. A coach's kitchen is never visible to another coach: every reader of foods, rules and patterns is scoped to the catalog plus the principal's own kitchen (3.1, K1-14).

## 1. Scope, in phases

| Phase                               | What                                                                                                                                                                                                                                                                                                                                                                                        | Model involved                            | Depends on                                                           |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- | -------------------------------------------------------------------- |
| **K0: catalog and plan groundwork** | Unique food names and the duplicate cleanup (issue 523); a deterministic native serving unit; the meal template stored on each plan (`planDrift` reads it); an id-free tie-break in the pool (issue 524). No coach-visible change.                                                                                                                                                          | none                                      | this spec approved                                                   |
| **K1: Kitchen core**                | Coach-owned foods; per-coach settings over catalog foods (on or off, default unit, cap); per-coach meal patterns and shares; go-to meals; kitchen rules; per-client rules; the read-only reach check (O370) and a reachability report before generation; Kitchen inside Settings (O371). Kitchen screens and the client-rules UI, designed first (Fable mocks, owner approval), then built. | none                                      | K0; ADR-0029 T5a and T6a for the second (RLS) wall, see decision D18 |
| **K2: AI tuning**                   | ADR-0024 decision 2: the per-client chat thread, proposals as cards, AI-drafted food records, hosted model behind the studio setting, trial allowance.                                                                                                                                                                                                                                      | local model by default; hosted model paid | K1. Its own spec section and PRs, written after K1 ships             |
| **K3: coach PDF**                   | Requirement P2.6: PDF templates with the coach's look and standing notes; AI writes words only.                                                                                                                                                                                                                                                                                             | local model for words                     | K1                                                                   |

This spec designs K0 and K1 in full. K2 and K3 are listed so the K1 schema does not block them; their tables are named in section 3.7 but not designed.

Out of scope here (tracked elsewhere): options per meal as a real column (P2.7), meal feedback notes (P2.8), cross-client results (P2.9), billing.

## 2. Today's engine inputs and where each comes from

The solver (`packages/core/src/nutrition/solver.ts`) is pure. Everything it decides follows from four inputs.

| Engine input                | Type (core)                                              | Comes from today                                                                                                                                                                                      | Code                                                                 |
| --------------------------- | -------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| Candidate foods             | `CandidateFood[]` (`solver.ts:23-49`)                    | `candidatesForRestrictions` reads the global `foods` table, filtered in SQL by budget tier, prep time, allergens, halal, vegetarian, vegan, no beef, no pork, no alcohol and `dislike:<foodId>` codes | `packages/modules/src/nutrition/foods.ts:75-246`                     |
| Per-food cap                | `CandidateFood.maxUnits`, in units of `servingUnits[0]`  | `foods.max_units` (nullable); when null the solver uses `round(250 g / unit)`, clamped 0.5..8                                                                                                         | `solver.ts:366`, `396-400`; `foods.ts:244`                           |
| Native unit (the step unit) | `CandidateFood.servingUnits[0]`                          | `food_serving_units` rows, read with **no `ORDER BY`**                                                                                                                                                | `foods.ts:9-29`, `solver.ts:441`                                     |
| Ranking                     | `rankScore`, `rankBySlot`                                | global `food_rankings` (by food, slot, goal); `preferred:<foodId>` boost; variety penalty from the last 3 plans                                                                                       | `foods.ts:153-243`                                                   |
| Meal template               | `SolverConfig.template` (shares, patterns, macro shapes) | never passed: `MEAL_TEMPLATES[mealCount]` from core; `mealCount` from the request or the studio's `aiConfig.mealCount`                                                                                | `solver.ts:124-129`, `220-224`, `660-661`; `plans.ts:147`, `273-285` |
| Tolerances                  | `SolverConfig`                                           | studio-wide `aiConfig.kcalTolerancePct`, `macroTolerancePct`                                                                                                                                          | `packages/modules/src/tenancy/manifest.ts:64-65`                     |

After the solve: `assertNoRestrictedFoods` (`solver.ts:962`, called at `plans.ts:294`) is the independent allergen check; coach edits re-run it (`plan-ops.ts:115`). Publish re-reads the template as `MEAL_TEMPLATES[mealCount]`, where `mealCount` is read back from `plan_generations.config` (`plans.ts:505`, `1092-1108`).

## 3. The engine contract: how each Kitchen entity feeds the engine

The solver keeps its maths (portion steps, ceilings, bands, search, `portionMacros`). Kitchen adds five small, additive seams to core, all pure input filters or scorers, and new post-checks. Each is a no-op when unused, so the bench stays byte-identical until a Kitchen input is set (section 6).

| Seam                                                | Where                                     | Used by                                   |
| --------------------------------------------------- | ----------------------------------------- | ----------------------------------------- |
| `PatternChoice.foodIds`                             | `poolsFor` filter                         | go-to meals (3.3), `require_food_at_slot` |
| `CandidateFood.mealSlots`                           | `poolsFor` filter on `meal.slot`          | the coach's "use it at" (3.1, D21)        |
| `CandidateFood.tags` and `SolverConfig.plateLimits` | plate search                              | `max_per_meal` (3.4)                      |
| a non-meat protein selector on a pattern part       | `poolsFor` (choice carries `excludeTags`) | `large_meal_extra_protein` (3.4)          |
| a slot-scoped rank boost                            | `foods.ts` ranking, not core              | `prefer_food { slot }` (3.4)              |

### 3.1 Coach foods and settings feed `CandidateFood`

`candidatesForRestrictions` gains the coach (and the client, for client rules) as inputs. For each food the pool resolves:

| `CandidateFood` field                                    | Resolved as                                                                                                                                                                                                                                                                                                     |
| -------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| membership                                               | catalog foods not switched off in the coach's settings, plus the coach's own non-archived foods; then every restriction filter exactly as today (they run first and are unchanged); then client rules `exclude_food`                                                                                            |
| `maxUnits`                                               | resolved **unit first, then cap** (below): the first of client rule `max_portion`, coach setting `max_units`, catalog `foods.max_units` whose stored unit equals the resolved unit, else the solver fallback (ADR-0024 decision 1's order of authority; D11 for whether a client value may raise a kitchen cap) |
| `servingUnits[0]`                                        | resolved first: client rule `servingUnitId` ?? coach setting `serving_unit_id` ?? the food's native unit (`foods.native_unit_id`, section 4.2). A cap is stored with the unit it is counted in (D4); it is used only when that unit is the resolved one                                                         |
| `rankScore`, `rankBySlot`                                | as today, plus a client rule `prefer_food` uses the existing `PREFERRED_RANK_BOOST`; how coach-owned foods rank against catalog foods is D19                                                                                                                                                                    |
| `allowedSlots`                                           | unchanged: the catalog's pattern tagging (`foods.allowed_slots`), which the engine matches against `PatternChoice.slots`, not against the meal being filled (`solver.ts:470-471`). The coach's "use it at" is a different field, `mealSlots`, matched against `meal.slot` (D21)                                 |
| `mealSlots` (new, optional)                              | the coach's "use it at" (`coach_food_settings.meal_slots`, or `foods.meal_slots` on a coach food); unset means any meal. A setting only changes where a food may be picked; it never touches nutrition or restriction data                                                                                      |
| everything else (`per100g`, `allergenTags`, `foodGroup`) | the food row itself. Kitchen never overrides nutrition data, allergen tags or dietary flags of a catalog food                                                                                                                                                                                                   |

**Unit-first cap resolution.** The cap and the unit are one pair, so the pool resolves the unit before any cap. A cap stored in another unit is converted through grams (`cap_g = max_units × unit.grams`, then `floor(cap_g / chosen.grams × 2) / 2`) or, if it cannot be converted exactly, dropped for the solver fallback. Two traps this avoids: when a coach picks a unit but sets no cap, the chain would otherwise fall to `foods.max_units`, which is in the native unit (`solver.ts:441-458`); and a client `max_portion` carries its own `servingUnitId`, which becomes `servingUnits[0]` for that client's solve. `UNIT_MAX = 8` (`solver.ts:363`) clamps every cap in units, so a coach who picks "g" gets at most 8 g; the API refuses a unit whose `grams` makes the clamp meaningless (D4).

Restriction filters stay the first conditions in the query and are never conditional on a Kitchen setting. A coach setting or rule can never loosen a restriction. It can remove a food, set a cap, choose a unit, change a rank, or (a client rule only, D11) override a kitchen preference, but never reintroduce a restricted food.

**Kitchen visibility on every reader.** Required authorisation in the design: `listFoods` (`foods.ts:41`, behind `GET /v1/foods`) and `foodsById` (`foods.ts:249`, used by plan-ops and check-ins) are scoped to `owner_coach_id IS NULL OR (org_id = principal.org AND owner_coach_id = principal.coach)`, with a negative test that a second coach and a coach in another organisation get no coach food by list, by id or by search (PR K1-14). Rule params, go-to meal items and reach-check bodies that name a food id pass the same visibility check on write and on use (3.4, 3.9).

### 3.2 Patterns and shares feed `SolverConfig.template`

A coach meal pattern is a stored `MealTemplateEntry[]` (slot, share, pattern parts, optional `macroShape`), validated at the API boundary by a zod schema that mirrors the core type, and by `mealTargets` (which already throws when shares do not sum to 1, `solver.ts:281-283`). `generatePlan` passes it as `SolverConfig.template` (the seam ADR-0026 decision 5 built). With no coach pattern, the house default `MEAL_TEMPLATES[mealCount]` is used, as today.

The template actually solved is stored on the plan (section 4.5), and `planDrift`, `planMeals`, `regenerateMeal` and the PDF read it from there instead of `MEAL_TEMPLATES[mealCount]`. This is required before any coach pattern can reach a plan, or publish would measure a different template than the engine solved (`plans.ts:1104-1106`; ADR-0026 consequences).

### 3.3 Go-to meals feed a pattern entry

A go-to meal is a named, fixed list of foods for one slot. To size it, it becomes one `MealTemplateEntry` whose parts each have a single-food choice. Core gains one optional field:

```ts
// packages/core/src/nutrition/solver.ts (proposed, additive)
export type PatternChoice = {
  readonly group: FoodGroup;
  readonly slots: readonly MealSlot[];
  /** When set, only these foods may fill the part (a go-to meal, a rule). */
  readonly foodIds?: readonly string[];
};
```

`poolsFor` (`solver.ts:461-489`) adds `&& (choice.foodIds === undefined || choice.foodIds.includes(f.id))` to its filter. The portion search is unchanged: each food still moves in half-unit steps up to its ceiling and the meal is judged against its band. If a go-to meal's food is not in the client's pool (an allergen, a client rule), that part has no candidates: a required part fails closed with `NO_CANDIDATES`, exactly as today, and the coach sees which food was removed and why. How go-to meals are used in generation is D10.

**The meal-slot filter (second seam).** `allowedSlots` is a pattern tag, not "the meal being filled": mains pull fruit through `one('fruit', 'snack')` (`solver.ts:183`), breakfast falls back to `one('protein', 'lunch', 'dinner')` (`solver.ts:172`) and snacks pull `one('protein', 'breakfast')`. Filtering on it would remove a fruit from every meal when "use it at: lunch" is set, and "snack only" would not keep a food out of lunch. So core gains an optional `CandidateFood.mealSlots?: readonly MealSlot[]`, and `poolsFor` adds `&& (f.mealSlots === undefined || f.mealSlots.includes(meal.slot))`. `allowedSlots` stays catalog tagging and is not overridden by any coach setting. With `mealSlots` unset the filter is a no-op.

### 3.4 Rules feed the pool, the template, a plate constraint and a post-check

Only rule kinds that code can check exist (ADR-0024 decision 1). Proposed v1 kinds (the list itself is D11). Rule params carry real foreign-key columns, not jsonb ids (4.7):

| Kind                       | Scope             | Params (zod-validated)                | Engine effect                                                                                                         | Post-check                 |
| -------------------------- | ----------------- | ------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | -------------------------- |
| `exclude_food`             | client            | `{ foodId }`                          | SQL pool filter, after restrictions                                                                                   | food not in plan           |
| `max_portion`              | client            | `{ foodId, maxUnits, servingUnitId }` | `CandidateFood.maxUnits` (and unit)                                                                                   | portion ≤ cap              |
| `prefer_food`              | client            | `{ foodId, slot? }`                   | rank boost (same as `preferred:` today)                                                                               | none (a preference)        |
| `max_per_meal`             | kitchen or client | `{ tag: 'meat', count }` (count ≥ 1)  | plate constraint in the search (below)                                                                                | count per option ≤ `count` |
| `large_meal_extra_protein` | kitchen           | `{ minShare }` or `{ minKcal }` (D8)  | template transform: main meals at or above the threshold get an optional extra part of non-meat protein or dairy (D8) | none                       |
| `exclude_food_at_slot`     | kitchen or client | `{ foodId, slot }`                    | per-slot pool filter on `meal.slot` through the meal-slot seam (the food stays usable at other slots)                 | food not in that slot      |
| `require_food_at_slot`     | kitchen or client | `{ foodId, slot }`                    | a required single-food part (`foodIds`, 3.3) added to that slot's pattern; if the client cannot eat it, refused (4.7) | food present in that slot  |
| `skip_kitchen_rule`        | client            | `{ kitchenRuleId }`                   | the named kitchen rule is not applied for this client (the per-client switch in the Kitchen prototype v1)             | none                       |

Seams beyond the plate limit that these kinds need, each additive and a no-op when unused: a **non-meat protein selector** for `large_meal_extra_protein` (the added part's choice excludes `tags` containing `meat`, because `POOL_LIMIT`'s top 8 can fill entirely with meats, so a filter after the cut would leave the part empty); and a **slot-scoped boost** for `prefer_food { slot }` (today's boost is all-slot, `foods.ts:218-231`; it moves to a `(foodId, slot)` boost applied in the pool query, not in core).

The last three are drawn in the Kitchen prototype v1 (not approved) and are in this table so the data model can carry them; whether they ship in K1 is D11.

The plate constraint is the second core seam, additive like 3.3:

```ts
// packages/core/src/nutrition/solver.ts (proposed, additive)
export type PlateLimit = { readonly tag: string; readonly max: number };
// CandidateFood gains: readonly tags?: readonly string[];   (e.g. ['meat'])
// SolverConfig gains:  readonly plateLimits?: readonly PlateLimit[];
```

The plate search skips any combination in which more than `max` picked foods carry `tag`. Search order, scoring, bands and portion maths do not change. With no limits the search is byte-identical to today.

A new pure function `assertPlanRules(items, foodsById, rules)` runs after every solve, next to `assertNoRestrictedFoods`, and a separate `assertDietaryFlags` (ADR-0024 decision 3's second, independent dietary-flag check: halal, vegetarian, vegan, no beef, no pork, no alcohol) runs on the same items. Generation fails closed (`REJECTED`) on either, as it does on the allergen check.

`assertDietaryFlags` also runs in plan-ops add and swap (`plan-ops.ts:153`, `:257`, which run only the allergen check today), because ADR-0024 sends accepted proposals through plan-ops and requires the dietary-flag check there. Rules are enforced on every proposal (ADR-0024 line 28): a proposal that breaks a rule or a restriction is refused, never warn-and-allow (D11(b) covers a coach's own manual edits only). Plan-ops add, swap, clone and regenerate (`plan-ops.ts:204`) and every rule kind check that each food id is visible in the kitchen that applies (3.1, D22).

### 3.5 How the skipped engine fixes become Kitchen data

| Skipped fix                                                   | Kitchen form                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | What the bench says (PR 522, step-1 note)                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| ------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **One meat per meal** (P1.17)                                 | Kitchen rule `max_per_meal { tag: 'meat', count: 1 }`, seeded as the house default for every kitchen (D11), enforced by the plate limit and `assertPlanRules`. Needs a food attribute that says "meat" (D7): today the `protein` group mixes chicken and beef with daal (`seed-data/foods.ts:41-92`), so the group cannot express it.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Today it holds only by pattern shape: lunch and dinner have one protein-or-dairy part (`solver.ts:180-186`). 0 of 1,080 plates have two protein-group foods, under both cap tables. It breaks the moment a pattern gets a second protein part, which 3.5 row 2 needs.                                                                                                                                                                                                                           |
| **A second protein or dense side for large meals**            | Kitchen rule `large_meal_extra_protein { minShare }`: an optional part (non-meat protein, then dairy) added to main meals at or above the share. With one meat per meal it can only add daal, paneer, yogurt or egg.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | With the approved caps, the **3-meal lunch for all three bulk profiles** (1,462 kcal) finds no plate in band in 0 of 5 seeds: every miss is protein low, because chicken stops at 180 g and qeema at 150 g. The kcal upper bound (about 1,580) is reachable; the protein is not. Both the target (56 g) and the reach (81 g) are for the lunch row; the reach figure is the sum of per-macro maxima, so it can sit above the band's low edge and the row still show "no plate in band" (below). |
| **Per-coach meal shares**                                     | The coach meal pattern's `share` per meal (3.2), within bounds the owner sets (D9).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | The 3-meal lunch is 47% of the day (`solver.ts:221`). Lowering it moves kcal and protein to breakfast and dinner, which pass today.                                                                                                                                                                                                                                                                                                                                                             |
| **Protein reachability for gluten-free and nut-free clients** | Not a rule: a **reachability report**. Before solving, code computes each meal's upper bound per macro from the resolved pool at its caps (the same numbers the bench's "upper bound" column computes). A meal whose bound for any macro is below that macro's band low edge is named to the coach with the macro and the foods and caps that limit it, and the levers are Kitchen data: raise a cap, add a coach food that the client can eat, add the extra protein part, change the shares. The same computation, run without a client against the kitchen's own caps, rules and shares for a set of reference profiles, is the Kitchen screen's read-only **reach check** (drawn in the Kitchen prototype v1; it uses the bench's upper-bound idea, PR 522's `reachOf`). **The check is necessary, not sufficient.** Each macro's bound is maximised on its own, so a meal can pass every bound and still have no plate in band: in the bench, bulk 3-meal lunch (target 56 g protein, reach 81 g) and cut 3-meal lunch (reach 81 g against a low edge of 78.3 g) both show "no plate in band" although the bound reaches; of the 12 failing rows, a protein-only check flags 1 and another is a carbs miss. So the screen words a pass as "can reach" (an upper bound), never "will fit", and a failure to fit is reported by generation's report from the real solve. It is computed on request and stores nothing, so it needs no table. The owner ruled that it ships (O370, section 3.9). Whether generation blocks or only warns is D16. | **Cut without gluten or nuts, 3-meal lunch**: protein upper bound 76 g against a band low edge of 78.3 g, so "can't reach protein" whatever the seed. **Bulk without gluten or nuts, breakfast at 3, 4 and 5 meals**: carbs under, protein over; at 3 meals "can't reach carbs". Today these come out as out-of-band options the coach must acknowledge at publish, with no reason given.                                                                                                       |

### 3.6 What does not change

`mealTargets`, `withinBand`, `bandDeviation`, `portionMacros`, `unitCeiling`, the search budget, `solveWeek`'s modes, `assertNoRestrictedFoods`, Layer 1, and the publish gate (`reviewed` plus drift acknowledgement). Manual coach edits keep computing macros from `per100g × grams` (`plan-ops.ts:63`).

### 3.7 Architecture flaws found while mapping (each needs a fix before or inside K0/K1)

1. **The native unit is not deterministic.** The solver treats `servingUnits[0]` as the step unit and `max_units` is counted in it, but `unitsForFoods` (`foods.ts:14-21`) has no `ORDER BY`, and `food_serving_units` has no position column or unique key. A food with two units can step in either one. All 33 seeded foods have exactly one unit today, so it has not shown up. Kitchen's "default unit" makes multi-unit foods normal. Fix: section 4.2.
2. **Plan items would lose their food under coach-private RLS.** `getPlanWithItems` inner-joins `foods` (`plans.ts:559`). If a coach food were readable only by its coach, any other principal allowed to read the plan (a reassigned coach, an org admin) would silently lose items. Fix: D1.
3. **Manual edits check the allergen only.** `plan-ops` add and swap look the food up with `foodsById` and run only the allergen check (`plan-ops.ts:133`, `153`, `257`). Today every food is a catalog food. Once coach foods exist the design requires plan-ops add, swap, clone and regenerate (`plan-ops.ts:204`) to check that the food is visible in the kitchen that applies (D22) and to run `assertDietaryFlags` (K1-7).
4. **The search budget with large kitchens.** ADR-0026 records that past `SEARCH_NODE_BUDGET` a large kitchen "can fail closed where a plan exists" and that the kitchen phase "needs a smarter search". `POOL_LIMIT` (8 foods per part, `solver.ts:368`) bounds it, but then which 8 foods enter is decided by rank and, on ties, by random UUID (issue 524), so a coach's own food can lose its place. Ids are UUIDv7 (`helpers.ts:6`), so ties are effectively random only within one insert batch (the seed) and for migration 0002's `gen_random_uuid` rows; a coach food added later always sorts after older catalog foods on a tie (`solver.ts:475`, ascending), which strengthens D19. Fix: issue 524's tie-break in K0, D19 for rank, and a bench gate on a large kitchen (section 6).
5. **Kitchen's second wall depends on ADR-0029.** Kitchen's policies take effect with ADR-0029 T5a, T6a and T6b ([ADR-0029](../adr/0029-security-and-tenancy-hardening.md)); until then isolation rests on the application filter and its negative tests. K1 asks that T6a's table list name `intake_drafts` (migration 0019) among the tables it covers. See D18.
6. **Readers have no owner filter.** `listFoods` and `foodsById` filter on nothing but the query, and plan items join `foods` by id. With coach foods in `foods` the design requires every reader to be scoped to catalog plus the principal's own kitchen (3.1, PR K1-14).

### 3.8 Tables named for K2 and K3 (not designed here)

`food_drafts` (AI-drafted food records, never in `foods` until confirmed, D2), `plan_threads` and `plan_proposals` (the chat and its cards), `ai_allowances` (trial and monthly cap), `coach_pdf_settings`. New `feedback_kind` values for accept and reject. K1 must not add columns that only these need.

### 3.9 The reach check (ruled: O370)

The owner's pick on 2026-12-16: "Keep it, add to spec (Recommended)".

**What it is.** A read-only calculation that answers: can each main meal (breakfast, lunch, dinner) reach its protein target within the coach's caps, rules and shares, for each goal type (`LOSE`, `GAIN`, `MAINTAIN`, `RECOMP`) and each day shape (3, 4 and 5 meals)? The Kitchen screen keeps the answer in view and names the fixes (raise a cap, add a food, switch on the extra protein part, move share).

**Where it lives.** `packages/core/src/nutrition`, as a pure function next to the solver, so the Kitchen, generation's reachability report (3.5) and the bench all use one implementation:

```ts
// packages/core/src/nutrition/reach.ts (proposed)
/** The most each total a meal could reach: every part takes its first choice with candidates
 *  (as `poolsFor` does), each food at its ceiling, no food twice. An upper bound: it maximises each
 *  total on its own. Cost bound: per part and macro it keeps only the top k foods, k = the number of
 *  parts, which still gives the exact bound (a part can use at most k distinct foods ahead of it),
 *  so a 400-food kitchen is not walked exponentially. `null` when a required part has no candidate. */
export const mealReach = (meal: MealTemplateEntry, candidates: readonly CandidateFood[]): Totals | null;

export type ReachRow = {
  goal: 'LOSE' | 'GAIN' | 'MAINTAIN' | 'RECOMP';
  mealCount: 3 | 4 | 5;
  mealIndex: number;
  slot: MealSlot;
  /** one entry per macro (kcal, protein, carbs, fat): target, reach and band low edge */
  macros: Record<'kcal' | 'protein' | 'carbs' | 'fat', { target: number; reach: number | null; lowEdge: number }>;
  reaches: boolean;         // every macro's reach >= its low edge (D16); a necessary condition only
};
export const reachCheck = (
  templates: Record<3 | 4 | 5, readonly MealTemplateEntry[]>,
  candidates: readonly CandidateFood[],
  referenceTargets: Record<ReachRow['goal'], MacroTargets>,
  tolerances: Tolerances,
): ReachRow[];
```

It is PR 522's `reachOf` moved into core, plus the top-k cut: `reachOf` walks every food in every part with no `POOL_LIMIT` and no budget, which is exponential for a 400-food kitchen on a request endpoint. To use the solver's own ceiling it needs `unitCeiling` exported (today private, `solver.ts:396`), so the bench's copy of the ceiling rule (the "ceiling mirror") is deleted. Kitchen rules apply through their inputs: plate limits and `large_meal_extra_protein` change the template and the per-part foods before `mealReach` runs, and the one-meat limit is honoured by never counting two `meat`-tagged foods in one walk.

**Inputs.** The coach's resolved pool with no client restrictions (catalog foods not switched off plus the coach's own foods, each at its resolved cap, unit and slots), the coach's active pattern per meal count (or the house default), and a fixed set of reference targets per goal type. The Kitchen screen may send unsaved edits (a cap, a share, a rule switch) so the coach sees the effect before saving. Which reference targets, and the pass mark, are D16.

**API.** `POST /v1/kitchen/reach-check` in `apps/api/src/routes/kitchen.ts` (new file, registered under `routes/`, not in `app.ts`). Body: optional unsaved overrides, validated by zod; every food id in it passes the kitchen-visibility check (3.1), so the response cannot leak another kitchen's food names. Response: `ReachRow[]` plus, for each failing row, the limiting foods with their caps. It writes nothing (POST only because the body carries the draft edits), needs the coach role, reads only the caller's kitchen, and is listed in the OpenAPI spec. A per-client variant for generation's report runs inside `generatePlan` with the client's restrictions and rules applied, and is stored in `plan_generations.validation`.

**ADR-0001.** It reads food data and templates and reports bounds. It writes no plan, item, target or food row, and no model is involved. Plan numbers stay with the solver.

### 3.10 Where Kitchen lives: inside Settings (ruled: O371)

The owner's words on 2026-12-16: "Inside Account. Change it to Settings (Gear) and add profile and other required sections in it following standard ui ux patterns for such screens".

- **Navigation.** The dock and sidebar item today labelled "Account" (`packages/app/src/glass-deck/gd-dock-items.ts:10`, icon `user`; `packages/app/src/features/shell/route-map.ts:83`) becomes **Settings** with a gear icon. Settings holds a Profile section, a Kitchen section and the other sections a settings screen needs. Its route stays `/settings`, which is already the Account screen's path (`apps/web/app/(coach)/(viewport)/settings/(account)/page.tsx`).
- **Kitchen routes** (web, App Router panel group beside today's `settings/nutrition` and `settings/meal-planner`): `/settings/kitchen` (foods), `/settings/kitchen/meals` (go-to meals), `/settings/kitchen/rules`, `/settings/kitchen/day-shape` (patterns and shares, with the reach check in view). A food or meal opens as a sheet over its list, as the Kitchen prototype v1 draws. Native uses the same paths through Solito (ADR-0005). The client-rules sheet stays on the Plan screen.
- **Not decided here.** How the Settings sections are grouped and whether today's `settings/meal-planner` (the coach's free-text naming instructions, `coach_meal_instructions`) moves into Kitchen is for the Settings mock (Kitchen v2) that the plan-screen session is drawing. The Account design doc (`docs/revamp/design/account/`) changes only after the owner approves that mock; this PR does not edit it.
- **API paths** do not follow the UI: Kitchen endpoints live under `/v1/kitchen/...` and client rules under `/v1/clients/{clientId}/plan-rules`.

## 4. Schema proposal

All new tables follow the repo's conventions (`packages/db/src/schema/helpers.ts`: uuid `id`, `created_at`/`updated_at` as `timestamptz`), the Postgres bar (constraints in the database, an index on every foreign key and hot filter, RLS with `USING` and `WITH CHECK` in the same migration) and ADR-0029's policy shape: the organisation first (`app.org_id`), then narrower scopes. Each migration is the owner's decision (AGENTS.md human gate; ADR-0029 O148 and O149). Conventions for every table below: every new foreign key states its `ON DELETE` (all `NO ACTION`, because coaches, organisations and foods are soft-deleted or archived; only `coach_meal_items → coach_meals` cascades), every foreign-key column gets an index, and every migration starts with `SET lock_timeout = '5s'` so a blocked DDL fails instead of queueing behind traffic. A non-concurrent `CREATE UNIQUE INDEX` on a tiny table (`foods` has tens of rows) carries an `-- allow` waiver comment for the migration guard, with the reason.

Tenancy key used below: a kitchen belongs to **one coach inside one organisation**, `(org_id, coach_id)` (D1). `coaches` has no organisation column (`schema/tenancy.ts:143-154`); the organisation comes from the principal, so every Kitchen row stores `org_id`.

### 4.1 `foods`: catalog rows and coach-owned rows in one table (D2)

Proposed changes to the existing table:

| Column           | Type                                                   | Rule                                                                                                                                                                                   |
| ---------------- | ------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `org_id`         | `uuid null` → `organizations.id`                       | null on catalog rows                                                                                                                                                                   |
| `owner_coach_id` | `uuid null` → `coaches.id`                             | null on catalog rows                                                                                                                                                                   |
| `confirmed_by`   | `uuid null` → `users.id`                               | who confirmed a coach food                                                                                                                                                             |
| `native_unit_id` | `uuid null`                                            | the native unit the catalog `max_units` is counted in; composite FK `(id, native_unit_id)` → `food_serving_units (food_id, id)`, deferrable so food and unit insert in one transaction |
| `meal_slots`     | `meal_slot[] null`                                     | a coach food's "use it at" (D21); null means any meal                                                                                                                                  |
| `confirmed_at`   | `timestamptz null`                                     | when                                                                                                                                                                                   |
| `archived_at`    | `timestamptz null`                                     | a coach food is archived, never deleted: `meal_plan_items.food_id` references it                                                                                                       |
| `name_key`       | `text generated always as (lower(btrim(name))) stored` | the uniqueness key (issue 523)                                                                                                                                                         |

Constraints:

- `foods_owner_ck`: `(org_id IS NULL) = (owner_coach_id IS NULL)`.
- `foods_source_owner_ck`: `(source = 'tenant') = (owner_coach_id IS NOT NULL)`. The `food_source` enum already has `tenant` (`schema/enums.ts:47`) and no row uses it.
- `foods_confirmed_ck`: `owner_coach_id IS NULL OR (confirmed_by IS NOT NULL AND confirmed_at IS NOT NULL)`. A coach food exists in `foods` only once confirmed; K2's AI drafts live in `food_drafts`, so "an unconfirmed draft cannot enter any candidate pool" holds by construction.
- `foods_coach_slots_ck`: `owner_coach_id IS NULL OR cardinality(allowed_slots) > 0` (an empty list is never selected, `solver.ts:31`).
- `foods_coach_flags_ck`: for coach rows, `dietary_flags` carries `halalStatus` and every boolean key explicitly (`vegetarian`, `vegan`, `containsPork`, `containsAlcohol`, `containsBeef`), so no restriction filter falls through on a missing key (`foods.ts:97-114` uses `coalesce(..., false)` for the `contains*` flags).
- `foods_max_units_ck`: `max_units IS NULL OR (max_units BETWEEN 0.5 AND 8 AND max_units * 2 = trunc(max_units * 2))`, matching the solver's clamp and step (`solver.ts:362-364`); and `foods_max_units_unit_ck`: `max_units IS NULL OR native_unit_id IS NOT NULL`, so a cap always names its unit.
- `foods_coach_allergens_ck`: for coach rows, `allergen_tags <@ ARRAY[...]` over the 14 `ALLERGENS` codes (`restrictions.ts:3`), so a typo such as "peanuts" cannot defeat both allergen checks; `foods_coach_group_ck`: `food_group` is one of the solver's `FoodGroup` values. The API validates both with zod built from the same core constants (`isAllergen`, `restrictions.ts:50`), and the database check is the second wall. ADR-0024's "allergen and dietary flags set explicitly" is checked here for allergens (this check) and for dietary flags (`foods_coach_flags_ck`).
- `ON DELETE`: `org_id`, `owner_coach_id`, `confirmed_by` all `NO ACTION`.
- Energy agreement for coach rows (`kcal` against `4·protein + 4·carbs + 9·fat`): D14.

Indexes:

- `foods_catalog_name_uq`: unique `(name_key) WHERE owner_coach_id IS NULL`.
- `foods_coach_name_uq`: unique `(org_id, owner_coach_id, name_key) WHERE owner_coach_id IS NOT NULL` (coaches are per user across organisations, `tenancy.ts:143-154`, so `org_id` is in every unique key). Whether a coach food may share a catalog food's name is D3.
- `foods_owner_idx`: `(org_id, owner_coach_id) WHERE owner_coach_id IS NOT NULL` (the kitchen list and the pool query).
- Foreign-key indexes: `foods_owner_coach_idx (owner_coach_id)`, `foods_confirmed_by_idx (confirmed_by)`, `foods_org_idx (org_id)` (partial `WHERE owner_coach_id IS NOT NULL`).
- Keep `foods_group_idx`; `foods_name_idx` is replaced by the two unique indexes.

RLS (enabled in the same migration; ADR-0029 org-first shape):

```sql
ALTER TABLE "foods" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "foods_read" ON "foods" FOR SELECT
  USING (owner_coach_id IS NULL
         OR org_id::text = current_setting('app.org_id', true));
CREATE POLICY "foods_write_own" ON "foods" FOR INSERT
  WITH CHECK (owner_coach_id IS NOT NULL
              AND org_id::text = current_setting('app.org_id', true));
CREATE POLICY "foods_update_own" ON "foods" FOR UPDATE
  USING (owner_coach_id IS NOT NULL AND org_id::text = current_setting('app.org_id', true))
  WITH CHECK (owner_coach_id IS NOT NULL AND org_id::text = current_setting('app.org_id', true));
-- No DELETE policy: coach foods are archived. Catalog rows are written only by the
-- owner role (migrations, seed), which bypasses RLS (ADR-0029 decision 2).
```

The policy is organisation-level; "only my coach" is the application filter (`owner_coach_id = principal.coachId`) on every Kitchen read and in the pool query, proven by a negative test. Why not coach-level RLS: flaw 2 in 3.7. The alternative is D1.

### 4.2 `food_serving_units`: a deterministic native unit

| Column     | Change                                                                                                                                    |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `position` | new `smallint not null`; `0` is the native unit the catalog's `max_units` is counted in (`foods.native_unit_id` names it explicitly, 4.1) |

- `food_serving_units_food_position_uq`: unique `(food_id, position)`.
- `food_serving_units_food_name_uq`: unique `(food_id, name)`.
- `food_serving_units_food_id_uq`: unique `(food_id, id)`, the target of the composite key in 4.3.
- `grams > 0` check.
- `unitsForFoods` orders by `position`.
- Backfill: `position = 0` and `foods.native_unit_id` set where the food has one unit (a data backfill in two statements, after `SET lock_timeout`). The migration **raises an exception** if any food has more than one unit, so the native unit is chosen by a person, never by row order. On the seeded catalog every food has one unit.

Coach foods carry their own units here (rows whose `food_id` is a coach food), so they need no separate table; RLS follows the parent food through the same organisation check (`EXISTS` on `foods`).

### 4.3 `coach_food_settings`: per-coach overrides over catalog foods

| Column                     | Type                                 | Rule                                                                                                                                                                                              |
| -------------------------- | ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `org_id`                   | `uuid not null` → `organizations.id` | `ON DELETE NO ACTION`; binding of `(org_id, coach_id)` to the coach's membership: 4.7                                                                                                             |
| `coach_id`                 | `uuid not null` → `coaches.id`       |                                                                                                                                                                                                   |
| `food_id`                  | `uuid not null` → `foods.id`         | a catalog food (trigger or application check: `owner_coach_id IS NULL`; own foods hold their values on the row)                                                                                   |
| `enabled`                  | `boolean not null default true`      | what "off" means is D5                                                                                                                                                                            |
| `serving_unit_id`          | `uuid null`                          | composite FK `(food_id, serving_unit_id)` → `food_serving_units (food_id, id)`, so the unit always belongs to the food                                                                            |
| `max_units`                | `numeric(4,1) null`                  | same check as `foods.max_units`; counted in `serving_unit_id`, else in the native unit                                                                                                            |
| `meal_slots`               | `meal_slot[] null`                   | the coach's "use it at" (D21), matched against the meal being filled; null means any meal. `CHECK (meal_slots IS NULL OR cardinality(meal_slots) > 0)`. Catalog `allowed_slots` is not overridden |
| `updated_by`               | `uuid not null` → `users.id`         |                                                                                                                                                                                                   |
| `created_at`, `updated_at` | `timestamptz not null`               |                                                                                                                                                                                                   |

- Primary key `(org_id, coach_id, food_id)`. A missing row means "catalog default, on".
- Indexes on every foreign key: `(food_id)`, `(serving_unit_id)`, `(coach_id)` on its own (the primary key leads with `org_id`), `(updated_by)`.
- `CHECK (max_units IS NULL OR serving_unit_id IS NOT NULL)`: a real SQL check, so a cap is always stored with the unit it is counted in (D4). When a coach sets a cap on a food's native unit, the API stores that unit's id explicitly (`foods.native_unit_id`); it never stores a cap with a null unit.
- RLS: `org_id = app.org_id` for `USING` and `WITH CHECK`; coach scope in the application.
- Writes: `INSERT ... ON CONFLICT (org_id, coach_id, food_id) DO UPDATE` (one atomic statement).

### 4.4 `coach_meal_patterns`: per-coach shares and patterns, versioned

| Column               | Type                            | Rule                                                                                                                     |
| -------------------- | ------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `id`                 | `uuid` pk                       |                                                                                                                          |
| `org_id`, `coach_id` | `uuid not null`                 | FKs                                                                                                                      |
| `meal_count`         | `smallint not null`             | `CHECK (meal_count BETWEEN 3 AND 5)`; see P1.15 (drafts start at 3 meals and 1 snack)                                    |
| `version`            | `integer not null`              |                                                                                                                          |
| `entries_version`    | `smallint not null`             | the schema version of `entries`, so a later change to `MealTemplateEntry` can migrate stored patterns                    |
| `is_active`          | `boolean not null default true` |                                                                                                                          |
| `entries`            | `jsonb not null`                | `MealTemplateEntry[]`; `CHECK (jsonb_typeof(entries) = 'array')`; shape validated by zod at the API and by `mealTargets` |
| `created_by`         | `uuid not null` → `users.id`    |                                                                                                                          |
| `created_at`         | `timestamptz not null`          |                                                                                                                          |

- Unique `(org_id, coach_id, meal_count, version)`; partial unique `(org_id, coach_id, meal_count) WHERE is_active` (one active pattern per meal count, the same shape as `coach_meal_instructions`, migration 0018).
- Rows are immutable; an edit inserts a new version and flips `is_active` in one transaction. Plans snapshot the template (4.5), so editing a pattern never changes an existing plan's drift.
- `entries` is a full copy of the house pattern at save time, so a later fix to a house pattern never reaches a coach who saved one. The alternative is overrides only (part key → always, sometimes or never, plus the share) applied on top of the current house pattern at generation (D9). Indexes: `(coach_id)`, `(created_by)`; all foreign keys `NO ACTION`.
- Why jsonb rather than tables for parts and choices: the template is read whole, written whole, already has a typed schema in core, and is snapshotted onto plans as a value. Normalising it into four tables would buy nothing the zod schema does not already enforce (D9 decides how much of it a coach can edit).
- "Always", "sometimes" and "never" per part (Kitchen prototype v1, "what each meal is built from") map onto the existing core type with no new field: always is a part without `optional`, sometimes is `optional: true`, never is the part left out of `entries`. The house patterns' parts are the starting point, so a coach who removes a part can add it back. Go-to meal items use the same words through `coach_meal_items.optional` (4.6).
- RLS: organisation, as 4.3.

### 4.5 `meal_plans.meal_template`: the template the engine solved

| Column            | Type                                   | Rule                                                                |
| ----------------- | -------------------------------------- | ------------------------------------------------------------------- |
| `meal_template`   | `jsonb null`                           | the exact `MealTemplateEntry[]` passed to the solver                |
| `meal_pattern_id` | `uuid null` → `coach_meal_patterns.id` | audit only: which coach pattern version, null for the house default |

- Every generation, `regenerateMeal`, snack add or remove (P1.12) and "use again" (P1.14) writes it. `planDrift`, `planMeals`, `regenerateMeal` and the PDF read it; `MEAL_TEMPLATES[mealCount]` is no longer read outside core.
- Backfill in the same migration: for plans whose generation has `config->'mealCount'` in (3, 4, 5), `meal_template` is set to the literal JSON of today's `MEAL_TEMPLATES[n]`, written out in the migration (a snapshot of today's defaults, not a call into code). It is not "the exact template solved" for plans generated under an earlier default; it preserves today's drift behaviour, which already reads today's `MEAL_TEMPLATES`. The `UPDATE` runs after `SET lock_timeout`, in batches by plan id. Plans without a generation keep `null`, which `planDrift` already treats as "no pattern" (`plans.ts:1107-1119`).
- Index on `meal_pattern_id` (FK, `ON DELETE NO ACTION`).
- Where to store it (this column, or `plan_generations.config`) is D15.

### 4.6 `coach_meals` and `coach_meal_items`: go-to meals

`coach_meals`: `id`, `org_id`, `coach_id`, `name text not null` (`CHECK (length(btrim(name)) BETWEEN 1 AND 80)`), `slot meal_slot not null`, `archived_at timestamptz null`, `created_by`, `created_at`, `updated_at`. Unique `(org_id, coach_id, lower(btrim(name))) WHERE archived_at IS NULL`. Index `(org_id, coach_id, slot) WHERE archived_at IS NULL`.

`coach_meal_items`: `coach_meal_id uuid not null` → `coach_meals.id ON DELETE CASCADE`, `food_id uuid not null` → `foods.id ON DELETE NO ACTION`, `position smallint not null`, `optional boolean not null default false`. Primary key `(coach_meal_id, position)`; unique `(coach_meal_id, food_id)`; index `(food_id)`. No portion column: the solver sizes every portion (ADR-0001 Layer 2); a coach who wants a fixed amount uses a client `max_portion` rule or edits the plan.

The meal's foods must be visible in the coach's kitchen (catalog or own), checked by the API on write and again by the pool on every use. RLS through the parent row's `org_id`.

### 4.7 `kitchen_rules` and `client_rules`

Two tables, because their visibility differs: kitchen rules are coach data; client rules are client data and follow the client's scope (D12).

`kitchen_rules`: `id`, `org_id`, `coach_id`, `kind text not null`, `params jsonb not null` (numbers and flags only), `food_id uuid null` → `foods.id`, `slot meal_slot null`, `target_rule_id uuid null` → `kitchen_rules.id`, `enabled boolean not null default true`, `created_by`, `created_at`, `updated_at`, `archived_at`.

`client_rules`: `id`, `outlet_id uuid not null`, `client_id uuid not null`, `kind`, `params`, `food_id`, `slot`, `target_rule_id` → `kitchen_rules.id` (as above), `enabled`, `created_by`, `created_at`, `updated_at`, `archived_at`.

Both:

- `CHECK (kind IN (...))` listing the v1 kinds (D11). A `text` plus `CHECK` rather than a Postgres enum, so adding a kind is a constraint swap, not an `ALTER TYPE` (the repo needed migration 0017 just to add one feedback kind).
- The food, slot and target ids that rules refer to are real columns, so they have foreign keys and indexes (`food_id`, `target_rule_id`), and a per-kind CHECK says which are required: for example `CHECK (kind NOT IN ('exclude_food','max_portion','prefer_food','exclude_food_at_slot','require_food_at_slot') OR food_id IS NOT NULL)`, `CHECK (kind NOT IN ('exclude_food_at_slot','require_food_at_slot') OR slot IS NOT NULL)`, `CHECK ((kind = 'skip_kitchen_rule') = (target_rule_id IS NOT NULL))`. `max_portion` keeps `maxUnits` in `params` and its unit in a `serving_unit_id` column with composite FK `(food_id, serving_unit_id)` → `food_serving_units (food_id, id)`.
- `CHECK (jsonb_typeof(params) = 'object')`; params validated per kind by a zod discriminated union at the API, and again when read (a row that fails parsing fails generation closed with the rule id, never silently skipped).
- Partial unique indexes stop duplicates: `(client_id, kind, food_id, coalesce(slot::text, '')) WHERE archived_at IS NULL AND kind IN ('exclude_food','max_portion','prefer_food','exclude_food_at_slot','require_food_at_slot')` (so `prefer_food` at two slots is allowed), and one mutual-exclusion rule: a second unique index on `(client_id, food_id) WHERE archived_at IS NULL AND kind IN ('exclude_food','prefer_food')` so a food cannot be both excluded and preferred. The same shapes with `(org_id, coach_id)` replace `client_id` on `kitchen_rules`.
- Binding: `client_rules` has a composite foreign key `(client_id, outlet_id)` → `clients (id, outlet_id)` (a unique key on `clients`, added in the same migration), and under ADR-0029 T6a the organisation is derived through the outlet or client, so `client_rules` carries no separate `org_id` copy that can drift. Kitchen tables bind `(org_id, coach_id)` to a `memberships` row of that organisation and the coach's user (composite FK, columns confirmed against `schema/tenancy.ts` in K1-3), so a coach row cannot sit in an organisation the coach does not belong to. All foreign keys `NO ACTION`.
- Indexes: `kitchen_rules (org_id, coach_id) WHERE archived_at IS NULL`; `client_rules (client_id) WHERE archived_at IS NULL`; `client_rules (outlet_id)`.
- Every food id a rule names (`food_id`) passes the kitchen-visibility check on write and on use, for every rule kind (3.1).
- RLS: `kitchen_rules` by organisation (coach scope in the application). `client_rules` with the client-table policy of ADR-0029 T6a: organisation first, then `app.org_wide`, `app.outlet_ids`, `app.assigned_client_ids`, exactly like `client_dietary_profiles`.
- A rule is refused on save, with the reason, when it conflicts with the client's current restrictions (for example `prefer_food` of a food carrying the client's allergen). What happens when a later profile change creates the conflict is D13.
- Free-text coach instructions stay in `coach_meal_instructions` and stay narration-only (ADR-0015 D2).

### 4.8 Data migration from today's seed and catalog

In K0, in this order, inside the migration that adds the unique name index:

0. `SET lock_timeout = '5s'`.
1. Find duplicate catalog names by `lower(btrim(name))` (a fresh migrated and seeded database has 40 rows for 33 names, issue 523: migration 0002 inserts 7 breakfast foods, then `seed()` inserts all 33).
2. **Guard.** For each duplicate group the migration compares every nutrition column (`per100g`), `allergen_tags`, `dietary_flags`, `allowed_slots`, `max_units`, the unit rows and `food_group`; if any differ it **raises an exception naming the group**, so a survivor is never chosen on age alone (issue 523 checked 3 of 7 duplicate groups; the production database is unchecked). Nothing is deleted until the guard passes.
3. Pick the survivor per name (the oldest `created_at`, ties by `id`) and re-point every reference to it: `meal_plan_items.food_id`, `food_serving_units.food_id` (dropping the duplicate's units when the survivor already has that unit name), and the `dislike:<id>` and `preferred:<id>` codes in `dietary_restrictions.code`. **Rewrite the food ids inside `ai_feedback_events.payload`**: `from` and `to` (`plan-ops.ts:166`) and `foodId` and `foods[].foodId` (`ranking-refresh.ts:55-105`), with one `UPDATE ... jsonb_set` per path. `food_rankings` is not merged: the rows of deleted ids are removed, because `refreshFoodRankings` recomputes the table from the feedback events.
4. **The ranking cron.** The nightly `refreshFoodRankings` upserts rows for any food id found in feedback payloads. If a payload still named a deleted id the upsert would break the `food_rankings.food_id` foreign key and the cron would fail every night. The rewrite in step 3 is what prevents that, and a test seeds a feedback event naming a duplicate, runs the migration, runs the refresh, and asserts it succeeds.
5. Delete the duplicate rows (D3 decides delete or keep-and-hide; keep-and-hide skips the payload rewrite but costs a permanent `merged_into_id`/`hidden_at` filter on every food reader).
6. Create the unique indexes (non-concurrent on the tiny table, with the `-- allow` waiver, 4 intro).
7. Change `seed()` to insert foods with `ON CONFLICT (name_key) WHERE owner_coach_id IS NULL DO NOTHING`, and make migration 0002's breakfast foods the only source of those 7 (or remove them from `FOOD_SEED`); a test asserts 33 rows for 33 names after migrate plus seed.

Catalog default caps (`foods.max_units`): migration 0015 added the column without a backfill, so a database seeded before 2026-08-23 has none, and seed changes never reach an already-seeded database (`seed.ts:60-62`). Whether the approved caps (`APPROVED_CAPS_2026_12_09` in PR 522, all 33 foods) are written to existing databases, and when, is D6. Migration 0002's `UPDATE "foods" ... WHERE "name" IN (...)` is the precedent.

The food attribute for "meat" (D7) is backfilled for the 33 catalog foods in the same kind of data migration, by name, with the list in the PR for the owner to check.

## 5. Safety: how each rule still holds

| Rule (ADR-0001, ADR-0024 decision 3)           | How Kitchen keeps it                                                                                                                                                                                                                                                                                                                                                                        |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Layers 1 and 2 own the numbers                 | Kitchen tables hold no target, kcal or macro of a plan item. A coach food's `per_100g` is food data the coach typed and confirmed (K1 has no model); plan item macros are `portionMacros(per100g, grams)` as today.                                                                                                                                                                         |
| Layer 3 never emits kcal or macros onto a plan | K1 has no model path. K2's drafted foods live in `food_drafts`, not `foods`, until a coach confirms them (4.1 `foods_confirmed_ck`).                                                                                                                                                                                                                                                        |
| Plans stay `DRAFT`                             | Generation still creates `DRAFT` (or `NEEDS_REVIEW`); publish still needs `reviewed` and the drift acknowledgement, now measured against the stored template (4.5).                                                                                                                                                                                                                         |
| Allergen and restriction checks stay in code   | Restriction filters stay the first SQL conditions and never depend on a Kitchen setting. After the solve: `assertNoRestrictedFoods` (unchanged), the new `assertDietaryFlags` (ADR-0024's second check) and `assertPlanRules`. Manual edits keep the allergen check and gain the dietary-flag check and the kitchen-visibility check (3.4, 3.7 flaw 3). Proposals are never warn-and-allow. |
| Order of authority                             | Restrictions, then client rules, then kitchen rules and settings, then the house defaults. A rule or setting can never loosen a restriction: it can narrow the pool, set a cap or unit, or change a rank, and a client rule may override a kitchen preference, but none can reintroduce a restricted food. A rule that conflicts with a restriction is refused with its reason (4.7).       |
| Coach food data defeats both checks if wrong   | ADR-0024's accepted risk. Mitigation in K1: every allergen tag and dietary flag must be set explicitly on a coach food, allergen codes are checked against the 14 `ALLERGENS` and dietary flags by `foods_coach_flags_ck` (4.1), the confirmation is stored and shown where the food is used.                                                                                               |
| Tenant isolation                               | Organisation-level RLS on every new table plus the coach filter in the application, with a negative test per table: a second coach in the same organisation, and a coach in a second organisation, see none of the first coach's kitchen rows (ADR-0003 consequences).                                                                                                                      |

## 6. The bench as the acceptance harness

The bench is `packages/modules/src/nutrition/plan-engine-bench.ts` with PR 522 (open, not merged on 2026-12-16). It drives the real pool query and `solveWeek` on PGlite over 135 week generations and 1,080 plates, with stable ids so output is deterministic. Kitchen work depends on PR 522 merging first.

Baseline (step-1 note, commit b346df47):

| Metric                                      | Today's caps    | Approved caps    |
| ------------------------------------------- | --------------- | ---------------- |
| Week generations failed                     | 0               | 0                |
| Days in band                                | 270/270         | 270/270          |
| Options in band                             | 1030/1080 (95%) | 940/1080 (87%)   |
| Items at their ceiling                      | 989/4414 (22%)  | 1597/4549 (35%)  |
| Plates with two protein-group foods         | 0               | 0                |
| Plate weight, median / largest              | 446 / 1237.8 g  | 438.5 / 1077.8 g |
| Meals pass / no plate in band / can't reach | 103 / 5 / 0     | 94 / 12 / 2      |

The 5 snack rows without egg or milk fail under both tables. Proposed gates per phase (the numbers are D17):

| Phase / PR                                                                      | Must hold                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| ------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| K0 dedupe (catalog 33 rows)                                                     | Bench pins 33 food rows. Generations failed 0; days in band 270/270; options in band not below 1030/1080, or the PR shows the per-meal difference and why (the breakfast pools lose their duplicates, so numbers can move).                                                                                                                                                                                                                                                                                          |
| K0 tie-break (issue 524)                                                        | Bench output identical with random ids and with the bench's stable ids (the bench's `stableIds` is removed).                                                                                                                                                                                                                                                                                                                                                                                                         |
| K0 plan template column                                                         | Bench output byte-identical (no engine input changes).                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Core seams (3.3, 3.4)                                                           | With no `foodIds`, no `plateLimits`, bench output byte-identical.                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| K1 house kitchen (one meat per meal, extra protein part, shares, approved caps) | Plates breaking one meat per meal: 0 of 1,080. Generations failed 0; days in band 270/270. Options in band at least 1030/1080. Every meal row passes except the 5 egg-free and milk-free snack rows; any other row that finds no plate in band carries a generation report naming the macro, the limiting foods and caps (the reach check alone cannot do this: it is necessary, not sufficient, 3.5), and the PR body lists each such row. No silent out-of-band. Largest plate ≤ 1077.8 g. Items at ceiling ≤ 35%. |
| K1 coach kitchen fixture                                                        | A kitchen fixture (coach foods with their own caps and units, settings over catalog, a coach pattern, kitchen and client rules) runs through the same metrics, plus: 0 portions over the resolved cap; 0 restricted foods; a client rule `exclude_food` holds in 1,080 of 1,080 plates.                                                                                                                                                                                                                              |
| K1 large kitchen                                                                | A synthetic kitchen of 400 coach foods: every generation returns inside the search budget, and options in band are not below the house catalog's on the same profiles. If not, a smarter search is its own Opus core PR before large kitchens are allowed (ADR-0026).                                                                                                                                                                                                                                                |
| K2 proposals (later)                                                            | 0 proposed amounts above the clamp; 0 proposals accepted that fail either restriction check.                                                                                                                                                                                                                                                                                                                                                                                                                         |

## 7. PR plan

Every PR: small, one logical unit, a fresh **Opus review**, green CI, and the **owner's word** to merge (rulings: no merges on green; migrations and `packages/core` are CODEOWNERS or O148/O149 paths). "Complex" means built on Opus; "split" means built on Sonnet. The bench runs in every engine or pool PR and its numbers go in the PR body.

| #         | PR                                                                                                                                                                                                                                                                  | Builder                         | Migration | Depends on                                   |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------- | --------- | -------------------------------------------- |
| K0-0      | This spec (docs only)                                                                                                                                                                                                                                               | Opus                            | no        |                                              |
| K0-1      | Pool tie-break by name key, then id (issue 524); remove bench `stableIds`                                                                                                                                                                                           | complex (Opus), `packages/core` | no        | PR 522                                       |
| K0-2      | Catalog hardening: `name_key`, duplicate cleanup and unique indexes (issue 523), seed upsert, `food_serving_units.position` and keys, `unitsForFoods` ordered                                                                                                       | complex (Opus)                  | yes       | D3                                           |
| K0-3      | `meal_plans.meal_template` with backfill; `planDrift`, `planMeals`, `regenerateMeal`, PDF read it; also the other `MEAL_TEMPLATES` readers in `packages/app` (`plan-editor.tsx:73`, `:81`, `overview-panel.tsx:42`) and the bench (`:201`)                          | complex (Opus)                  | yes       | D15                                          |
| K1-1      | Core seams (section 3 table): `PatternChoice.foodIds`, `CandidateFood.mealSlots`, `CandidateFood.tags` and `plateLimits`, the non-meat selector, `assertPlanRules`, `assertDietaryFlags`                                                                            | complex (Opus), `packages/core` | no        | D7, D11                                      |
| K1-2      | Food attribute for meat (and paneer, issue 525) plus catalog default caps, as data migrations. **Merges with or after K1-6**, never alone: the caps alone put options in band at 940 of 1,080, contradicting D6                                                     | complex (Opus)                  | yes       | D6, D7, K1-6                                 |
| K1-3      | `foods` ownership columns, checks, RLS; `coach_food_settings`                                                                                                                                                                                                       | complex (Opus)                  | yes       | D1, D2, D4, D5, D14, D18                     |
| K1-4      | `coach_meal_patterns`, `kitchen_rules`, `client_rules`                                                                                                                                                                                                              | complex (Opus)                  | yes       | D9, D11, D12, D13                            |
| K1-5      | `coach_meals`, `coach_meal_items`                                                                                                                                                                                                                                   | complex (Opus)                  | yes       | D10                                          |
| K1-6      | Pool resolution (`coach ?? catalog`, rules, units), coach pattern into `generatePlan`, the reachability report, bench kitchen fixture and large-kitchen gate                                                                                                        | complex (Opus)                  | no        | K1-1..K1-5, D16, D19                         |
| K1-7      | plan-ops on add, swap, clone and regenerate: kitchen-visibility check, `assertDietaryFlags`, rule checks (proposals refused, never warn-and-allow); rule warnings on manual edits as D11 decides. Plan logic, so Opus                                               | complex (Opus)                  | no        | K1-6                                         |
| K1-14     | Scope `listFoods` and `foodsById` (and every food reader) to catalog plus the principal's own kitchen, with a negative test: a second coach and a coach in another organisation get no coach food by list, id or search. Lands before any coach food can be created | complex (Opus)                  | no        | K1-3                                         |
| K1-8a..e  | Kitchen API, one resource per PR (foods, settings, patterns, go-to meals, kitchen rules), OpenAPI regenerated, negative tenancy tests                                                                                                                               | split (Sonnet)                  | no        | K1-3..K1-5                                   |
| K1-9      | Client rules API, with restriction-conflict refusal                                                                                                                                                                                                                 | split (Sonnet)                  | no        | K1-4                                         |
| K1-12     | `mealReach` and `reachCheck` in core (`unitCeiling` exported; the bench imports them and drops its copies)                                                                                                                                                          | complex (Opus), `packages/core` | no        | PR 522, D16                                  |
| K1-13     | `POST /v1/kitchen/reach-check`, OpenAPI, authorization and tenancy negative tests                                                                                                                                                                                   | split (Sonnet)                  | no        | K1-6, K1-12                                  |
| M1        | **Fable mocks: Kitchen screens inside Settings** (Kitchen v2: the Settings screen with Profile and Kitchen; my foods, food editor with units, caps and slots, go-to meals, rules, day shape with the reach check), light and dark, phone and desktop                | Fable                           | no        | O371; in progress in the plan-screen session |
| S-1       | Account becomes Settings (gear) in dock, sidebar and route map; the Account design doc updated                                                                                                                                                                      | split (Sonnet), Opus UI review  | no        | M1 approved                                  |
| M2        | **Fable mocks: client-rules UI** on the Plan screen (its "saved rules" part is drawn as phase 2 in the plan prototype) and the reachability report on generate                                                                                                      | Fable                           | no        | can start now                                |
| K1-10a..n | Kitchen screens, one screen per PR, from the approved M1 mocks                                                                                                                                                                                                      | split (Sonnet), Opus UI review  | no        | M1 approved, K1-8                            |
| K1-11     | Client-rules UI and reachability report UI, from M2                                                                                                                                                                                                                 | split (Sonnet), Opus UI review  | no        | M2 approved, K1-9                            |
| K2, K3    | Written as their own spec sections after K1 ships                                                                                                                                                                                                                   |                                 |           |                                              |

K1-3 must not merge before K1-14 is ready to follow it in the same release. K0-1, K0-2 and K0-3 are independent of each other and of the open Kitchen decisions except D3 and D15, so they can start as soon as those two are answered.

## 8. Open decisions for the owner

D20 is ruled (O371) and kept only so numbers stay stable. Each open item: problem and evidence, cause in code, standard fix and reference, exact change, and the recommendation. None is decided here. The same list, corrected and extended, is in the coordinator's note `.agent-notes/brief-question-kitchen-decisions-2026-12-16-v2.md`.

### D1. Who can see a kitchen, and where isolation is enforced

- **Problem**: ADR-0024 says coach foods and rules are "never visible to another coach". Plans can be read by principals other than the coach who wrote them (org-wide admins; a coach a client is reassigned to), and plan items reference foods.
- **Cause**: `getPlanWithItems` inner-joins `foods` (`plans.ts:559`). A coach-private RLS policy on `foods` would drop those items for any other reader. `coaches` has no organisation column (`schema/tenancy.ts:143-154`), and no `app.coach_id` setting exists.
- **Standard fix**: RLS for the hard tenant wall, application filters for finer scope (PostgreSQL docs, Row Security Policies, https://www.postgresql.org/docs/current/ddl-rowsecurity.html); ADR-0003 decision 1 and ADR-0029 already use this split.
- **Exact change**: Every Kitchen table stores `org_id` and `coach_id`; RLS checks `org_id = app.org_id`; every Kitchen query also filters `coach_id = principal.coachId`; a test per table shows a second coach in the same organisation reads nothing. Alternative: a new `app.coach_id` setting and coach-level policies, plus a `security definer` path or a snapshot of food name and units on plan items so other readers keep the items. Second alternative: a studio kitchen shared by every coach in the organisation (contradicts the ADR's wording).
- **Also decide**: May an org-wide admin who is not the coach view a coach's kitchen? (Whose kitchen applies to a client's plan is D22.)
- **Recommendation**: Organisation-level RLS plus the application coach filter. It keeps plans readable, matches ADR-0029, and needs no new setting.

### D2. Coach foods in `foods` or in their own table

- **Problem**: Coach foods must work wherever catalog foods do: plan items, serving units, rankings, restriction filters.
- **Cause**: `meal_plan_items.food_id`, `food_serving_units.food_id` and `food_rankings.food_id` all reference `foods.id` (`schema/nutrition.ts`).
- **Standard fix**: One table with a nullable owner column and RLS that shows shared rows to all and owned rows to the owner's tenant (PostgreSQL docs, Row Security Policies, above). None found for a two-table design with a polymorphic reference that Postgres can enforce.
- **Exact change**: Section 4.1. Alternative: `coach_foods` plus a second nullable foreign key on `meal_plan_items`, `food_serving_units` and `food_rankings` with a one-of check, and every food query becoming a union.
- **Recommendation**: One `foods` table with `org_id` and `owner_coach_id`.

### D3. Food names: uniqueness and the duplicate cleanup (issue 523)

- **Problem**: A fresh database has 40 food rows for 33 names; two copies can take two of a breakfast pool's 8 places, and pickers show doubles.
- **Cause**: Migration 0002 inserts 7 breakfast foods, then `seed()` inserts all 33 with no conflict check (`packages/db/src/seed.ts:108-130`); `foods` has no unique key on name.
- **Standard fix**: A unique index on an expression (`lower(btrim(name))`) with partial indexes for catalog and per-coach rows (PostgreSQL docs, Indexes on Expressions, https://www.postgresql.org/docs/current/indexes-expressional.html; Partial Indexes, https://www.postgresql.org/docs/current/indexes-partial.html), and an idempotent seed with `INSERT ... ON CONFLICT DO NOTHING` (https://www.postgresql.org/docs/current/sql-insert.html).
- **Exact change**: Section 4.1 indexes and section 4.8 steps 1-5.
- **Also decide**: (a) delete the duplicate rows after re-pointing and rewriting payload ids (4.8), or keep them hidden with `merged_into_id` or `hidden_at`. Keep-and-hide needs no jsonb rewrite and cannot break the ranking cron, but every food reader (pool, lists, pickers, `foodsById`) must filter the hidden rows forever, and the unique index must exclude them; (b) may a coach food share a catalog food's name (for example the coach's own "Chicken karahi" recipe)? If yes, the UI must show which is which.
- **Recommendation**: Re-point and delete the duplicates, with the migration raising if any duplicate group differs (issue 523 checked 3 of 7 groups; production is unchecked); allow a coach food to share a catalog name, labelled "yours" in every picker.

### D4. What the coach's "default unit" changes

- **Problem**: ADR-0024 gives coaches a default household unit per catalog food. The solver steps in half units of `servingUnits[0]` and counts `max_units` in that unit (`solver.ts:441-458`).
- **Cause**: Unit and cap are one pair in the engine. Changing the unit without the cap makes the cap mean something else (2 tbsp is not 2 tsp).
- **Standard fix**: None found as a published standard; storing a quantity with its unit is the general rule.
- **Exact change**: (a) the coach's unit becomes `servingUnits[0]` for that coach's plans, the cap is always stored with its unit and resolved unit-first (3.1, 4.3, a real SQL CHECK); the API rejects units whose grams make `UNIT_MAX = 8` (`solver.ts:363`) meaningless, since a coach who picks "g" would otherwise cap the food at 8 g; or (b) the unit is display-only and the solver keeps the native unit.
- **Recommendation**: (a). It is what makes "1 tablespoon of peanut butter" real portions rather than a relabelled gram amount (requirements, his words on spoons).

### D5. What "off" means for a catalog food, and new catalog foods

- **Problem**: A coach can switch a catalog food off. ADR-0024 is silent on whether that also hides it from manual add and swap, and on whether a catalog food added later starts on or off.
- **Cause**: Settings are sparse rows (section 4.3): a missing row means on.
- **Standard fix**: None found.
- **Exact change**: (a) off removes the food from generation only, and manual pickers still list it under "not in my kitchen"; or (b) off hides it everywhere. For new catalog foods: on by default (sparse rows), or off until the coach turns it on (a stored "kitchen created at" date compared with the food's `created_at`).
- **Recommendation**: (a) generation only; new catalog foods on by default, shown once as "new in the catalog".

### D6. Catalog default caps on existing databases

- **Problem**: The approved caps (2026-12-09) live only in PR 522's bench; seed changes do not reach a seeded database, and a database seeded before 2026-08-23 has `max_units` null on every food (250 g fallback).
- **Cause**: Migration 0015 added the column without a backfill; `seed()` refuses to run twice (`seed.ts:60-62`).
- **Standard fix**: A data migration (`UPDATE ... WHERE name_key IN (...)`), as migration 0002 did.
- **Exact change**: K1-2 writes the approved caps to catalog rows. Applied alone, the bench shows options in band falling from 1030 to 940 of 1,080 and the 3-meal lunches going out of band; applied together with the house rules (one meat per meal, the extra protein part, shares) the K1 gate in section 6 must hold.
- **Also decide**: A one-off read-only `SELECT name, max_units FROM foods` on the pilot database first (it reads the remote database, so it needs the owner's yes).
- **Recommendation**: Ship the caps in the same release as the house rules, not alone, after the read-only check.

### D7. How a food says "meat", and paneer (issue 525)

- **Problem**: "one meat per meal" needs to know which foods are meat; the `protein` group holds chicken, beef, fish and daal alike. Paneer (`dairy`, lunch and dinner slots) can never be picked by construction.
- **Cause**: `foodGroup` is one coarse value (`seed-data/foods.ts:41-92`, `261-271`); `mainPattern` tries `protein` first and reaches `dairy` only when no protein food exists (`solver.ts:180-186`).
- **Standard fix**: None found as a standard; a tag list or a typed column are both common.
- **Exact change**: (a) `foods.protein_kind text null CHECK (protein_kind IN ('meat','poultry','fish','egg','dairy','legume'))`, with "meat" for the rule meaning meat, poultry and fish (to be confirmed); or (b) `foods.tags text[]` with a checked vocabulary (`meat`, ...), which feeds `CandidateFood.tags` directly. For paneer: move it to `protein`, or let the main pattern offer protein and dairy as equal choices, or leave it for the extra protein part in D8.
- **Also decide**: Does "meat" include fish and chicken?
- **Recommendation**: (b) `tags` with a checked vocabulary, starting with `meat` (meat, poultry and fish). Paneer reached through the extra protein part (D8), with no group change.

### D8. The extra protein part for large meals

- **Problem**: With the approved caps the 3-meal bulk lunch misses protein in 5 of 5 seeds; chicken stops at 180 g and qeema at 150 g.
- **Cause**: Lunch and dinner have exactly one protein part (`solver.ts:180-186`), and the share is 47% (`solver.ts:221`).
- **Standard fix**: None found.
- **Exact change**: Kitchen rule `large_meal_extra_protein { minShare }` adds `maybe(non-meat protein, dairy)` to main meals at or above `minShare`, in the house kitchen and in new kitchens.
- **Also decide**: The threshold as a share of the day (for example 0.35) or in kcal (the Kitchen prototype v1 draws "a meal over 900 kcal"), and whether coaches can change it. A share scales with the client; a kcal figure means the same plate size for everyone.
- **Recommendation**: A kcal threshold (it matches what the coach sees and the mock), house default chosen by the bench so the K1 gate holds, coach-editable.

### D9. How much of the meal pattern a coach can edit, and share bounds

- **Problem**: The brief asks for meal patterns and shares per coach. ADR-0024 says "go-to meals" and "kitchen rules" but does not say a coach can edit pattern parts.
- **Cause**: Patterns are data since ADR-0026 (`SolverConfig.template`), so either is possible.
- **Standard fix**: None found.
- **Exact change**: (a) shares only, per meal count, parts stay the house patterns; or (b) shares and parts, each part always, sometimes or never (the Kitchen prototype v1 draws this; section 4.4 shows the schema carries it with no new field).
- **Also decide**: Whether a saved pattern is a full copy of the house pattern (later house fixes never reach it; `entries_version` guards the schema) or overrides only (part key → always, sometimes or never, plus the share, applied over the current house pattern, so house fixes reach every coach). Bounds per share (for example no meal below 0.05 or above 0.5) and whether snack shapes stay fixed (ADR-0026 found the snack shape is what lets snacks reach their band).
- **Recommendation**: Shares and always, sometimes or never per part (b), because the schema costs the same and the mock already draws it, with two guards in code: a meal keeps at least one always part that can carry protein, and the reach check (D16) shows the effect before saving. Share bounds 0.05 to 0.50; snack shapes fixed. Full copy with `entries_version` (simplest, and a coach's saved pattern never changes under them), with house fixes announced rather than pushed.

### D10. How go-to meals are used

- **Problem**: ADR-0024 lists go-to meals; it does not say whether generation uses them on its own.
- **Cause**: Options per meal are solver template days (`plans.ts:282-283`), so a go-to meal can become a template entry for one option (section 3.3).
- **Standard fix**: None found.
- **Exact change**: (a) the coach inserts a go-to meal into a plan's meal by hand and the solver sizes it to the meal's target; or (b) generation fills a meal's options from the coach's go-to meals for that slot first, then the pattern.
- **Recommendation**: (a) in K1, because it is coach-driven and needs no ranking rules; (b) later, once coaches have go-to meals to measure.

### D11. The v1 rule kinds, and whether rules bind manual edits

- **Problem**: ADR-0024 gives examples ("at most one meat per meal", "exclude food X", "unit for food X is tablespoon") but no list. It says code enforces rules "on every generation and every proposal", not on a coach's own edits.
- **Cause**: Rules are new; nothing in code checks them.
- **Standard fix**: None found.
- **Exact change**: The kinds in section 3.4. Unit choice is a setting (section 4.3), not a rule.
- **Also decide**: (a) may a client rule loosen a kitchen rule (for example allow two meats for one client, or raise a kitchen cap)? (b) On a coach's own manual edit that breaks a rule: block, or warn and allow? (Proposals, ADR-0024 line 28, are always refused, never warn-and-allow.) (c) Is one meat per meal a fixed house rule or switchable per kitchen?
- **Recommendation**: The first five kinds in K1, plus `exclude_food_at_slot` and `skip_kitchen_rule` because the mock draws them and both only narrow or switch off; `require_food_at_slot` later, since it can make a meal unreachable. A client rule may override a kitchen rule in either direction (the order of authority puts the client first); manual edits warn and allow (restrictions still block); one meat per meal on by default and switchable.

### D12. Client rules when a client changes coach

- **Problem**: Client rules are per client; ADR-0024 is silent on reassignment.
- **Cause**: `coach_assignments` allows one active coach per client (`schema/tenancy.ts:156-177`).
- **Standard fix**: None found.
- **Exact change**: (a) rules belong to the client and follow them, visible to the new coach (section 4.7 uses the client policy); or (b) rules belong to the coach-client pair and the new coach starts empty.
- **Recommendation**: (a): they describe the client ("no paneer"), and losing them on a handover is the riskier failure.

### D13. A rule that a later dietary-profile change makes conflict

- **Problem**: A rule saved before an allergy is added (for example `prefer_food` of a food now restricted).
- **Cause**: Restriction checks already win in the pool, so the plan stays safe; the question is what the coach sees.
- **Standard fix**: None found.
- **Exact change**: (a) the rule is ignored for generation and flagged in the client's rule list with the reason; or (b) generation is refused until the coach removes the rule.
- **Recommendation**: (a): restrictions already make it safe, and blocking adds work without adding safety.

### D14. Energy check on coach-typed foods

- **Problem**: ADR-0024 requires code to reject an AI-drafted food whose energy and macros disagree "within a set margin (4/4/9 kcal per gram)" and leaves the margin undecided. K1 coach-typed foods are not AI drafts.
- **Cause**: No check exists; catalog values are not guaranteed to pass one either (fibre and rounding).
- **Standard fix**: Atwater general factors 4/4/9 (FAO, Food energy: methods of analysis and conversion factors, 2003, https://www.fao.org/4/y5022e/y5022e00.htm).
- **Exact change**: A `CHECK` on coach rows only: `abs(kcal - (4*protein + 4*carbs + 9*fat)) <= margin` with the margin in kcal per 100 g, or as a percentage, or no check in K1.
- **Recommendation**: Apply the same check to coach-typed foods in K1, as a percentage margin the owner picks (15% is the writer's suggestion, not a sourced number), so K2's drafts reuse it.

### D15. Where the solved meal template is stored

- **Problem**: Publish must measure the template the engine solved (`plans.ts:1104-1106`).
- **Cause**: Today the template is rebuilt from `plan_generations.config->'mealCount'`. Snack add or remove (P1.12) and "use again" (P1.14) change a plan without a generation.
- **Standard fix**: Store the value the computation used, not a reference to something editable (none found as a citable standard).
- **Exact change**: (a) `meal_plans.meal_template jsonb` with backfill (section 4.5); or (b) in `plan_generations.config`, with every non-generation change writing a new generation row.
- **Recommendation**: (a).

### D16. Unreachable meals at generation, and the reach check's pass mark and reference targets

The reach check itself is ruled (O370, section 3.9). Three details stay open.

- **Problem**: Some client and meal combinations cannot reach their macro band at any portion (cut without gluten or nuts, 3-meal lunch: protein bound 76 g against 78.3 g).
- **Cause**: The pool's best foods at their caps cannot carry the target; today it surfaces only as drift at publish.
- **Standard fix**: None found.
- **Exact change**: At generation: (a) generate anyway and show the reachability report with the levers; or (b) refuse to generate until the coach changes a lever.
- **Also decide**: (1) The reach check's pass mark: the band's low edge (the engine's own `withinBand` limit), or 90% of the protein target as the Kitchen prototype v1 draws. (2) The reference targets per goal type: the bench's profiles (a fixed reference body per goal), or targets the coach picks.
- **Recommendation**: (a) at generation; the band's low edge as the pass mark for every macro, labelled an upper bound (necessary, not sufficient, 3.5), so the Kitchen and the engine never contradict it; the bench's reference profiles, shown on screen as "for a typical client".

### D17. The bench gates

- **Problem**: Section 6 proposes numbers each phase must hold.
- **Cause**: They are the writer's proposal from the step-1 baseline, not an owner ruling.
- **Standard fix**: None found.
- **Exact change**: The table in section 6.
- **Recommendation**: Accept them as written; any PR that misses one shows the per-meal difference and asks.

### D18. Kitchen before or after ADR-0029's RLS work

- **Problem**: Kitchen's policies rely on `app.org_id`, which ADR-0029 T5a introduces; until T6b the API connects as the owner role and bypasses RLS.
- **Cause**: No code sets `app.*` settings today; ADR-0029 T5a, T6a and T6b are not built.
- **Standard fix**: PostgreSQL docs, Row Security Policies (above): policies bind only roles without `BYPASSRLS` that are not the table owner.
- **Exact change**: (a) Kitchen migrations write their policies now (inert until T6b) and ship with application filters and negative tests; or (b) Kitchen migrations wait for T5a and T6a.
- **Recommendation**: (a): the policies are correct when T6b lands, and the application filter is the primary control today, as for every existing table.

### D19. How coach foods rank against catalog foods

- **Problem**: A pattern part tries at most 8 foods (`POOL_LIMIT`, `solver.ts:368`). A coach's own food starts at rank 1, like every catalog food without learned data, so whether it is tried depends on the tie-break.
- **Cause**: `poolsFor` sorts by rank, then by id (`solver.ts:475`, issue 524).
- **Standard fix**: None found.
- **Exact change**: (a) the coach's own foods get the existing `PREFERRED_RANK_BOOST` (1.5) by default; (b) no boost, Layer 4 learns; (c) reserve pool places for coach foods (for example 2 of the 8 per part); or (d) wait for ADR-0026's smarter search. The 1.5 boost works around `POOL_LIMIT` and the tie-break (a coach food added later loses ties to older catalog foods, 3.7); it does not guarantee a place.
- **Recommendation**: (a): a coach who adds a food expects to see it used; the bench's large-kitchen gate (section 6) shows whether it is enough, and (c) is the fallback.

### D20. Where the Kitchen lives in the app (ruled: O371)

Ruled by the owner on 2026-12-16: inside Settings, which replaces Account. See section 3.10. No longer open.

### D21. A per-coach "use it at" (allowed meal slots) per food

- **Problem**: The Kitchen prototype v1 lets a coach choose where in the day each food may be used. ADR-0024 lists on or off, unit and cap per food, not slots.
- **Cause**: `foods.allowed_slots` is catalog tagging matched against `PatternChoice.slots` (the pattern tags), not against the meal being filled (`solver.ts:470-471`); mains pull fruit through `one('fruit', 'snack')` (`:183`). Overriding it would remove a fruit from every meal for "lunch only".
- **Standard fix**: None found.
- **Exact change**: (a) a new core seam, `CandidateFood.mealSlots`, filtered on `meal.slot` in `poolsFor` (3.3); `coach_food_settings.meal_slots` and `foods.meal_slots` feed it; `allowed_slots` stays catalog tagging; or (b) no per-coach slots, and `exclude_food_at_slot` rules (which use the same seam) cover the narrowing case only.
- **Also decide**: May a coach widen a food's slots beyond the catalog's (for example daal at breakfast), or only narrow them?
- **Recommendation**: (a), both widen and narrow, because slots are a coaching choice, not a safety fact; restrictions are unaffected. "Widen" means a food may be placed at a meal the catalog tagging would not offer it, but only through a pattern part whose group and `slots` tags still match it: the seam only narrows within pattern reach.

### D22. Whose kitchen applies when the generating principal is not the client's coach

- **Problem**: The spec resolves the pool from "the coach", but a plan can be generated by an org admin, after a reassignment, or on the check-in adjustment path (`routes/check-ins.ts`). The spec took this silently.
- **Cause**: `generatePlan` takes the principal; nothing says which coach's kitchen it reads.
- **Standard fix**: None found.
- **Exact change**: (a) the kitchen of the client's currently assigned coach (`coach_assignments`, one active per client) applies to every generation and edit for that client, whoever presses the button; (b) the acting principal's own kitchen; or (c) the plan's original coach, stored on the plan.
- **Recommendation**: (a): the assigned coach is who answers for the client's plan, and it keeps every reader and plan-ops check on one rule (3.1). An org admin without a coach role generates with the assigned coach's kitchen but cannot edit it.

### D23. House rules: rows per coach, or code constants

- **Problem**: "One meat per meal" and the extra protein part are seeded "for every kitchen" (D11), but the spec does not say how they exist. `skip_kitchen_rule { kitchenRuleId }` needs a row to point at.
- **Cause**: A rule that is a code constant has no id.
- **Standard fix**: None found.
- **Exact change**: (a) house rules are `kitchen_rules` rows created for each coach when the coach's kitchen is created (and backfilled for existing coaches), so a coach can switch one off and a client can skip it; or (b) code constants applied to every kitchen, with a `kitchen_settings` flag per switchable rule and `skip_kitchen_rule` limited to a fixed key.
- **Recommendation**: (a): one mechanism, visible to the coach, skip-able per client; a house default change is a data migration the owner approves.

## Acceptance (when built)

- Given a coach with a kitchen, When `generatePlan` runs for their client, Then the pool holds only catalog foods the coach has not switched off plus the coach's own non-archived foods, each restriction filter applies first exactly as today, and each food's cap and unit come from client rule, then coach setting, then catalog, then the solver fallback.
- Given any Kitchen table, When a second coach in the same organisation, or a coach in another organisation, lists or reads it, Then no row of the first coach is returned.
- Given a coach pattern, When a plan is generated, Then the plan stores the exact template solved, and publish measures drift against it.
- Given the house kitchen, When the bench runs, Then no plate holds more than one food tagged `meat`, and the section 6 K1 gate holds.
- Given a client rule that conflicts with the client's current restrictions, When it is saved, Then it is refused with the reason.
- Given a plan-ops add or swap with a food not in the acting coach's kitchen, When applied, Then it is refused and the plan is unchanged.
- Given a coach's kitchen, When `POST /v1/kitchen/reach-check` runs, Then it returns one row per goal type, meal count and main meal with each macro's target, reachable upper bound and low edge, and whether every bound reaches (an upper bound, necessary not sufficient), and no row in any table changes.
- Given a second coach or a coach in another organisation, When `GET /v1/foods` (list, id, search) runs, Then no coach food of the first coach is returned (K1-14).
- Given a plan-ops add, swap, clone or regenerate naming a food outside the applicable kitchen, a rule or reach-check body naming one, or a proposal that breaks a rule or a dietary flag, When applied, Then it is refused and nothing changes.
- Given a duplicate food group whose rows differ, When the K0 dedupe migration runs, Then it raises and deletes nothing; given identical duplicates and a feedback event naming one, Then the payload ids are rewritten and the nightly ranking refresh succeeds.
- Given a coach sets a unit with no cap, When the pool resolves the food, Then its cap is the solver fallback or a converted cap in that unit, never the native-unit cap read as the chosen unit.

## Proven by

Nothing yet. Each PR in section 7 adds its tests here.
