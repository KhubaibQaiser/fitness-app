# S08 New client intake: "the working, shown"

The owner picked this direction on 2026-12-20 from six moving prototypes (ruling O426: "F: the working, shown"). `prototype.html` holds only that direction, refined. Its fourteen open questions are answered (rulings O432 to O441) and the file matches every answer. He approved it as the S08 mock on 2026-12-20 (O442). Its specification is [`design.md`](design.md), which also records the states added after the approval (O443 to O451). When he approves it, the file is copied to `../../screens/` and this folder gets its `design.md` (design README, section 8). The five directions he did not pick (A to E) are in pull request 556's history and their pictures are on the `screenshots` branch under `s08/`.

## How to view

Open `prototype.html` in a browser (no server needed; the fonts load from Google Fonts). Look at it at 390 x 844 and at 1440 x 1000. Add `?theme=dark` for dark.

- The "proto" tab on the right edge holds every state: fill a step, continue with problems, each goal, the four safety states, Continue with no date of birth, Maintain with no target, draft saving and save failed, a draft resumed, the Continue row on Clients, the close question, create failed (two ways), created, loading and "could not load", a long name, the working open or folded on the phone, slow motion (5x), reduced motion and the time of day.
- The "glass" tab opens at his values: opacity x0.50, blur x0.25, saturation x1.00.
- Neither tab is part of the design.

## The design in one page

