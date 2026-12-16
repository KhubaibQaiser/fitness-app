# Kitchen: coach-owned foods, caps, patterns and rules (ADR-0024 phase 2)

- **Status**: Proposed. Nothing here is built. Every table, column and migration below is a proposal for the owner's schema approval. All 23 decisions in section 8 are ruled (2026-12-17, O372 to O393); no Kitchen code is written until he approves the schema.
- **Date**: 2026-12-16
- **ADR**: [ADR-0024](../adr/0024-coach-kitchen-and-ai-plan-tuning.md) (Accepted 2026-12-10). Also bound by [ADR-0001](../adr/0001-hybrid-ai-nutrition.md), [ADR-0003](../adr/0003-shared-schema-tenant-isolation.md), [ADR-0015](../adr/0015-meal-ai-planner-portion-realism-and-coach-overrides.md), [ADR-0026](../adr/0026-meal-targets-and-patterns.md) and [ADR-0029](../adr/0029-security-and-tenancy-hardening.md).
- **Owner rulings this spec follows (2026-12-16)**: "Kitchen today"; keep the engine bench (PR 522); skip the separate engine logic fixes (one meat per meal, a large meal's protein, meal shares), because they become Kitchen rules and patterns; no Kitchen code until the owner approves the schema. Also the reach check stays (O370, section 3.9) and Kitchen lives inside a renamed Settings screen (O371, section 3.10). The open decisions D1 to D23 were ruled on 2026-12-17 (section 8, O372 to O393); five went against the recommendation (D5, D7, D10, D12, D13) and shape sections 3 to 7.
- **Code read**: `main` at f0cacfd2. Line numbers below are from that commit.

Unlike the other specs in this folder, this one describes behaviour that does not exist yet. When each PR in section 7 lands, the part it builds moves into "current behaviour" in the same PR, with its tests cited.

## Invariant

Kitchen changes only **where the engine's inputs come from**: which foods are candidates, each food's cap and serving unit, the meal template (shares and patterns) and a set of structured rules. It never changes who owns the numbers. Layers 1 and 2 compute every target, portion, kcal and macro; Layer 3 never puts a number on a plan; plans stay `DRAFT` until a coach publishes; allergen and dietary restrictions are checked in code before and after every solve, and no Kitchen setting or rule can loosen them. A coach's kitchen is never visible to another coach: every reader of foods, rules and patterns is scoped to the catalog plus the principal's own kitchen (3.1, K1-14).

## 1. Scope, in phases

| Phase                               | What                                                                                                                                                                                                                                                                                                                                                                                                                  | Model involved                            | Depends on                                                           |
| ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- | -------------------------------------------------------------------- |
| **K0: catalog and plan groundwork** | Unique food names and the duplicate cleanup (issue 523); a deterministic native serving unit; the meal template stored on each plan (`planDrift` reads it); an id-free tie-break in the pool (issue 524). No coach-visible change.                                                                                                                                                                                    | none                                      | this spec approved                                                   |
| **K1: Kitchen core**                | Coach-owned foods; per-coach settings over catalog foods (on or off, default unit, cap); per-coach meal patterns and shares; go-to meals, used first by generation; kitchen rules; per-client rules; the read-only reach check (O370) and a reachability report before generation; Kitchen inside Settings (O371). Kitchen screens and the client-rules UI, designed first (Fable mocks, owner approval), then built. | none                                      | K0; ADR-0029 T5a and T6a for the second (RLS) wall, see decision D18 |
| **K2: AI tuning**                   | ADR-0024 decision 2: the per-client chat thread, proposals as cards, AI-drafted food records, hosted model behind the studio setting, trial allowance.                                                                                                                                                                                                                                                                | local model by default; hosted model paid | K1. Its own spec section and PRs, written after K1 ships             |
| **K3: coach PDF**                   | Requirement P2.6: PDF templates with the coach's look and standing notes; AI writes words only.                                                                                                                                                                                                                                                                                                                       | local model for words                     | K1                                                                   |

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

| Seam                                                       | Where                                             | Used by                                               |
| ---------------------------------------------------------- | ------------------------------------------------- | ----------------------------------------------------- |
| `PatternChoice.foodIds`                                    | `poolsFor` filter                                 | go-to meals (3.3, 3.3a), later `require_food_at_slot` |
| `CandidateFood.mealSlots`                                  | `poolsFor` filter on `meal.slot`                  | the coach's "use it at" (3.1, D21)                    |
| `CandidateFood.proteinKind` and `SolverConfig.plateLimits` | plate search                                      | `max_per_meal` (3.4)                                  |
| a non-meat protein selector on a pattern part              | `poolsFor` (choice carries `excludeProteinKinds`) | `large_meal_extra_protein` (3.4)                      |
| a slot-scoped rank boost                                   | `foods.ts` ranking, not core                      | `prefer_food { slot }` (3.4)                          |

### 3.1 Coach foods and settings feed `CandidateFood`

`candidatesForRestrictions` gains the coach (and the client, for client rules) as inputs. For each food the pool resolves:

| `CandidateFood` field                                    | Resolved as                                                                                                                                                                                                                                                                                                                  |
| -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| membership                                               | catalog foods that are on for this coach (a settings row's `enabled`, else on only if the food existed when the coach's kitchen was created, D5, 4.3a), plus the coach's own non-archived foods; then every restriction filter exactly as today (they run first and are unchanged); then client rules `exclude_food`         |
| `maxUnits`                                               | resolved **unit first, then cap** (below): the first of client rule `max_portion`, coach setting `max_units`, catalog `foods.max_units` whose stored unit equals the resolved unit, else the solver fallback (ADR-0024 decision 1's order of authority; D11: a client rule may override a kitchen value in either direction) |
| `servingUnits[0]`                                        | resolved first: client rule `servingUnitId` ?? coach setting `serving_unit_id` ?? the food's native unit (`foods.native_unit_id`, section 4.2). A cap is stored with the unit it is counted in (D4); it is used only when that unit is the resolved one                                                                      |
| `rankScore`, `rankBySlot`                                | as today, plus a client rule `prefer_food` uses the existing `PREFERRED_RANK_BOOST`; coach-owned foods get the same `PREFERRED_RANK_BOOST` by default (D19)                                                                                                                                                                  |
| `allowedSlots`                                           | unchanged: the catalog's pattern tagging (`foods.allowed_slots`), which the engine matches against `PatternChoice.slots`, not against the meal being filled (`solver.ts:470-471`). The coach's "use it at" is a different field, `mealSlots`, matched against `meal.slot` (D21)                                              |
| `mealSlots` (new, optional)                              | the coach's "use it at" (`coach_food_settings.meal_slots`, or `foods.meal_slots` on a coach food); unset means any meal. A setting only changes where a food may be picked; it never touches nutrition or restriction data                                                                                                   |
| everything else (`per100g`, `allergenTags`, `foodGroup`) | the food row itself. Kitchen never overrides nutrition data, allergen tags or dietary flags of a catalog food                                                                                                                                                                                                                |

**Unit-first cap resolution.** The cap and the unit are one pair, so the pool resolves the unit before any cap. A cap stored in another unit is converted through grams (`cap_g = max_units × unit.grams`, then `floor(cap_g / chosen.grams × 2) / 2`) or, if it cannot be converted exactly, dropped for the solver fallback. Two traps this avoids: when a coach picks a unit but sets no cap, the chain would otherwise fall to `foods.max_units`, which is in the native unit (`solver.ts:441-458`); and a client `max_portion` carries its own `servingUnitId`, which becomes `servingUnits[0]` for that client's solve. `UNIT_MAX = 8` (`solver.ts:363`) clamps every cap in units, so a coach who picks "g" gets at most 8 g; the API refuses a unit whose `grams` makes the clamp meaningless (D4).

Restriction filters stay the first conditions in the query and are never conditional on a Kitchen setting. A coach setting or rule can never loosen a restriction. It can remove a food, set a cap, choose a unit, change a rank, or (a client rule only, D11) override a kitchen preference, but never reintroduce a restricted food.

**Kitchen visibility on every reader.** Required authorisation in the design: `listFoods` (`foods.ts:41`, behind `GET /v1/foods`) and `foodsById` (`foods.ts:249`, used by plan-ops and check-ins) are scoped to `owner_coach_id IS NULL OR (org_id = principal.org AND owner_coach_id = principal.coach)`, with a negative test that a second coach and a coach in another organisation get no coach food by list, by id or by search (PR K1-14). Rule params, go-to meal items and reach-check bodies that name a food id pass the same visibility check on write and on use (3.4, 3.9).

**Off hides everywhere (D5, O376).** A catalog food that is off for the coach is hidden from generation, from `listFoods`, from search and from every manual picker (plan-ops add, swap and the swap suggestions), and plan-ops refuses it as a new or replacement food. `foodsById` still returns it for display, so existing plan items and history keep their food. The off test is one SQL condition, written once and shared by the pool and every reader.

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

`poolsFor` (`solver.ts:461-489`) adds `&& (choice.foodIds === undefined || choice.foodIds.includes(f.id))` to its filter. The portion search is unchanged: each food still moves in half-unit steps up to its ceiling and the meal is judged against its band. If a go-to meal's food is not in the client's pool (an allergen, a client rule), that part has no candidates: a required part fails closed with `NO_CANDIDATES`, exactly as today, and the coach sees which food was removed and why. How generation uses go-to meals (D10) is 3.3a.

**The meal-slot filter (second seam).** `allowedSlots` is a pattern tag, not "the meal being filled": mains pull fruit through `one('fruit', 'snack')` (`solver.ts:183`), breakfast falls back to `one('protein', 'lunch', 'dinner')` (`solver.ts:172`) and snacks pull `one('protein', 'breakfast')`. Filtering on it would remove a fruit from every meal when "use it at: lunch" is set, and "snack only" would not keep a food out of lunch. So core gains an optional `CandidateFood.mealSlots?: readonly MealSlot[]`, and `poolsFor` adds `&& (f.mealSlots === undefined || f.mealSlots.includes(meal.slot))`. `allowedSlots` stays catalog tagging and is not overridden by any coach setting. With `mealSlots` unset the filter is a no-op.

### 3.3a Generation fills a meal's options from go-to meals first (ruled: D10, O381)

The owner's pick on 2026-12-17, against the recommendation: "Generation uses them first". From K1, for each meal slot generation fills that meal's options from the coach's go-to meals for the slot first, then from the pattern. It is an Opus plan-logic PR (K1-6b) with its own bench gate (section 6).

- **Selection.** Per slot, the candidates are the coach's non-archived go-to meals for that slot, in the order `lower(btrim(name))`, then `id`. Option i takes the i-th go-to meal; options beyond the number of go-to meals are filled from the pattern. Nothing random.
- **Sizing to the meal target.** Each chosen go-to meal becomes the `MealTemplateEntry` for that option, with the slot and `share` of the pattern's entry for the meal. A non-optional item is a required part with `foodIds: [foodId]`, an optional item an `optional` part; the part's choice `group` is the food's `foodGroup` and its `slots` are the food's own `allowedSlots`, so catalog tagging cannot block a food the coach chose. The solver sizes every portion in half-unit steps to the meal's band, as always (4.6 stores no portions).
- **Fallback.** A go-to meal fails for an option when (a) a required item is not in the client's pool (restriction, client rule, off, archived, or the food's `mealSlots` excludes the slot): `NO_CANDIDATES`; (b) no portion combination lands in the meal's band; or (c) the meal breaks a plate rule, for example two meats. That option falls back to the pattern, and the generation report names the go-to meal, the option and the reason (the removed food, the macro out of band, or the rule). An optional item that is not in the pool is dropped and the meal is used without it. No silent substitution.
- **Safety (ADR-0001, ADR-0024 decision 3).** Go-to meals only change which foods a part may take. Restriction filters run first and are unchanged; after the solve `assertNoRestrictedFoods`, `assertDietaryFlags` and `assertPlanRules` run on the final items whichever path filled the option. A go-to meal never bypasses a restriction, a cap or a rule. No model is involved; plans stay `DRAFT`.
- **Stored.** `meal_plans.meal_template` holds the pattern's entries (what drift measures, 4.5); which go-to meal filled which option is stored in `plan_generations.validation` with the report.

### 3.4 Rules feed the pool, the template, a plate constraint and a post-check

Only rule kinds that code can check exist (ADR-0024 decision 1). v1 kinds (ruled, D11, O382). Rule params carry real foreign-key columns, not jsonb ids (4.7):

| Kind                       | Scope             | Params (zod-validated)                                     | Engine effect                                                                                                                                 | Post-check                 |
| -------------------------- | ----------------- | ---------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------- |
| `exclude_food`             | client            | `{ foodId }`                                               | SQL pool filter, after restrictions                                                                                                           | food not in plan           |
| `max_portion`              | client            | `{ foodId, maxUnits, servingUnitId }`                      | `CandidateFood.maxUnits` (and unit)                                                                                                           | portion ≤ cap              |
| `prefer_food`              | client            | `{ foodId, slot? }`                                        | rank boost (same as `preferred:` today)                                                                                                       | none (a preference)        |
| `max_per_meal`             | kitchen or client | `{ count }` (count ≥ 1; counts meat, poultry and fish, D7) | plate constraint in the search (below)                                                                                                        | count per option ≤ `count` |
| `large_meal_extra_protein` | kitchen           | `{ minShare }` or `{ minKcal }` (D8)                       | template transform: main meals at or above the threshold get an optional extra part of non-meat protein or dairy (D8)                         | none                       |
| `exclude_food_at_slot`     | kitchen or client | `{ foodId, slot }`                                         | per-slot pool filter on `meal.slot` through the meal-slot seam (the food stays usable at other slots)                                         | food not in that slot      |
| `require_food_at_slot`     | kitchen or client | `{ foodId, slot }`                                         | later, not in K1 (D11): a required single-food part (`foodIds`, 3.3) added to that slot's pattern; if the client cannot eat it, refused (4.7) | food present in that slot  |
| `skip_kitchen_rule`        | client            | `{ kitchenRuleId }`                                        | the named kitchen rule is not applied for this client (the per-client switch in the Kitchen prototype v1)                                     | none                       |

Seams beyond the plate limit that these kinds need, each additive and a no-op when unused: a **non-meat protein selector** for `large_meal_extra_protein` (the added part's choice excludes foods whose `protein_kind` is meat, poultry or fish, because `POOL_LIMIT`'s top 8 can fill entirely with meats, so a filter after the cut would leave the part empty); and a **slot-scoped boost** for `prefer_food { slot }` (today's boost is all-slot, `foods.ts:218-231`; it moves to a `(foodId, slot)` boost applied in the pool query, not in core).

The last three are drawn in the Kitchen prototype v1 (not approved). D11 (O382) rules that `exclude_food_at_slot` and `skip_kitchen_rule` ship in K1 and `require_food_at_slot` comes later; a client rule may override a kitchen rule in either direction, and a manual edit that breaks a rule warns and is allowed (restrictions always block).

The plate constraint is the second core seam, additive like 3.3:

```ts
// packages/core/src/nutrition/solver.ts (proposed, additive)
export type ProteinKind = 'meat' | 'poultry' | 'fish' | 'egg' | 'dairy' | 'legume';
export type PlateLimit = { readonly kinds: readonly ProteinKind[]; readonly max: number };
// CandidateFood gains: readonly proteinKind?: ProteinKind;   (from foods.protein_kind, D7)
// One meat per meal: { kinds: ['meat', 'poultry', 'fish'], max: 1 }
// SolverConfig gains:  readonly plateLimits?: readonly PlateLimit[];
```

The plate search skips any combination in which more than `max` picked foods have a `proteinKind` in `kinds`. Search order, scoring, bands and portion maths do not change. With no limits the search is byte-identical to today.

A new pure function `assertPlanRules(items, foodsById, rules)` runs after every solve, next to `assertNoRestrictedFoods`, and a separate `assertDietaryFlags` (ADR-0024 decision 3's second, independent dietary-flag check: halal, vegetarian, vegan, no beef, no pork, no alcohol) runs on the same items. Generation fails closed (`REJECTED`) on either, as it does on the allergen check.

`assertDietaryFlags` also runs in plan-ops add and swap (`plan-ops.ts:153`, `:257`, which run only the allergen check today), because ADR-0024 sends accepted proposals through plan-ops and requires the dietary-flag check there. Rules are enforced on every proposal (ADR-0024 line 28): a proposal that breaks a rule or a restriction is refused, never warn-and-allow (D11(b) covers a coach's own manual edits only). Plan-ops add, swap, clone and regenerate (`plan-ops.ts:204`) and every rule kind check that each food id is visible in the kitchen that applies (3.1, D22).

### 3.5 How the skipped engine fixes become Kitchen data

| Skipped fix                                                   | Kitchen form                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | What the bench says (PR 522, step-1 note)                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **One meat per meal** (P1.17)                                 | Kitchen rule `max_per_meal { count: 1 }` (counts `protein_kind` meat, poultry and fish), seeded as the house default for every kitchen (D11), enforced by the plate limit and `assertPlanRules`. Uses `foods.protein_kind` (D7, 4.1): today the `protein` group mixes chicken and beef with daal (`seed-data/foods.ts:41-92`), so the group cannot express it.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Today it holds only by pattern shape: lunch and dinner have one protein-or-dairy part (`solver.ts:180-186`). 0 of 1,080 plates have two protein-group foods, under both cap tables. It breaks the moment a pattern gets a second protein part, which 3.5 row 2 needs.                                                                                                                                                                                                                           |
| **A second protein or dense side for large meals**            | Kitchen rule `large_meal_extra_protein { minShare }`: an optional part (non-meat protein, then dairy) added to main meals at or above the share. With one meat per meal it can only add daal, paneer, yogurt or egg.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | With the approved caps, the **3-meal lunch for all three bulk profiles** (1,462 kcal) finds no plate in band in 0 of 5 seeds: every miss is protein low, because chicken stops at 180 g and qeema at 150 g. The kcal upper bound (about 1,580) is reachable; the protein is not. Both the target (56 g) and the reach (81 g) are for the lunch row; the reach figure is the sum of per-macro maxima, so it can sit above the band's low edge and the row still show "no plate in band" (below). |
| **Per-coach meal shares**                                     | The coach meal pattern's `share` per meal (3.2), with each share within 0.05 to 0.50 (D9).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | The 3-meal lunch is 47% of the day (`solver.ts:221`). Lowering it moves kcal and protein to breakfast and dinner, which pass today.                                                                                                                                                                                                                                                                                                                                                             |
| **Protein reachability for gluten-free and nut-free clients** | Not a rule: a **reachability report**. Before solving, code computes each meal's upper bound per macro from the resolved pool at its caps (the same numbers the bench's "upper bound" column computes). A meal whose bound for any macro is below that macro's band low edge is named to the coach with the macro and the foods and caps that limit it, and the levers are Kitchen data: raise a cap, add a coach food that the client can eat, add the extra protein part, change the shares. The same computation, run without a client against the kitchen's own caps, rules and shares for a set of reference profiles, is the Kitchen screen's read-only **reach check** (drawn in the Kitchen prototype v1; it uses the bench's upper-bound idea, PR 522's `reachOf`). **The check is necessary, not sufficient.** Each macro's bound is maximised on its own, so a meal can pass every bound and still have no plate in band: in the bench, bulk 3-meal lunch (target 56 g protein, reach 81 g) and cut 3-meal lunch (reach 81 g against a low edge of 78.3 g) both show "no plate in band" although the bound reaches; of the 12 failing rows, a protein-only check flags 1 and another is a carbs miss. So the screen words a pass as "can reach" (an upper bound), never "will fit", and a failure to fit is reported by generation's report from the real solve. It is computed on request and stores nothing, so it needs no table. The owner ruled that it ships (O370, section 3.9). Generation reports an unreachable meal and still generates (D16, O387); a client-rule conflict is different and refuses generation (D13, 4.7). | **Cut without gluten or nuts, 3-meal lunch**: protein upper bound 76 g against a band low edge of 78.3 g, so "can't reach protein" whatever the seed. **Bulk without gluten or nuts, breakfast at 3, 4 and 5 meals**: carbs under, protein over; at 3 meals "can't reach carbs". Today these come out as out-of-band options the coach must acknowledge at publish, with no reason given.                                                                                                       |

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

**Inputs.** The coach's resolved pool with no client restrictions (catalog foods not switched off plus the coach's own foods, each at its resolved cap, unit and slots), the coach's active pattern per meal count (or the house default), and a fixed set of reference targets per goal type. The Kitchen screen may send unsaved edits (a cap, a share, a rule switch) so the coach sees the effect before saving. The pass mark is the band's low edge for every macro, and the reference targets are the bench's profiles, shown as "for a typical client" (D16, O387).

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

| Column           | Type                                                   | Rule                                                                                                                                                                                                                                                                                              |
| ---------------- | ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `org_id`         | `uuid null` → `organizations.id`                       | null on catalog rows                                                                                                                                                                                                                                                                              |
| `owner_coach_id` | `uuid null` → `coaches.id`                             | null on catalog rows                                                                                                                                                                                                                                                                              |
| `confirmed_by`   | `uuid null` → `users.id`                               | who confirmed a coach food                                                                                                                                                                                                                                                                        |
| `native_unit_id` | `uuid null`                                            | the native unit the catalog `max_units` is counted in; composite FK `(id, native_unit_id)` → `food_serving_units (food_id, id)`, deferrable so food and unit insert in one transaction                                                                                                            |
| `meal_slots`     | `meal_slot[] null`                                     | a coach food's "use it at" (D21); null means any meal                                                                                                                                                                                                                                             |
| `protein_kind`   | `text null`                                            | `CHECK (protein_kind IN ('meat','poultry','fish','egg','dairy','legume'))` (D7). Set by data migration on the catalog's protein-group foods and paneer (4.8); null is not counted by the one-meat rule, so a coach protein-group food may not be null (`foods_coach_protein_kind_ck` below, O394) |
| `confirmed_at`   | `timestamptz null`                                     | when                                                                                                                                                                                                                                                                                              |
| `archived_at`    | `timestamptz null`                                     | a coach food is archived, never deleted: `meal_plan_items.food_id` references it                                                                                                                                                                                                                  |
| `name_key`       | `text generated always as (lower(btrim(name))) stored` | the uniqueness key (issue 523)                                                                                                                                                                                                                                                                    |

Constraints:

- `foods_owner_ck`: `(org_id IS NULL) = (owner_coach_id IS NULL)`.
- `foods_source_owner_ck`: `(source = 'tenant') = (owner_coach_id IS NOT NULL)`. The `food_source` enum already has `tenant` (`schema/enums.ts:47`) and no row uses it.
- `foods_confirmed_ck`: `owner_coach_id IS NULL OR (confirmed_by IS NOT NULL AND confirmed_at IS NOT NULL)`. A coach food exists in `foods` only once confirmed; K2's AI drafts live in `food_drafts`, so "an unconfirmed draft cannot enter any candidate pool" holds by construction.
- `foods_coach_slots_ck`: `owner_coach_id IS NULL OR cardinality(allowed_slots) > 0` (an empty list is never selected, `solver.ts:31`).
- `foods_coach_flags_ck`: for coach rows, `dietary_flags` carries `halalStatus` and every boolean key explicitly (`vegetarian`, `vegan`, `containsPork`, `containsAlcohol`, `containsBeef`), so no restriction filter falls through on a missing key (`foods.ts:97-114` uses `coalesce(..., false)` for the `contains*` flags).
- `foods_max_units_ck`: `max_units IS NULL OR (max_units BETWEEN 0.5 AND 8 AND max_units * 2 = trunc(max_units * 2))`, matching the solver's clamp and step (`solver.ts:362-364`); and `foods_max_units_unit_ck`: `max_units IS NULL OR native_unit_id IS NOT NULL`, so a cap always names its unit.
- `foods_coach_allergens_ck`: for coach rows, `allergen_tags <@ ARRAY[...]` over the 14 `ALLERGENS` codes (`restrictions.ts:3`), so a typo such as "peanuts" cannot defeat both allergen checks; `foods_coach_group_ck`: `food_group` is one of the solver's `FoodGroup` values. The API validates both with zod built from the same core constants (`isAllergen`, `restrictions.ts:50`), and the database check is the second wall. ADR-0024's "allergen and dietary flags set explicitly" is checked here for allergens (this check) and for dietary flags (`foods_coach_flags_ck`).
- `ON DELETE`: `org_id`, `owner_coach_id`, `confirmed_by` all `NO ACTION`.
- `foods_coach_energy_ck` (D14, 15% margin): for coach rows, `kcal` must be within 15% of `4·protein + 4·carbs + 9·fat` (per 100 g). The API runs the same function from core, and K2's drafts reuse it.
- `foods_coach_protein_kind_ck` (D7 check, O394): `CHECK (owner_coach_id IS NULL OR food_group <> 'protein' OR protein_kind IS NOT NULL)`. A coach-owned food in the protein group must say what it is, so it cannot dodge the one-meat rule with a null. The API validates the same rule with zod (a `superRefine` on the coach-food body: `foodGroup === 'protein'` requires `proteinKind`, a member of the six values) and refuses with HTTP 422 `PROTEIN_KIND_REQUIRED`, message "A protein food needs a protein kind: meat, poultry, fish, egg, dairy or legume." Catalog rows are exempt from the check; K1-2 sets their kind (4.8).

Indexes:

- `foods_catalog_name_uq`: unique `(name_key) WHERE owner_coach_id IS NULL`.
- `foods_coach_name_uq`: unique `(org_id, owner_coach_id, name_key) WHERE owner_coach_id IS NOT NULL` (coaches are per user across organisations, `tenancy.ts:143-154`, so `org_id` is in every unique key). A coach food may share a catalog food's name (D3); every picker labels it "yours".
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

The policy is organisation-level; "only my coach" is the application filter (`owner_coach_id = principal.coachId`) on every Kitchen read and in the pool query, proven by a negative test. Why not coach-level RLS: flaw 2 in 3.7 (D1).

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
| `enabled`                  | `boolean not null`                   | no default: the API writes the explicit value. Off hides the food from generation and every manual picker (D5, 3.1)                                                                               |
| `serving_unit_id`          | `uuid null`                          | composite FK `(food_id, serving_unit_id)` → `food_serving_units (food_id, id)`, so the unit always belongs to the food                                                                            |
| `max_units`                | `numeric(4,1) null`                  | same check as `foods.max_units`; counted in `serving_unit_id`, else in the native unit                                                                                                            |
| `meal_slots`               | `meal_slot[] null`                   | the coach's "use it at" (D21), matched against the meal being filled; null means any meal. `CHECK (meal_slots IS NULL OR cardinality(meal_slots) > 0)`. Catalog `allowed_slots` is not overridden |
| `updated_by`               | `uuid not null` → `users.id`         |                                                                                                                                                                                                   |
| `created_at`, `updated_at` | `timestamptz not null`               |                                                                                                                                                                                                   |

- Primary key `(org_id, coach_id, food_id)`. A missing row means the catalog default: on if the food existed when the coach's kitchen was created, else off (D5, 4.3a).
- Indexes on every foreign key: `(food_id)`, `(serving_unit_id)`, `(coach_id)` on its own (the primary key leads with `org_id`), `(updated_by)`.
- `CHECK (max_units IS NULL OR serving_unit_id IS NOT NULL)`: a real SQL check, so a cap is always stored with the unit it is counted in (D4). When a coach sets a cap on a food's native unit, the API stores that unit's id explicitly (`foods.native_unit_id`); it never stores a cap with a null unit.
- RLS: `org_id = app.org_id` for `USING` and `WITH CHECK`; coach scope in the application.
- Writes: `INSERT ... ON CONFLICT (org_id, coach_id, food_id) DO UPDATE` (one atomic statement).

### 4.3a `coach_kitchens`: when a coach's kitchen was created (D5)

| Column                     | Type                                 | Rule                                                            |
| -------------------------- | ------------------------------------ | --------------------------------------------------------------- |
| `org_id`                   | `uuid not null` → `organizations.id` | `ON DELETE NO ACTION`                                           |
| `coach_id`                 | `uuid not null` → `coaches.id`       |                                                                 |
| `kitchen_created_at`       | `timestamptz not null`               | the moment the kitchen exists; compared with `foods.created_at` |
| `created_at`, `updated_at` | `timestamptz not null`               |                                                                 |

- Primary key `(org_id, coach_id)`; index `(coach_id)`; RLS by organisation, as 4.3.
- The migration backfills one row per existing coach with `kitchen_created_at` = the migration time, so every catalog food that exists then is on and every food added later starts off. A new coach's row is created with the coach (with the house `kitchen_rules` rows, D23).
- The effective default for a catalog food without a settings row is `foods.created_at <= kitchen_created_at`. A row in `coach_food_settings` wins. The pool, `listFoods`, search and the plan-ops pickers use this one predicate (3.1).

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
- `entries` is a full copy of the house pattern at save time (D9), so a later fix to a house pattern never reaches a coach who saved one; house fixes are announced, not pushed. Guards in code: a meal keeps at least one always part that can carry protein, every `share` is within 0.05 to 0.50, and snack shapes are fixed. Indexes: `(coach_id)`, `(created_by)`; all foreign keys `NO ACTION`.
- Why jsonb rather than tables for parts and choices: the template is read whole, written whole, already has a typed schema in core, and is snapshotted onto plans as a value. Normalising it into four tables would buy nothing the zod schema does not already enforce (D9: a coach edits shares and always, sometimes or never per part).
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
- Stored on the plan row, not in `plan_generations.config` (D15).

### 4.6 `coach_meals` and `coach_meal_items`: go-to meals

`coach_meals`: `id`, `org_id`, `coach_id`, `name text not null` (`CHECK (length(btrim(name)) BETWEEN 1 AND 80)`), `slot meal_slot not null`, `archived_at timestamptz null`, `created_by`, `created_at`, `updated_at`. Unique `(org_id, coach_id, lower(btrim(name))) WHERE archived_at IS NULL`. Index `(org_id, coach_id, slot) WHERE archived_at IS NULL`.

`coach_meal_items`: `coach_meal_id uuid not null` → `coach_meals.id ON DELETE CASCADE`, `food_id uuid not null` → `foods.id ON DELETE NO ACTION`, `position smallint not null`, `optional boolean not null default false`. Primary key `(coach_meal_id, position)`; unique `(coach_meal_id, food_id)`; index `(food_id)`. No portion column: the solver sizes every portion (ADR-0001 Layer 2); a coach who wants a fixed amount uses a client `max_portion` rule or edits the plan.

The meal's foods must be visible in the coach's kitchen (catalog or own), checked by the API on write and again by the pool on every use. RLS through the parent row's `org_id`. Generation reads them first for each slot (3.3a).

### 4.7 `kitchen_rules` and `client_rules`

Two tables, because their visibility differs: kitchen rules are coach data; client rules are data of one coach-client pair (D12: a new coach starts empty) and follow the client's scope.

`kitchen_rules`: `id`, `org_id`, `coach_id`, `kind text not null`, `params jsonb not null` (numbers and flags only), `food_id uuid null` → `foods.id`, `slot meal_slot null`, `target_rule_id uuid null` → `kitchen_rules.id`, `enabled boolean not null default true`, `created_by`, `created_at`, `updated_at`, `archived_at`.

`client_rules`: `id`, `outlet_id uuid not null`, `client_id uuid not null`, `coach_id uuid not null` → `coaches.id` (the coach the rule belongs to, D12), `kind`, `params`, `food_id`, `slot`, `target_rule_id` → `kitchen_rules.id` (as above), `enabled`, `created_by`, `created_at`, `updated_at`, `archived_at`.

Both:

- `CHECK (kind IN (...))` listing the v1 kinds (D11). A `text` plus `CHECK` rather than a Postgres enum, so adding a kind is a constraint swap, not an `ALTER TYPE` (the repo needed migration 0017 just to add one feedback kind).
- The food, slot and target ids that rules refer to are real columns, so they have foreign keys and indexes (`food_id`, `target_rule_id`), and a per-kind CHECK says which are required: for example `CHECK (kind NOT IN ('exclude_food','max_portion','prefer_food','exclude_food_at_slot','require_food_at_slot') OR food_id IS NOT NULL)`, `CHECK (kind NOT IN ('exclude_food_at_slot','require_food_at_slot') OR slot IS NOT NULL)`, `CHECK ((kind = 'skip_kitchen_rule') = (target_rule_id IS NOT NULL))`. `max_portion` keeps `maxUnits` in `params` and its unit in a `serving_unit_id` column with composite FK `(food_id, serving_unit_id)` → `food_serving_units (food_id, id)`.
- `CHECK (jsonb_typeof(params) = 'object')`; params validated per kind by a zod discriminated union at the API, and again when read (a row that fails parsing fails generation closed with the rule id, never silently skipped).
- Partial unique indexes stop duplicates: `(client_id, coach_id, kind, food_id, coalesce(slot::text, '')) WHERE archived_at IS NULL AND kind IN ('exclude_food','max_portion','prefer_food','exclude_food_at_slot','require_food_at_slot')` (so `prefer_food` at two slots is allowed), and one mutual-exclusion rule: a second unique index on `(client_id, coach_id, food_id) WHERE archived_at IS NULL AND kind IN ('exclude_food','prefer_food')` so a food cannot be both excluded and preferred. The same shapes with `(org_id, coach_id)` replace `client_id` on `kitchen_rules`.
- Binding: `client_rules` has a composite foreign key `(client_id, outlet_id)` → `clients (id, outlet_id)` (a unique key on `clients`, added in the same migration), and under ADR-0029 T6a the organisation is derived through the outlet or client, so `client_rules` carries no separate `org_id` copy that can drift. Kitchen tables bind `(org_id, coach_id)` to a `memberships` row of that organisation and the coach's user (composite FK, columns confirmed against `schema/tenancy.ts` in K1-3), so a coach row cannot sit in an organisation the coach does not belong to. All foreign keys `NO ACTION`.
- Indexes: `kitchen_rules (org_id, coach_id) WHERE archived_at IS NULL`; `client_rules (client_id, coach_id) WHERE archived_at IS NULL`; `client_rules (coach_id)`; `client_rules (outlet_id)`.
- Every food id a rule names (`food_id`) passes the kitchen-visibility check on write and on use, for every rule kind (3.1).
- RLS: `kitchen_rules` by organisation (coach scope in the application). `client_rules` with the client-table policy of ADR-0029 T6a: organisation first, then `app.org_wide`, `app.outlet_ids`, `app.assigned_client_ids`, exactly like `client_dietary_profiles`, plus the coach term (D12): a row is visible only when `coach_id` is the client's current coach. No `app.coach_id` setting exists today (D1), so the term is the application filter now and moves into the policy if ADR-0029 adds that setting.
- A rule is refused on save, with the reason, when it conflicts with the client's current restrictions (for example `prefer_food` of a food carrying the client's allergen).
- **A later conflict refuses generation (D13, O384, against the recommendation).** When a later change to the client's diet makes a saved client rule conflict, generation is refused with a clear error (`RULE_CONFLICT`) naming the rule (id, kind, food and the restriction) until the coach changes or removes it. The check is the save-time function, run before the solve. This is not the unreachable-meal case of D16 (3.5), which reports and still generates.
- **Handover (D12, O383, against the recommendation).** Rules belong to the coach-client pair. When a client is reassigned the new coach reads no old rows and starts empty. The old coach's rows are kept but inactive: nothing is written on the handover, and if the client returns to that coach the rows apply again. Archiving them on handover is the alternative, not chosen (ruled, O394).
- Free-text coach instructions stay in `coach_meal_instructions` and stay narration-only (ADR-0015 D2).

### 4.8 Data migration from today's seed and catalog

In K0, in this order, inside the migration that adds the unique name index:

0. `SET lock_timeout = '5s'`.
1. Find duplicate catalog names by `lower(btrim(name))` (a fresh migrated and seeded database has 40 rows for 33 names, issue 523: migration 0002 inserts 7 breakfast foods, then `seed()` inserts all 33).
2. **Guard.** For each duplicate group the migration compares every nutrition column (`per100g`), `allergen_tags`, `dietary_flags`, `allowed_slots`, `max_units`, the unit rows and `food_group`; if any differ it **raises an exception naming the group**, so a survivor is never chosen on age alone (issue 523 checked 3 of 7 duplicate groups; the production database is unchecked). Nothing is deleted until the guard passes.
3. Pick the survivor per name (the oldest `created_at`, ties by `id`) and re-point every reference to it: `meal_plan_items.food_id`, `food_serving_units.food_id` (dropping the duplicate's units when the survivor already has that unit name), and the `dislike:<id>` and `preferred:<id>` codes in `dietary_restrictions.code`. **Rewrite the food ids inside `ai_feedback_events.payload`**: `from` and `to` (`plan-ops.ts:166`) and `foodId` and `foods[].foodId` (`ranking-refresh.ts:55-105`), with one `UPDATE ... jsonb_set` per path. `food_rankings` is not merged: the rows of deleted ids are removed, because `refreshFoodRankings` recomputes the table from the feedback events.
4. **The ranking cron.** The nightly `refreshFoodRankings` upserts rows for any food id found in feedback payloads. If a payload still named a deleted id the upsert would break the `food_rankings.food_id` foreign key and the cron would fail every night. The rewrite in step 3 is what prevents that, and a test seeds a feedback event naming a duplicate, runs the migration, runs the refresh, and asserts it succeeds.
5. Delete the duplicate rows (D3, O374: re-point and delete, with the guard in step 2).
6. Create the unique indexes (non-concurrent on the tiny table, with the `-- allow` waiver, 4 intro).
7. Change `seed()` to insert foods with `ON CONFLICT (name_key) WHERE owner_coach_id IS NULL DO NOTHING`, and make migration 0002's breakfast foods the only source of those 7 (or remove them from `FOOD_SEED`); a test asserts 33 rows for 33 names after migrate plus seed.

Catalog default caps (`foods.max_units`): migration 0015 added the column without a backfill, so a database seeded before 2026-08-23 has none, and seed changes never reach an already-seeded database (`seed.ts:60-62`). The approved caps (`APPROVED_CAPS_2026_12_09` in PR 522, all 33 foods) are written to existing databases in the same release as the house rules, after the owner's read-only pilot query (D6, O377). Migration 0002's `UPDATE "foods" ... WHERE "name" IN (...)` is the precedent.

`foods.protein_kind` (D7) is backfilled for the 33 catalog foods in a data migration (K1-2), by name, with the list in the PR for the owner to check. The same migration moves paneer from the `dairy` group to the `protein` group (issue 525) with `protein_kind = 'dairy'`. Every catalog row in the protein group must have a non-null `protein_kind` when K1-2 finishes: the migration ends with an assertion that raises if any catalog protein-group food (paneer included) is still null, so a food added to the list later cannot slip through; because the lunch and dinner protein pools change, the PR shows the bench's per-meal difference.

## 5. Safety: how each rule still holds

| Rule (ADR-0001, ADR-0024 decision 3)           | How Kitchen keeps it                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Layers 1 and 2 own the numbers                 | Kitchen tables hold no target, kcal or macro of a plan item. A coach food's `per_100g` is food data the coach typed and confirmed (K1 has no model); plan item macros are `portionMacros(per100g, grams)` as today.                                                                                                                                                                                                                                                                                                             |
| Layer 3 never emits kcal or macros onto a plan | K1 has no model path. K2's drafted foods live in `food_drafts`, not `foods`, until a coach confirms them (4.1 `foods_confirmed_ck`).                                                                                                                                                                                                                                                                                                                                                                                            |
| Plans stay `DRAFT`                             | Generation still creates `DRAFT` (or `NEEDS_REVIEW`); publish still needs `reviewed` and the drift acknowledgement, now measured against the stored template (4.5).                                                                                                                                                                                                                                                                                                                                                             |
| Allergen and restriction checks stay in code   | Restriction filters stay the first SQL conditions and never depend on a Kitchen setting. After the solve: `assertNoRestrictedFoods` (unchanged), the new `assertDietaryFlags` (ADR-0024's second check) and `assertPlanRules`. Manual edits keep the allergen check and gain the dietary-flag check and the kitchen-visibility check (3.4, 3.7 flaw 3). Proposals are never warn-and-allow. Go-to meal generation (3.3a) runs inside these checks, and a client rule that a diet change made conflict refuses generation (4.7). |
| Order of authority                             | Restrictions, then client rules, then kitchen rules and settings, then the house defaults. A rule or setting can never loosen a restriction: it can narrow the pool, set a cap or unit, or change a rank, and a client rule may override a kitchen preference, but none can reintroduce a restricted food. A rule that conflicts with a restriction is refused with its reason (4.7).                                                                                                                                           |
| Coach food data defeats both checks if wrong   | ADR-0024's accepted risk. Mitigation in K1: every allergen tag and dietary flag must be set explicitly on a coach food, allergen codes are checked against the 14 `ALLERGENS` and dietary flags by `foods_coach_flags_ck` (4.1), the confirmation is stored and shown where the food is used.                                                                                                                                                                                                                                   |
| Tenant isolation                               | Organisation-level RLS on every new table plus the coach filter in the application, with a negative test per table: a second coach in the same organisation, and a coach in a second organisation, see none of the first coach's kitchen rows (ADR-0003 consequences).                                                                                                                                                                                                                                                          |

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

The 5 snack rows without egg or milk fail under both tables. Proposed gates per phase (accepted as written, D17, O388; a PR that misses one shows the per-meal difference and asks the owner):

| Phase / PR                                                                      | Must hold                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| ------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| K0 dedupe (catalog 33 rows)                                                     | Bench pins 33 food rows. Generations failed 0; days in band 270/270; options in band not below 1030/1080, or the PR shows the per-meal difference and why (the breakfast pools lose their duplicates, so numbers can move).                                                                                                                                                                                                                                                                                                                                                                                                         |
| K0 tie-break (issue 524)                                                        | Bench output identical with random ids and with the bench's stable ids (the bench's `stableIds` is removed).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| K0 plan template column                                                         | Bench output byte-identical (no engine input changes).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| Core seams (3.3, 3.4)                                                           | With no `foodIds`, no `plateLimits`, bench output byte-identical.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| K1 house kitchen (one meat per meal, extra protein part, shares, approved caps) | Plates breaking one meat per meal: 0 of 1,080. Generations failed 0; days in band 270/270. Options in band at least 1030/1080. Every meal row passes except the 5 egg-free and milk-free snack rows; any other row that finds no plate in band carries a generation report naming the macro, the limiting foods and caps (the reach check alone cannot do this: it is necessary, not sufficient, 3.5), and the PR body lists each such row. No silent out-of-band. Largest plate ≤ 1077.8 g. Items at ceiling ≤ 35%. Paneer moves to the protein group (K1-2): the PR shows the per-meal difference for the lunch and dinner pools. |
| K1 coach kitchen fixture                                                        | A kitchen fixture (coach foods with their own caps and units, settings over catalog, a coach pattern, kitchen and client rules) runs through the same metrics, plus: 0 portions over the resolved cap; 0 restricted foods; a client rule `exclude_food` holds in 1,080 of 1,080 plates.                                                                                                                                                                                                                                                                                                                                             |
| K1 go-to meals (D10)                                                            | A fixture kitchen with go-to meals for every slot, including one with a restricted food, one with two meats and one that cannot reach its band. Each option filled from a go-to meal has every item within its resolved cap, 0 restricted foods, 0 rule breaks and sits in band. Each go-to meal that fails a restriction, a rule or the band falls back to the pattern and appears in the generation report with its reason (0 silent fallbacks). Options in band on the same profiles are not below the house kitchen's. With no go-to meals the bench output is byte-identical.                                                  |
| K1 large kitchen                                                                | A synthetic kitchen of 400 coach foods: every generation returns inside the search budget, and options in band are not below the house catalog's on the same profiles. If not, a smarter search is its own Opus core PR before large kitchens are allowed (ADR-0026). If the large-kitchen gate fails, pool places are reserved for coach foods (D19, O390).                                                                                                                                                                                                                                                                        |
| K2 proposals (later)                                                            | 0 proposed amounts above the clamp; 0 proposals accepted that fail either restriction check.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |

## 7. PR plan

Every PR: small, one logical unit, a fresh **Opus review**, green CI, and the **owner's word** to merge (rulings: no merges on green; migrations and `packages/core` are CODEOWNERS or O148/O149 paths). "Complex" means built on Opus; "split" means built on Sonnet. The bench runs in every engine or pool PR and its numbers go in the PR body.

| #         | PR                                                                                                                                                                                                                                                                                                                                 | Builder                         | Migration | Depends on                                   |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------- | --------- | -------------------------------------------- |
| K0-0      | This spec (docs only)                                                                                                                                                                                                                                                                                                              | Opus                            | no        |                                              |
| K0-1      | Pool tie-break by name key, then id (issue 524); remove bench `stableIds`                                                                                                                                                                                                                                                          | complex (Opus), `packages/core` | no        | PR 522                                       |
| K0-2      | Catalog hardening: `name_key`, duplicate cleanup and unique indexes (issue 523), seed upsert, `food_serving_units.position` and keys, `unitsForFoods` ordered                                                                                                                                                                      | complex (Opus)                  | yes       | D3                                           |
| K0-3      | `meal_plans.meal_template` with backfill; `planDrift`, `planMeals`, `regenerateMeal`, PDF read it; also the other `MEAL_TEMPLATES` readers in `packages/app` (`plan-editor.tsx:73`, `:81`, `overview-panel.tsx:42`) and the bench (`:201`)                                                                                         | complex (Opus)                  | yes       | D15                                          |
| K1-1      | Core seams (section 3 table): `PatternChoice.foodIds`, `CandidateFood.mealSlots`, `CandidateFood.proteinKind` and `plateLimits`, the non-meat selector, `assertPlanRules`, `assertDietaryFlags`                                                                                                                                    | complex (Opus), `packages/core` | no        | D7, D11                                      |
| K1-2      | `foods.protein_kind` and its backfill, the paneer move to the protein group (issue 525), plus catalog default caps, as data migrations. **Merges with or after K1-6**, never alone: the caps alone put options in band at 940 of 1,080, which D6 rules out                                                                         | complex (Opus)                  | yes       | D6, D7, K1-6                                 |
| K1-3      | `foods` ownership columns, checks, RLS; `coach_kitchens`, `coach_food_settings`                                                                                                                                                                                                                                                    | complex (Opus)                  | yes       | D1, D2, D4, D5, D14, D18                     |
| K1-4      | `coach_meal_patterns`, `kitchen_rules`, `client_rules`                                                                                                                                                                                                                                                                             | complex (Opus)                  | yes       | D9, D11, D12, D13                            |
| K1-5      | `coach_meals`, `coach_meal_items`                                                                                                                                                                                                                                                                                                  | complex (Opus)                  | yes       | D10                                          |
| K1-6      | Pool resolution (`coach ?? catalog`, rules, units), coach pattern into `generatePlan`, the reachability report, the client-rule conflict refusal (D13), bench kitchen fixture and large-kitchen gate                                                                                                                               | complex (Opus)                  | no        | K1-1..K1-5, D16, D19                         |
| K1-6b     | Generation fills options from go-to meals first (3.3a): selection, sizing to the meal target, fallback, report, and the bench go-to gate. Plan logic, so Opus                                                                                                                                                                      | complex (Opus)                  | no        | K1-5, K1-6                                   |
| K1-7      | plan-ops on add, swap, clone and regenerate: kitchen-visibility check, off foods refused (D5), `assertDietaryFlags`, rule checks (proposals refused, never warn-and-allow); rule warnings on manual edits (a warning, D11). Plan logic, so Opus                                                                                    | complex (Opus)                  | no        | K1-6                                         |
| K1-14     | Scope `listFoods` and `foodsById` (and every food reader; pickers and search also hide foods the coach switched off, D5) to catalog plus the principal's own kitchen, with a negative test: a second coach and a coach in another organisation get no coach food by list, id or search. Lands before any coach food can be created | complex (Opus)                  | no        | K1-3                                         |
| K1-8a..e  | Kitchen API, one resource per PR (foods, settings, patterns, go-to meals, kitchen rules), OpenAPI regenerated, negative tenancy tests                                                                                                                                                                                              | split (Sonnet)                  | no        | K1-3..K1-5                                   |
| K1-9      | Client rules API, with restriction-conflict refusal                                                                                                                                                                                                                                                                                | split (Sonnet)                  | no        | K1-4                                         |
| K1-12     | `mealReach` and `reachCheck` in core (`unitCeiling` exported; the bench imports them and drops its copies)                                                                                                                                                                                                                         | complex (Opus), `packages/core` | no        | PR 522, D16                                  |
| K1-13     | `POST /v1/kitchen/reach-check`, OpenAPI, authorization and tenancy negative tests                                                                                                                                                                                                                                                  | split (Sonnet)                  | no        | K1-6, K1-12                                  |
| M1        | **Fable mocks: Kitchen screens inside Settings** (Kitchen v2: the Settings screen with Profile and Kitchen; my foods, food editor with units, caps and slots, go-to meals, rules, day shape with the reach check), light and dark, phone and desktop                                                                               | Fable                           | no        | O371; in progress in the plan-screen session |
| S-1       | Account becomes Settings (gear) in dock, sidebar and route map; the Account design doc updated                                                                                                                                                                                                                                     | split (Sonnet), Opus UI review  | no        | M1 approved                                  |
| M2        | **Fable mocks: client-rules UI** on the Plan screen (its "saved rules" part is drawn as phase 2 in the plan prototype) and the reachability report on generate                                                                                                                                                                     | Fable                           | no        | can start now                                |
| K1-10a..n | Kitchen screens, one screen per PR, from the approved M1 mocks                                                                                                                                                                                                                                                                     | split (Sonnet), Opus UI review  | no        | M1 approved, K1-8                            |
| K1-11     | Client-rules UI and reachability report UI, from M2                                                                                                                                                                                                                                                                                | split (Sonnet), Opus UI review  | no        | M2 approved, K1-9                            |
| K2, K3    | Written as their own spec sections after K1 ships                                                                                                                                                                                                                                                                                  |                                 |           |                                              |

K1-3 must not merge before K1-14 is ready to follow it in the same release. K0-1, K0-2 and K0-3 are independent of each other ; their decisions (D3, D15) are ruled, so they can start once the owner approves the schema.

## 8. Decisions (all ruled 2026-12-17)

The owner answered every decision in the question tool on 2026-12-17; his words are quoted exactly. D20 was ruled earlier (O371). Rulings are recorded in [`docs/revamp/rulings.md`](../revamp/rulings.md) as O372 to O394 (O394 rules the six flagged details), one per decision (D20 keeps O371). Five rulings went against the recommendation and are marked **against the recommendation**: D5, D7, D10, D12, D13. The evidence and options behind each decision are in the coordinator's notes `.agent-notes/brief-question-kitchen-decisions-2026-12-16.md` and `-v2.md`.

### D1. Isolation

- **Ruled (O372, 2026-12-17)**: "Org RLS + app coach filter (Recommended)". Organisation-level RLS plus the application's coach filter, with a test per table that a second coach in the same organisation reads nothing.
- **In the spec**: every Kitchen table stores `org_id` and `coach_id` (4.1 to 4.7); RLS checks `org_id`; readers filter on the coach (3.1); tests in section 5 and the acceptance list. An org-wide admin who is not the coach does not edit the kitchen (D22).

### D2. One foods table

- **Ruled (O373, 2026-12-17)**: "One foods table (Recommended)". It holds `org_id` and `owner_coach_id`.
- **In the spec**: section 4.1.

### D3. Duplicate foods and names

- **Ruled (O374, 2026-12-17)**: "Re-point and delete, with guard (Recommended)".
- **In the spec**: section 4.8. The migration raises if a duplicate group differs on any nutrition, allergen, flag, slot, cap or unit column. It rewrites the payload ids in `ai_feedback_events` and does not merge `food_rankings`. A coach food may share a catalog name and is labelled "yours" in every picker (4.1).

### D4. Serving unit

- **Ruled (O375, 2026-12-17)**: "Real portion step (Recommended)".
- **In the spec**: the unit is resolved first and the cap is stored with its unit (3.1, 4.3). `foods.native_unit_id` is added with a CHECK that `max_units` requires a unit (4.1, `serving_unit_id` on settings). The API refuses units such as "g".

### D5. What "off" means, and new catalog foods (against the recommendation)

- **Ruled (O376, 2026-12-17)**: "Off hides everywhere; new foods off". This is NOT the recommendation.
- **In the spec**: an off food is hidden from generation and from every manual picker (3.1). A new catalog food stays off for existing kitchens until the coach turns it on: `coach_kitchens.kitchen_created_at` (4.3a) is compared with `foods.created_at`, and a settings row's `enabled` wins (4.3). Readers changed: the pool query, `listFoods`, search and the plan-ops add and swap check (K1-7, K1-14).

### D6. Default caps on existing databases

- **Ruled (O377, 2026-12-17)**: "With the house rules (Recommended)".
- **In the spec**: the caps ship in the same release as the house rules (K1-2 merges with or after K1-6, section 7), after the owner's read-only pilot query on the database (4.8).

### D7. How a food says "meat", and paneer (against the recommendation)

- **Ruled (O378, 2026-12-17)**: "A protein_kind column". This is NOT the recommendation. Follow-up: "Meat, poultry and fish (Recommended)".
- **In the spec**: `foods.protein_kind text null CHECK (protein_kind IN ('meat','poultry','fish','egg','dairy','legume'))` (4.1). The one-meat-per-meal rule counts `protein_kind` in ('meat', 'poultry', 'fish'); egg, dairy and legume do not count (3.4). The `tags` vocabulary design is gone. Paneer moves to the protein group (issue 525), as a data step in K1-2 (4.8).

### D8. The extra protein part for large meals

- **Ruled (O379, 2026-12-17)**: "Calorie threshold, coach-editable (Recommended)".
- **In the spec**: rule `large_meal_extra_protein { minKcal }`, coach-editable (3.4). The house default is set by the bench so the K1 gate holds (section 6).

### D9. Meal patterns and shares

- **Ruled (O380, 2026-12-17)**: "Shares + always/sometimes/never, full copy (Recommended)".
- **In the spec**: section 4.4. A meal keeps at least one always-part that can carry protein; shares stay within 0.05 to 0.50; snack shapes stay fixed. A pattern is a full copy with `entries_version`; house fixes are announced, not pushed.

### D10. Go-to meals (against the recommendation)

- **Ruled (O381, 2026-12-17)**: "Generation uses them first". This is NOT the recommendation.
- **In the spec**: from K1, generation fills a meal's options from the coach's go-to meals for that slot first, then from the pattern. Selection, sizing, fallback and safety are in 3.3a. It is an Opus plan-logic PR (K1-6b, section 7) with its own bench gate (section 6).

### D11. Rule kinds, and whether rules bind manual edits

- **Ruled (O382, 2026-12-17)**: "Recommended set (Recommended)".
- **In the spec**: K1 kinds are the first five plus `exclude_food_at_slot` and `skip_kitchen_rule`; `require_food_at_slot` comes later (3.4). A client rule may override a kitchen rule in either direction. A manual edit that breaks a rule gets a warning but is allowed; restrictions always block and proposals never get warn-and-allow. One meat per meal is on by default and switchable per kitchen.

### D12. Client rules when a client changes coach (against the recommendation)

- **Ruled (O383, 2026-12-17)**: "New coach starts empty". This is NOT the recommendation.
- **In the spec**: client rules belong to the coach-client pair, so `client_rules` carries `coach_id` in its key, indexes and policy (4.7). A new coach starts with none. What happens to the old coach's rows is in 4.7 (kept but inactive).

### D13. A rule that a later diet change makes conflict (against the recommendation)

- **Ruled (O384, 2026-12-17)**: "Refuse to generate". This is NOT the recommendation.
- **In the spec**: generation is refused with a clear error naming the rule until the coach changes or removes it (4.7, K1-6). This is different from D16's unreachable meal, which reports and still generates (3.5).

### D14. Energy check on coach-typed foods

- **Ruled (O385, 2026-12-17)**: "Yes, 15% margin (Recommended)".
- **In the spec**: coach-typed foods get the kcal-versus-macros check in K1 at 15% (`foods_coach_energy_ck`, 4.1); K2's AI drafts reuse it.

### D15. Where the solved template is stored

- **Ruled (O386, 2026-12-17)**: "On the plan row (Recommended)".
- **In the spec**: section 4.5. `meal_plans.meal_template` is backfilled with today's defaults.

### D16. Unreachable meals and the reach check's pass mark

- **Ruled (O387, 2026-12-17)**: "Low edge, bench profiles, report + generate (Recommended)".
- **In the spec**: the pass mark is the engine's band low edge for every macro; the reference targets are the bench profiles, shown as "for a typical client" (3.9). Generation still runs and reports an unreachable meal (3.5). A client-rule conflict (D13) still refuses.

### D17. The bench gates

- **Ruled (O388, 2026-12-17)**: "Accept as written (Recommended)".
- **In the spec**: section 6. A PR that misses a gate shows the per-meal difference and asks the owner.

### D18. Kitchen before or after ADR-0029's RLS work

- **Ruled (O389, 2026-12-17)**: "Before; policies written now (Recommended)".
- **In the spec**: Kitchen migrations write their RLS policies now; they stay inert until ADR-0029 T6b, and ship with application filters and negative tests (3.7 flaw 5, section 5).

### D19. How coach foods rank against catalog foods

- **Ruled (O390, 2026-12-17)**: "1.5 boost; bench decides more (Recommended)".
- **In the spec**: coach foods get `PREFERRED_RANK_BOOST` (3.1). If the large-kitchen bench gate fails, pool places are reserved for them (section 6).

### D20. Where the Kitchen lives in the app

- **Ruled (O371, 2026-12-16)**: inside Settings, which replaces Account. See 3.10.

### D21. A per-coach "use it at" per food

- **Ruled (O391, 2026-12-17)**: "Per-coach meal slots, widen + narrow (Recommended)".
- **In the spec**: the core seam `CandidateFood.mealSlots?`, filtered on `meal.slot` in `poolsFor` (3.3). `allowed_slots` stays catalog tagging; the settings column is `meal_slots` (4.3). A coach can widen and narrow within what the patterns can reach.

### D22. Whose kitchen applies

- **Ruled (O392, 2026-12-17)**: "Client's current coach (Recommended)".
- **In the spec**: one rule applies to every reader and every plan-ops check (3.1). An admin without a coach role cannot edit the kitchen.

### D23. House rules

- **Ruled (O393, 2026-12-17)**: "Rows per coach (Recommended)".
- **In the spec**: `kitchen_rules` rows are created for each coach's kitchen and backfilled for existing coaches (4.7, 4.3a).

### Flags ruled 2026-12-17 (O394)

Six details the rulings left open were flagged for the owner with the simplest reading. His answer: "Accept defaults + D7 check (Recommended)". All six are now ruled; none is open.

1. **D5**: "kitchen created at" lives in the `coach_kitchens` table (4.3a).
2. **D12**: the old coach's rows are kept but inactive; nothing is written on handover (4.7).
3. **D10**: go-to meals in name-then-id order; option i takes go-to meal i; the rest come from the pattern; a part's slots are the food's `allowed_slots`; the mapping is stored in `plan_generations.validation` (3.3a).
4. **D14**: `kcal` must sit within 15% of the 4/4/9 macro sum (4.1).
5. **D13**: refusal covers client rules only, not kitchen rules (4.7).
6. **D7 check, added**: a coach-owned protein-group food must have a non-null `protein_kind`: database CHECK `foods_coach_protein_kind_ck`, matching zod validation and the 422 `PROTEIN_KIND_REQUIRED` refusal (4.1); catalog foods get their kind in K1-2 (4.8).

## Acceptance (when built)

- Given a coach with a kitchen, When `generatePlan` runs for their client, Then the pool holds only catalog foods the coach has not switched off plus the coach's own non-archived foods, each restriction filter applies first exactly as today, and each food's cap and unit come from client rule, then coach setting, then catalog, then the solver fallback.
- Given any Kitchen table, When a second coach in the same organisation, or a coach in another organisation, lists or reads it, Then no row of the first coach is returned.
- Given a coach pattern, When a plan is generated, Then the plan stores the exact template solved, and publish measures drift against it.
- Given the house kitchen, When the bench runs, Then no plate holds more than one food whose `protein_kind` is meat, poultry or fish, and the section 6 K1 gate holds.
- Given a client rule that conflicts with the client's current restrictions, When it is saved, Then it is refused with the reason.
- Given a plan-ops add or swap with a food not in the acting coach's kitchen, When applied, Then it is refused and the plan is unchanged.
- Given a coach's kitchen, When `POST /v1/kitchen/reach-check` runs, Then it returns one row per goal type, meal count and main meal with each macro's target, reachable upper bound and low edge, and whether every bound reaches (an upper bound, necessary not sufficient), and no row in any table changes.
- Given a second coach or a coach in another organisation, When `GET /v1/foods` (list, id, search) runs, Then no coach food of the first coach is returned (K1-14).
- Given a plan-ops add, swap, clone or regenerate naming a food outside the applicable kitchen, a rule or reach-check body naming one, or a proposal that breaks a rule or a dietary flag, When applied, Then it is refused and nothing changes.
- Given a duplicate food group whose rows differ, When the K0 dedupe migration runs, Then it raises and deletes nothing; given identical duplicates and a feedback event naming one, Then the payload ids are rewritten and the nightly ranking refresh succeeds.
- Given a coach sets a unit with no cap, When the pool resolves the food, Then its cap is the solver fallback or a converted cap in that unit, never the native-unit cap read as the chosen unit.
- Given a catalog food added after a coach's kitchen was created, When the coach has not turned it on, Then it is absent from generation, `listFoods`, search and every manual picker, and a plan-ops add or swap to it is refused; existing plan items that use it still display (D5).
- Given a coach with go-to meals for a slot, When a plan is generated, Then the slot's options come from those meals in name order, each sized by the solver; a go-to meal that fails restrictions, rules or the band falls back to the pattern and the report names it (D10, 3.3a).
- Given a client who changes coach, When the new coach opens the client's rules, Then none are shown, and generation uses none of the old coach's rows (D12).
- Given a saved client rule that a later diet change makes conflict, When generation runs, Then it is refused with an error naming the rule, and no plan is written; Given an unreachable meal, Then generation still runs and the report names it (D13, D16).

## Proven by

Nothing yet. Each PR in section 7 adds its tests here.
