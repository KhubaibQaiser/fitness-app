# S08 New client intake: three prototype directions

Not approved. `prototype.html` draws the intake three ways for the owner to choose from (his words, 2026-12-14: "Be creative with full freedom. Adjust and give me 2-3 options. Go all out!"). Once he picks, the other two are removed, the file is copied to `../../screens/` and this folder gets its `design.md` (design README, section 8).

## How to view

Open `prototype.html` in a browser (no server needed; the fonts load from Google Fonts). Look at it at 390 x 844 and at 1440 x 1000.

- Direction: the "proto" tab on the right edge, first button, or the address: `prototype.html?d=a`, `?d=b`, `?d=c`. Add `&theme=dark` for dark.
- The "proto" tab also holds every state: fill a step, continue with problems, the four safety banners, no date of birth, draft saving and save failed, a draft resumed, the Continue row on Clients, the close question, create failed (two ways), created, a long name, slow motion (5x), reduced motion and the time of day.
- The "glass" tab opens at his values: opacity x0.50, blur x0.25, saturation x1.00.
- Neither tab is part of the design.

## The three directions

|     | Idea                                                                                                                                                                                                                                                            | Steps                                                                                                                        | Where the live numbers sit                                                          |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| A   | **The card that fills in.** The client's own glass card stands beside the form and takes each answer as it is given: the name, the body line, the daily target, the path ahead, the safety lines, the signature. On create the card travels to the client page. | Five, turned one at a time; a quiet five-name control under the title on desktop, "Step 3 of 5" under the title on the phone | On the card: right column on desktop, pinned and folded above the form on the phone |
| B   | **A deck of five.** Each step is a card on a stack. Continue throws it to the pile; a tap on the pile pulls it back.                                                                                                                                            | Five cards; the pile is the step control (five round tokens on the phone, a list with each step's answer on desktop)         | Above the pile on desktop; in the line under the title on the phone                 |
| C   | **One page along the journey line.** No steps to turn: five parts on one page, with the weight journey pinned above them, from today's weight to the goal and its date. A pace past the recommendation draws in the warning colour beside the recommended path. | None; a five-name scrubber (beside the column from 1280, inside the pinned pane below that) shows which parts are complete   | In the pinned journey pane                                                          |

The same in all three: the five steps' fields in the same order, the date of birth with the first fields (O207), sex, activity and goal empty at first and required, the Goal part from Tools (shared 9.42), the safety banners as values cross their thresholds, the required signature, drafts saved to the server, the action bar always in view with the phone dock hidden (O295, shared 9.44), the sidebar shell from 1024 (O281), the Glass Deck tokens and motion values. Nothing in the file is new CSS for a shared part: the tokens, sky, glass, wells, field well, segmented control, adherence stops (used for activity), accordion, action bar, results pane, sheet, dock and sidebar are the approved check-in prototype's, copied unchanged; the slider is Tools'; the confirm dialog follows shared 9.54.

## Data check

Every value maps to a field that exists on `main` (9bbc42fb). Nothing needs a new table or column.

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
| The step a draft is at                                     | `IntakeDraftInput.step` (1 to 5). In C it is the furthest part reached                                                                                 |
| The Continue row                                           | `GET /v1/intake-drafts`: `clientName` (null reads "No name yet"), `step`, `updatedAt`                                                                  |
| Daily target, TDEE, weekly change, goal date, time to goal | `buildOnboardingPreview` (`GoalPreview.targetKcal`, `tdeeKcal`, `expectedWeeklyDeltaKg`, `estimatedTargetDate`, `etaWeeks`)                            |
| Slider range, stops, floor, pace label, helper words       | `buildPaceControlView` (`min`, `max`, `ticks`, `sexFloorKcal`, `label`, `hint`, `helper`, `warning`)                                                   |
| Below the floor, beyond the recommended pace, pace limited | `GoalPreview.belowSexFloor`, `beyondRecommended`, `paceAdjustment`                                                                                     |
| Protein                                                    | `computeTargets(...).targets.proteinG` in `packages/core`. `GoalPreview` does not return it today; adding it is app code, no API change                |
| "Targets will assume age 30"                               | `ageYearsFromDob` (30 when there is no date of birth)                                                                                                  |

**Where the numbers come from.** The file holds a table printed by the shipped code (`buildGoalPreview`, `buildPaceControlView`, `computeTargets`), run on 2026-12-20 for a 165 cm, 78 kg body: both sexes, with and without a date of birth, five activity levels, four goals, three paces, and the calorie slider in 50 kcal steps. The page looks values up; it computes only the goal date, with the shipped arithmetic (`estimateGoalWeeks`). So typing another height or weight does not change the calories in the prototype; the build recomputes them.

**No data, so not drawn or marked:**

- The spec's "WhatsApp" checkbox beside the phone: there is no such field. The field is named "WhatsApp number", as shipped.
- The activity levels' one-line descriptions are new words; the code has only the five names.
- The six preferred foods are stand-ins for the shipped food search (`PlanFoodPicker`, `GET /v1/foods`).
- The words of the pregnancy banner, the medical banner's title and the two create errors are new (open questions in the pull request).
- Weight is in kg only here; the build uses the coach's units (`GET /v1/me`).

## Shell check

No shell measurement changes: the sidebar (216, at 16), the brand, the content's left edge (248), the page title (48/52 on desktop, 24/28 on the phone), the action bar's sizes and place and the hidden phone dock are the check-in prototype's. Choices this screen makes inside the shell, for the owner: the header's right end holds the draft's save state and a round Close button; the line under the title holds the step on the phone and stays empty on desktop in A and B; desktop content stops at 1040 (A), 964 (B) and 760 plus the scrubber (C), with open sky past it (O283).

## Skills

Loaded in order: `khubaib:fe-quality-bar`, `impeccable:impeccable`, `ui-ux-pro-max:ui-ux-pro-max`. The Glass Deck docs and rulings won every clash: required fields carry the red asterisk (shared 9.11), not fe-quality-bar's "required" word; no new visual world or design system was generated (impeccable's and ui-ux-pro-max's first steps), because the language is fixed.