- **Five steps, turned one at a time:** Client, Body and activity, Goal and safety, Diet, Review and sign. The form panel changes its content the way the auth and check-in forms do (shared 9.10). On desktop a quiet five-name control sits under the title; a finished step shows a check and is a way back. On the phone the line under the title reads "Step 3 of 5 · Goal and safety".
- **The working, beside the form.** The calculation, line by line: at rest; activity; what the body burns ("To hold 78 kg"); the goal's change; the daily target, with its safe minimum; protein; the goal date. A line fills in when its answer arrives and its number rolls when it changes; an empty line says which answer it needs; a total has a stronger rule above it. Each line is a button that goes back to the step that sets it. Safety lines sit under the working in words with an icon.
- **Where the working sits.** Desktop: a pane on the right of the form, in view while the form scrolls. Phone: pinned above the form with the daily target showing, the lines behind "Show the working". It is Tools' results pane and its fold (shared 9.34).
- **Required answers.** Name, sex, date of birth and WhatsApp number in step 1 (the date of birth is required: ruling O432, which answers this mock's first question); height, weight and activity in step 2; goal and target weight in step 3; the signature in step 5. Each carries the red asterisk and its own error line. Sex, activity and goal have nothing chosen at first. The one default offered is "Hold at 78 kg" for Maintain's target: a button that copies the weight already entered, never applied by itself.
- **Safety, as values cross a line.** Below the safe minimum, beyond the recommended pace, physician clearance or conditions, pregnancy: a banner in Goal and safety, a line under the working, and again on the review.
- **Review and sign.** Four summary blocks, each with Edit (Edit returns to the review), the path ahead as a small chart, the safety banners, then the signature pad with Clear. "Create client" is never disabled; pressed early, it says what is missing.
- **Drafts.** Saved to the server when the step changes and when a field is left; the header shows Saving, Saved, or "Not saved" with Retry. Close asks "Keep this draft?" (Keep draft, Discard draft). An unfinished intake waits as a "Continue" row in the sheet that "New client" opens on Clients. A resumed draft says so, and is signed again.

Nothing in the file is new CSS for a shared part: the tokens, sky, glass, wells, field well, segmented control, adherence stops (used for activity), accordion, action bar, results pane and fold, sheet, dock and sidebar are the approved check-in prototype's, copied unchanged; the slider is Tools'; the confirm dialog follows shared 9.54.

## Data check

Every value maps to a field that exists on `main`. Nothing needs a new table or column.

| Shown                                                      | Field                                                                                                                                                  |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Full name, sex, date of birth, WhatsApp number, email      | `IntakeDraftData.client.name`, `.sex`, `.dob`, `.phone`, `.email`                                                                                      |
| Height and its unit                                        | `client.heightCm`, `client.intake.heightDisplayUnit` (`cm` or `ft_in`)                                                                                 |
| Weight                                                     | `vitals.weightKg` (the goal's `startWeightKg` on create)                                                                                               |
| Measurements                                               | `vitals.waistCm`, `chestCm`, `hipCm`, `armLeftCm`, `armRightCm`, `thighLeftCm`, `thighRightCm`                                                         |
| Activity                                                   | `client.activityLevel` (1.2 to 1.9; the five words are `ACTIVITY_LEVELS`)                                                                              |
| Goal, pace, target weight, the calorie slider              | `goal.preset`, `goal.rate`, `goal.targetWeightKg`, `goal.targetKcal`                                                                                   |
| Medical conditions, physician clearance, pregnant          | `client.medicalFlags.conditions`, `.physicianClearanceRequired`, `.pregnant`                                                                           |
| Allergies, lifestyle, preferred foods                      | `dietary[]` (`allergen:*`, `religious:*`, `preferred:<food id>` with the food's name in `note`), as the shipped diet step sends them                   |
| Signature                                                  | `client.intake.signaturePngBase64` and `signedAt` on create. A draft never holds it (`intakeDraftData` refuses it), so a resumed draft is signed again |
| The step a draft is at                                     | `IntakeDraftInput.step` (1 to 5)                                                                                                                       |
| The Continue row                                           | `GET /v1/intake-drafts`: `clientName` (null reads "No name yet"), `step`, `updatedAt`                                                                  |
| The working: "At rest"                                     | `GoalPreview.bmrKcal`; its small line is the sex, `ageYears`, height and weight it was worked from                                                     |
| The working: "Activity"                                    | `GoalPreview.tdeeKcal` minus `bmrKcal`; the small line is the level's word and factor (`ACTIVITY_LEVELS`)                                              |
| The working: "To hold 78 kg"                               | `GoalPreview.tdeeKcal`                                                                                                                                 |
| The working: the goal's line                               | `GoalPreview.dailyEnergyDeltaKcal` (the target minus TDEE), the pace label and `expectedWeeklyDeltaKg`                                                 |
| The working: "Daily target" and its safe minimum           | `GoalPreview.targetKcal`; `sexFloorKcal` from `buildPaceControlView`                                                                                   |
| The working: "Protein"                                     | `computeTargets(...).targets.proteinG` in `packages/core`. `GoalPreview` does not return it today; adding it is app code, no API change                |
| The working: "Goal date"                                   | `GoalPreview.estimatedTargetDate`, `etaWeeks`; the kilograms to move are the target weight minus the weight                                            |
| Slider range, stops, floor, pace label, helper words       | `buildPaceControlView` (`min`, `max`, `ticks`, `sexFloorKcal`, `label`, `hint`, `helper`, `warning`)                                                   |
| Below the floor, beyond the recommended pace, pace limited | `GoalPreview.belowSexFloor`, `beyondRecommended`, `paceAdjustment`                                                                                     |
| The age in the working's first line and on the review      | `GoalPreview.ageYears`, from the date of birth. No age is assumed: without a date of birth the working is not shown (O432)                             |

**Where the numbers come from.** The file holds a table printed by the shipped code (`buildGoalPreview`, `buildPaceControlView`, `computeTargets`), run on 2026-12-20 for a 165 cm, 78 kg body: both sexes, a date of birth of 12 Mar 1994, five activity levels, four goals, three paces, and the calorie slider in 50 kcal steps. The page looks values up; it computes only differences of two printed numbers and the goal date, with the shipped arithmetic (`estimateGoalWeeks`). So typing another height, weight or date of birth does not change the calories in the prototype; the build recomputes them.

**No data, so not drawn or marked:**

- The spec's "WhatsApp" checkbox beside the phone: there is no such field. The field is named "WhatsApp number", as shipped.
- The activity levels' one-line descriptions are new words; the code has only the five names.
- The ten foods in the food search sheet are stand-ins for the shipped food search (`PlanFoodPicker`, `GET /v1/foods`).
- The words of the pregnancy banner, the medical banner's title, the two create errors and the working's line names are new (open questions in the pull request).
- Weight is in kg only here; the build uses the coach's units (`GET /v1/me`).

## Shell check

No shell measurement changes: the sidebar (216, at 16), the brand, the content's left edge (248), the page title (48/52 on desktop, 24/28 on the phone), the action bar's sizes and place and the hidden phone dock are the check-in prototype's. Choices this screen makes inside the shell, for the owner: the header's right end holds the draft's save state and a round Close button; the line under the title holds the step on the phone and stays empty on desktop; desktop content stops at 1040 (the form and a 360 pane, as the check-in), with open sky past it (O283).

## Skills

Loaded in order: `khubaib:fe-quality-bar`, `impeccable:impeccable`, `ui-ux-pro-max:ui-ux-pro-max`. The Glass Deck docs and rulings won every clash: required fields carry the red asterisk (shared 9.11), not fe-quality-bar's "required" word; no new visual world or design system was generated (impeccable's and ui-ux-pro-max's first steps), because the language is fixed.
