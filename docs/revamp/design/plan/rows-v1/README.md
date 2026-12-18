# Plan (S06): meal and option rows, v1 directions

**State:** A approved 2026-12-18 (O401, his words: "A: every option"). Built in PR 440; B and C stay here for the record.

**Why:** on PR 440 the owner ruled "The meals and food items are too congested and unreadable. This needs a redesign". Real plans after PR 435 hold 4 to 6 foods per option with raw gram amounts, so the v3 option row (all foods joined by " · " in one wrapping line) turns into a dense block, with the energy and "in range" squeezed beside it.

## The files

Each file is the approved [`../prototype.html`](../prototype.html) with only the meal rows, the option sheet's food names and the demo data replaced (each file's `ROWS-V1` blocks). Open one in a browser; the dashed "proto" pill switches theme, state and units. Or use the address:

- `#s=live` (default), `#s=draft`, `#s=both` (draft from a check-in, with change marks), `#s=review` (allergy), `#s=off` (an option out of range)
- `&theme=dark`, `&sheet=opt` (opens Lunch, option A), `&u=h` (household units, as after part 4)

| File                                   | Direction                                                                                                                                                                                                                                                              |
| -------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`direction-a.html`](direction-a.html) | **A. Every option, one food per line.** Each option is a small card: letter, energy and mark on one line, then its foods one per line with the amount in its own right-aligned column. On desktop the meals stack in one column and a meal's options sit side by side. |
| [`direction-b.html`](direction-b.html) | **B. One option at a time.** The meal's options become the shared segmented control ("A 640", "B 611"); the chosen option lists its foods one per line, amounts aligned. The 2x2 desktop grid stays.                                                                   |
| [`direction-c.html`](direction-c.html) | **C. Summary rows.** The v3 row stays, but shows the first three foods by name only ("Omelette, Greek yogurt, Bran bread +3 more") and a count; every amount lives in the option sheet. The 2x2 grid stays.                                                            |

The data is a full 4-meal plan, 2 options per meal, 4 to 6 foods each, in grams with the real long names from the PR 440 pictures (Breakfast A is the brief's example). "Household units (part 4)" shows the same plan as "1 cup", "3½ slices", "2" for counted foods; foods without a household unit (chicken, tilapia) stay in grams, as part 4 will leave some.

## Trade-offs

|                                           | A. Every option                                       | B. One at a time                                                | C. Summary rows                |
| ----------------------------------------- | ----------------------------------------------------- | --------------------------------------------------------------- | ------------------------------ |
| Reads every food and amount without a tap | yes                                                   | the chosen option                                               | no, the sheet                  |
| Compare options at a glance               | best: side by side on desktop                         | energy and problems in the switch; foods one at a time          | names only                     |
| Page length, phone (live plan)            | longest: about 1,730 px of meals                      | about 1,090 px                                                  | about 780 px (v3 drew 651)     |
| Desktop, 1440x1000                        | one column; Breakfast and Lunch fit, the rest scrolls | all four meals fit, no scroll                                   | all four meals fit             |
| Change marks (check-in draft)             | per food, in place                                    | per food, in the chosen option; the other option's changes hide | a count only ("1 changed")     |
| An allergen or out-of-range option        | its own mark                                          | a mark on its switch segment, even when hidden                  | its own mark                   |
| Works with grams and household units      | yes                                                   | yes                                                             | yes, amounts only in the sheet |
| New parts                                 | none                                                  | the segmented control in a well (shared 9.1, as built)          | none                           |

## Recommendation: B

B fixes the complaint at its cause: one food per line with the amount aligned reads in one pass, at 390 and 1440, in grams or household units. It keeps the approved 2x2 grid and the whole day on one desktop screen, and its meals take about 1,090 px on the phone against A's 1,730. The cost is that only one option shows at a time; the switch carries each option's energy and an alert icon for an allergen or out-of-range option, so nothing wrong hides. A is the choice if seeing every option at once matters more than length. C is the smallest change but still makes the coach open a sheet to read any amount.

## What else moves

- The option sheet: a food's name may wrap to two lines instead of being cut with an ellipsis (long names such as "Chicken breast (skinless, cooked)"). Nothing else in the sheet changes.
- A: on desktop the meals are one column (the 2x2 grid goes) and the option row becomes a card. B: the switch row adds a round "+" for "Add an option" on a draft (in place of the "Add an option" row). C: no layout change.
- The head and side column are drawn as part 2 built them under rulings O346 (no "Start a new draft" on a live plan, no "Tune with AI", no ADR-0024 wells), not as v3 drew them. The strip, energy bar, glass, sky and motion are unchanged. B's option switch moves the thumb as the shared control does and slides the new list in 12 px over 240 ms with the `out` curve (none under reduced motion).

## Data check

| Shown                                    | Source on main                                                                    |
| ---------------------------------------- | --------------------------------------------------------------------------------- |
| Food name, amount in grams, food energy  | `PlanWithItems` items: `foodName`, `portionGrams`, macros                         |
| Options of a meal                        | items grouped by option (part 2's mapping, rulings O346), `mealIndex`, `mealSlot` |
| "about N kcal", option total, "in range" | engine meal targets and option totals (design.md 5.4, 5.5)                        |
| Change marks                             | `GET /v1/meal-plans/{id}/diff` (`fromGrams`, `toGrams`, `kind`)                   |
| Household amount ("1 cup", "3½ slices")  | no data yet: part 4                                                               |

Every number in the files is demo data summed in the page's script, never the engine's.

## Shell check

No shell measurement changes: strip, dock, sidebar, pane insets and gutters are the v3 file's.

## Notes

- Skills: `khubaib:design-doc`, `impeccable:impeccable` and `khubaib:fe-quality-bar` were not loaded for this pass. Touch targets were checked by hand (rows are full-width buttons; the switch segments and "+" are 44 px; tokens and contrast are the approved file's).
- The dashed "proto" and "glass" pills are not the design, as in v3.
