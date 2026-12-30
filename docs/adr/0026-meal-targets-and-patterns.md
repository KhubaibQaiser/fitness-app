# ADR-0026: Each meal has its own target, every meal pattern can reach it (S06 part 8)

- **Status**: Accepted (owner, 2026-12-11)
- **Date**: 2026-12-11
- **Relates to**: ADR-0001 (numbers only from the engine, fail closed), ADR-0015 (per-food ceilings, slot-aware ranking), ADR-0024 (coach kitchen, later phase)

## Context

Since PR 430 a plan's meals have one to three options, and publish checks every option against its meal's share of the day: kcal within the tenant's `kcalTolerancePct`, each macro within `macroTolerancePct` (the owner ruled "Restore it, per option"). The engine solved whole days only, with meal patterns shaped on purpose (dinner protein plus vegetable, no fat at breakfast, no protein in snacks). On the seeded catalog, 0 of 690 options were in the full band on `main`, and a cut, maintain or bulk client without eggs and milk could not get a plan at all (no breakfast protein). The owner ruled "Change the meal patterns", and that the engine should keep working towards the coach kitchen of ADR-0024.

A measured search over the seeded catalog (PR body, `packages/modules/src/nutrition/plan-engine-bench.ts`) found:

- With complete patterns, breakfast, lunch and dinner can reach the equal share of every macro for every profile tried.
- Snacks can't. A 150 to 370 kcal snack moves in half-serving steps of 40 to 120 kcal, so it has few plates, and none of them carry a cut's 33% protein from fruit, nuts, dates or milk. Moving protein from snacks to main meals (a "protein tilt") did not help; the limit is the steps, not the split.
- A fixed snack make-up of 14% protein, 29% fat and 57% carbs is the one most snack sizes and exclusion sets can hit (16 of 18 cases had at least one plate in band).

## Decision

1. **A meal's target** (`mealTargets` in `packages/core`): kcal is the meal's share of the day. A meal with a `macroShape` (the default snacks, `SNACK_MACRO_SHAPE`) takes its protein, fat and carbs from that shape; the meals without one share what is left of each macro by their kcal share. Targets sum to the day's targets for kcal and every macro, so options in band mean a day in band. When the shaped meals would take more of a macro than the day has, or every meal is shaped, every meal gets the equal share instead.
2. **Publish measures the same thing**: `planDrift` checks each option against `mealTargets` with the engine's own `withinBand`. Macros stay checked per option; only a snack's macro target changes, from the equal share to the snack shape. The "about N kcal" figure is unchanged.
3. **Meal patterns** are lists of parts. Each part tries its choices in order (group and slot pools, the first with any food wins) and may be optional. Breakfast: a protein (eggs, then yogurt, then a lunch protein such as daal), an optional yogurt, a staple and an optional second, optional fruit and fat from the snack pool, a drink. Lunch and dinner: protein, staple, an optional second staple, vegetable, optional fat. Snack: fruit (or dates), with optional yogurt or milk, an egg, dates, a fat, a slice of bread.
4. **The search**: per meal, every food combination (at most 8 foods per part, best ranked first) and every half-unit portion up to each food's ceiling, pruned by the band. Every node visited spends one step of a budget shared by the whole call (`SEARCH_NODE_BUDGET`, 2,000,000 steps for `solveDay`, `solveMeal`, or a whole `solveWeek` with its retries; `SolverConfig.searchNodeBudget` overrides it). Among combinations with a plate in band: fewest foods already used that day, then a seeded draw weighted by rank. With none in band, the closest plate. If the day is then out of band, the meals out of their band, then any meal, are re-searched with the day's band first. A day still out of band is `SOLVER_INFEASIBLE`, as before. Macros are computed exactly as a plan item stores them, so the engine's band is publish's band.
   **Amendment, Accepted 2026-12-30 (O856, O857): a later option is a different meal when one fits as well.** The paragraph above still describes option A.
   - **What.** All options are made first, each as above. Then every later option that repeats a meal of an earlier one (the same foods by name) is planned once more, knowing the earlier options. Among plates in band: least like the earlier options first (another main food, then other foods), then the reuse rule and the draw. With none in band: the closest plate with other foods and no extra miss, else the closest plate.
   - **No extra miss** (O856). Compared with the option's first version of that meal, kcal, protein, fat and carbs are each checked: one in range stays in range, and one out of range is never further off. The owner prefers the target over variety. On 2,376 seeded cases (2,236 plans), equal A and B meals go from 41.9% to 27.1%, and plans with at least one from 72.0% to 50.9%.
   - **Measured alternatives, not chosen.** An extra miss, per nutrient, of a quarter of its range leaves 24.8% equal, half its range 22.0%, a whole range 19.5%.
   - **When it is kept.** A meal with an extra miss, or one that would newly repeat an earlier option, keeps its first version. The result replaces the first one only if it repeats fewer meals, the day is in band and the search finished inside the shared budget. So no plan is lost and option A never changes.
   - **Consequence for mixed days.** Each option's own day is in band. A client who mixes meals of A and B can leave the day's band; that rises from 0.8% to 0.9% of all mixes, because the options now differ more often.
   - **Search steps.** A two-option week of the bench now spends 34,000 (median) to 153,000 steps, not 122,000 at most.
   - **Not covered.** "New meal for this option" and an added option (`solveMeal`) don't know the meal's other options, so they can still repeat one.
5. **Kitchen-ready**: `SolverConfig.template` replaces `MEAL_TEMPLATES`; patterns, choices, optional parts and shapes are data. A coach kitchen can supply its own without engine changes. No tables are built here.

## Consequences

- On the seeded catalog (135 generations, 1,080 options): 95% of options in the full band, every day in band, no failures (from 0%, 135 days and 50 failures on `main`). Every option is in band for clients who eat eggs or dairy. The 5% left are snacks, and some meals, for clients without eggs and milk: no lean protein is tagged for snacks.
- A snack whose macros match the day's own split, but not the snack shape, is now out of range at publish. Coaches see "in range" on far more options.
- Dinner now has rice or roti and can have oil or ghee: the "dinner is protein and vegetables" rule is gone (owner ruling).
- A client without eggs or dairy can get a lunch protein at breakfast (daal, chicken). The coach can swap it.
- Generation takes about 7 ms per plan on average and 26 ms at worst in the bench (it was about 1 ms), spending at most 122,000 search steps. The budget bounds a large kitchen: a synthetic kitchen of 400 small-unit foods returns in under 0.7 s. Past the budget the depth-first search has seen only its first foods, so such a kitchen can fail closed (`SOLVER_INFEASIBLE`) where a plan exists; the kitchen phase needs a smarter search (for example a portion fit per food combination) before it relies on large kitchens.
- Publish reads the default template for the plan's meal count. A kitchen template must be stored with the plan and read by `planDrift`, or publish would check a different template than the engine solved.
- Regenerating one meal (`solveMeal`) still fails closed when no plate is in the meal's band, so a snack that can't reach its band can't be regenerated; generation keeps its closest plate and publish shows the drift.
- Revisit when: the step per unit changes (open point 21), the kitchen adds foods or templates, or the bench shows a profile below 90%.
