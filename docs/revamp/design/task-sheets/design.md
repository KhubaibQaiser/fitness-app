# Weigh-in and vitals, Goal, Dietary profile (S09): Glass Deck design

The three client forms: a panel on the right over the client page from 1024, a full page on a phone. Approved by the owner 2026-12-23 (O479): "Approve, on the right".

**Authority.** [`prototype.html`](prototype.html) in this folder is the approved file (sha256 `1cd5e3aafd086ef90707026350254c83d9a5750e22638d704c7ebc10905d9f7c`, the same bytes as `b/prototype.html` and [`../../screens/task-sheets.html`](../../screens/task-sheets.html)). Where this doc and the file disagree, the file wins, except the defects in section 14. The files in `a/` and `c/` are not the design.

**Shared parts** are in [`../shared/design.md`](../shared/design.md) and are named here as "shared 9.x". The check-in's parts are "check-in 5.x" ([`../check-in/design.md`](../check-in/design.md)), the intake's "intake 5.x" ([`../intake/design.md`](../intake/design.md)), the client page's "client page 5.x" ([`../client-page/design.md`](../client-page/design.md)). This doc states only what is this screen's own.

**Where a value came from.** Values in px, ms, weight or a curve are **read** from the file's code unless marked. "Measured" is a box read from the running file in headless Chromium with reduced motion, at the viewport named. "Computed" is worked out from read values. "Default" is a proposed default: the build uses it, and it has an open point. "Not specified" means the file is silent, and it has an open point (section 16).

## 1. Purpose

Record a reading, set the goal or edit the dietary profile without leaving the client page. On desktop the page stays visible at the left of the panel, and the save is seen landing on it.

## 2. What exists in code today, and what must keep working

| Form            | Route                      | Code                                     | Today                                                                                                         |
| --------------- | -------------------------- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Vitals          | `/clients/[id]/vitals/new` | `packages/app/src/features/vitals-entry` | An old Tamagui form in `PanelFrame`: no units, no date, a typed body fat field, only "greater than 0" checked |
| Goal            | `/clients/[id]/goal/new`   | `packages/app/src/features/goal-form`    | Presets Lose fat and Standard; assumes age 30 when there is no date of birth                                  |
| Dietary profile | `/clients/[id]/dietary`    | `packages/app/src/features/dietary`      | Restrictions and preferred foods, with the preview route's answer                                             |

Kept as shipped: the routes and their addresses, the server's checks and authorization, the coach's units, the 1,000 kcal warnings, the pregnancy and age gates, the allergy handling and the plan's move to Needs review. This design changes how they look, not what they decide. The estimate never enters a calorie calculation (5.6).

## 3. Layout

### 3.1 Desktop, 1280 and wider (designed at 1440x1000)

The panel is the shared sheet (9.6), near glass, over the client page. Right 24, top 24, bottom 24, radius 32, **width 480, padding 32**. It is a flex column: the head row, the hint, the scrolling body, the button row. Only the body scrolls.

| Part (measured, 1440x1000) | x    | y   | w   | h   |
| -------------------------- | ---- | --- | --- | --- |
| Panel                      | 936  | 24  | 480 | 952 |
| Close button               | 1350 | 56  | 44  | 44  |
| Hint (the client's name)   | 968  | 104 | 416 | 20  |
| Scrolling body             | 936  | 140 | 480 | 744 |
| Date field                 | 968  | 140 | 416 | 56  |
| Date helper                | 968  | 196 | 416 | 20  |
| Body well                  | 968  | 232 | 416 | 260 |
| Body well heading          | 984  | 248 | 384 | 20  |
| Weight field               | 984  | 272 | 384 | 56  |
| Weight helper              | 984  | 336 | 384 | 16  |
| Waist field                | 984  | 360 | 384 | 56  |
| Estimate row               | 984  | 424 | 384 | 52  |
| More well, both closed     | 968  | 500 | 416 | 161 |
| "More measurements" header | 976  | 540 | 400 | 52  |
| "Heart and blood pressure" | 976  | 593 | 400 | 52  |
| Button row                 | 968  | 884 | 416 | 60  |
| Cancel                     | 968  | 892 | 220 | 52  |
| Primary                    | 1196 | 892 | 188 | 52  |

The two buttons are `flex: 1 1 0` with different paddings, so Cancel is 220 and the primary 188. That is the approved look.

Goal, same panel (measured):

| Part                    | x      | y   | w    | h   |
| ----------------------- | ------ | --- | ---- | --- |
| Activity well           | 968    | 140 | 416  | 162 |
| Activity value          | 984    | 180 | 384  | 20  |
| The five stops          | 984    | 202 | 384  | 44  |
| Ends                    | 984    | 246 | 384  | 16  |
| Activity helper         | 984    | 270 | 384  | 16  |
| Goal well               | 968    | 310 | 416  | 418 |
| Goal choice             | 984    | 350 | 384  | 40  |
| Target weight           | 984    | 398 | 384  | 56  |
| Start weight row        | 984    | 462 | 384  | 60  |
| "Change"                | 1300.5 | 470 | 67.5 | 44  |
| "Pace" label            | 984    | 536 | 384  | 16  |
| Pace choice             | 984    | 558 | 384  | 40  |
| Value line              | 984    | 608 | 384  | 20  |
| Slider                  | 984    | 628 | 384  | 44  |
| Ends                    | 984    | 672 | 384  | 16  |
| Helper                  | 984    | 696 | 384  | 16  |
| Floor banner (at 1,000) | 984    | 720 | 384  | 64  |
| Pace banner (at 1,000)  | 984    | 792 | 384  | 84  |

With both banners the Goal well is 582 tall; with no goal chosen, 372. A top banner (5.10) is 968, 140, 416 × 64.

Dietary profile, same panel (measured):

| Part                         | x   | y   | w   | h   |
| ---------------------------- | --- | --- | --- | --- |
| Severe allergies well        | 968 | 140 | 416 | 236 |
| Its chips                    | 984 | 180 | 384 | 154 |
| Its line                     | 984 | 338 | 384 | 22  |
| Religious and lifestyle well | 968 | 384 | 416 | 106 |
| Preferred foods well         | 968 | 498 | 416 | 126 |
| Its helper                   | 984 | 592 | 384 | 16  |
| Impact banner, when it shows | 968 | 632 | 416 | 84  |

What the panel covers at 1440: x 936 to 1416, the right 472 px of the client's 772 px pane. The list and the pane's left part stay visible.

### 3.2 Compact desktop, 1024 to 1279 (measured at 1100x760)

The same structure, **width 372, padding 24** (point 5).

| Part          | x    | y   | w   | h   |
| ------------- | ---- | --- | --- | --- |
| Panel         | 704  | 24  | 372 | 712 |
| Close button  | 1018 | 48  | 44  | 44  |
| Hint          | 728  | 96  | 324 | 20  |
| Body          | 704  | 132 | 372 | 520 |
| Date field    | 728  | 132 | 324 | 56  |
| Body well     | 728  | 224 | 324 | 260 |
| Fields inside | 744  | 264 | 292 | 56  |
| More well     | 728  | 492 | 324 | 161 |
| Button row    | 728  | 652 | 324 | 60  |
| Cancel        | 728  | 660 | 174 | 52  |
| Primary       | 910  | 660 | 142 | 52  |

What wraps here: the goal's value line takes two lines (40 tall, so the Goal well is 438); each safety banner is 104 tall; the preferred foods helper and the allergy state line may take two lines. The estimate row grows to 65 when its small line wraps beside "Add a waist to see it".

### 3.3 Phone, under 1024 (designed at 390x844)

A full page with the check-in's structure (check-in 3.1, 4.2): the round back button and the title in the head, the client's name on the who line, one pane (shared 9.10), the action bar (shared 9.44). No sheet and no scrim. The client page is covered and the dock is hidden and inert while the form is open.

| Part (measured, 390x844) | x     | y           | w     | h   |
| ------------------------ | ----- | ----------- | ----- | --- |
| Back button              | 16    | 16          | 44    | 44  |
| Title                    | 68    | 24          | 306   | 28  |
| Who line                 | 16    | 64          | 358   | 24  |
| Pane                     | 16    | 100         | 358   | 537 |
| Date field               | 28    | 112         | 334   | 56  |
| Date helper              | 28    | 168         | 334   | 20  |
| Body well                | 28    | 204         | 334   | 252 |
| Weight field             | 44    | 240         | 302   | 56  |
| Weight helper            | 44    | 304         | 302   | 16  |
| Waist field              | 44    | 328         | 302   | 56  |
| Estimate row             | 44    | 392         | 302   | 52  |
| More well, both closed   | 28    | 464         | 334   | 153 |
| Section headers          | 36    | 500 and 553 | 318   | 52  |
| Action bar               | 16    | 649         | 358   | 64  |
| Cancel                   | 24    | 657         | 88.3  | 48  |
| Primary                  | 120.3 | 657         | 245.7 | 48  |

Goal on the phone: Activity well 28, 112, 334 × 154; Goal well 28, 274, 334 × 410; goal choice y 310, target y 358, start weight y 422, pace choice y 518, value line y 568, slider y 588, helper y 656; Cancel y 724. Dietary: wells at y 112 (228), 348 (150) and 506 (134); Cancel y 680.

The page scrolls as one; the bar is sticky at the foot with 24 under it (shared 9.44), and sits right after the pane when the form is short. Under 375 px only the estimate row has its own rule: it stays a row (flex row, gap 12, padding `8px 0 0`). Other narrow-width rules are the parts' own (shared 11).

### 3.4 768 to 1023

The phone layout at the shared column width. Nothing of this screen's own.

### 3.5 Safe areas and stacking

Phone insets are the check-in's (check-in 3.1, 4.2). Stacking, low to high: scrim 50, panel 51, food search 56, dialog scrim 60, dialog 61, calendar 62, toast 70.

## 4. Scrolling

- **Panel body**: the only scroller. It runs edge to edge in the panel (margins of minus the padding) with 28 px of bottom padding, and a mask (`linear-gradient(#000 calc(100% - 28px), transparent)`) fades the last 28 px, so nothing is cut hard above the buttons. No scrollbar is drawn; `overscroll-behavior: contain`.
- **Phone**: the page scrolls (check-in 4.1).
- **Scroll into view.** A section that opens scrolls clear 260 ms after the press (`block: nearest`). A banner that arrives scrolls to nearest with `scroll-margin: 24px 0 calc(safe-b + 100px)`. The form alert does so 300 ms after it appears. A failing field scrolls to the centre. Smooth, or instant with reduced motion.
- **Soft keyboard**: the check-in's rule (check-in 4.3); only simulated at 291 px in the file.

## 5. Parts

### 5.1 The frame

- **Head row** (desktop): the title, 650 24/28 display, tracking −0.02em, and the close button, 44 round with the 20 px `x` (`M6.500 6.500l11 11M17.500 6.500l-11 11`), name "Close", hover `hover`. Row gap 12, right margin −10 so the glyph sits near the edge.
- **Hint**: the client's full name, 14/20 `ink-2`, margin `4px 0 16px`. On the dietary profile with a profile on file, "{name} · Version {n}".
- **Who line** (phone): the name, then "· Version {n}" in the same case.
- **Titles**: "Weigh-in and vitals" (O480); "Edit goal", or "Set goal" with no goal on file; "Dietary profile".
- **Button row** (desktop): 8 above, gap 8, both 52 tall, radius 16. Cancel is the quiet button (9.27), the primary 9.2's.
- **Action bar** (phone): shared 9.44, padding 8, radius 26, buttons 48 tall, radius 18; Cancel at its natural width, the primary the rest.
- **Primary's words**: "Save vitals", "Save goal", "Save profile". While saving "Saving…". After a failed save "Try again". Never disabled.
- **Scrim** (desktop): shared `scrim` at opacity .45, so the page stays readable (point 4).
- **Body rhythm**: wells and fields are 8 apart. Wells: padding 16 on desktop and `12px 16px` on the phone, the shared recessed well (shared section 4). Headings: 16 px icon and 500 13/20, 4 below.

### 5.2 Measured on (vitals)

The date field of shared 9.58, first in the form. Label "Measured on", value "5 Dec 2026" (400 16/24), the 20 px calendar icon 16 from the right. Helper 12/16 `ink-2`, padding `4px 16px 0`: "Today"; "Friday, 4 December · yesterday"; "Saturday, 21 November · 14 days ago".

The calendar is 9.58 unchanged, with the title "Measured on", the name "Choose the date measured", latest date today, and earliest five years back (O499). At 1440 and 1100 it is 340 × 366, 8 under the field; above it when it would come within 16 of the window's foot. On the phone it is the sheet, 374 × 422 at 8, 414.

### 5.3 The back-dated note

When the date is older than the latest weight on file, the note well (9.50) appears between the date and Body, with the `clock` icon: "Older than {first name}'s latest reading ({28 Nov}). It joins the history at {21 Nov}, and the current figures stay as they are." 84 tall at 416 wide. It opens and closes on its height (7).

**A second reading for the same earlier day** (O652, "80, entered last (Recommended)"): the one entered last counts for that day. With 90 kg on file for a day and 80 kg entered for it later, the client page and the next plan use 80. The server stores the new reading at noon at the outlet, or at the time of that day's latest reading when that is later.

**The same on the day of a check-in** (O670, "Yes, in 781 (Recommended)"): a check-in finished on its due day stores its weight at the time it was finished, so 80 kg entered at 11:00 replaces the 90 kg of a check-in at 10:00. A late check-in's weight is stored like a second reading above, at noon of its due day at the outlet. The check-in's own result keeps using its due day. Weights already stored don't change.

### 5.4 Weight

A field well with the unit in the label row (9.36), label "Weight", no placeholder, decimal keyboard. One helper line under it, padding `0 16px`, 12/16 `ink-2`, figures in 650:

| Case                                             | Words                                                                            |
| ------------------------------------------------ | -------------------------------------------------------------------------------- |
| Empty, not a number, out of range, or back-dated | "Last: **78.0 kg** on Sat 28 Nov."                                               |
| Valid                                            | "**−0.6 kg** since Sat 28 Nov", or "**No change** since Sat 28 Nov"              |
| More than 5% from the last weight                | the same line in `over`, with the 16 px `alert` icon, then ". Check the number." |
| No weight on file                                | nothing; once a valid weight is typed, "The first weight on file."               |

The warning line is taller (44 with two lines), so the Body well is 284 at 416 wide.

### 5.5 Waist, and the other measurements

- **Waist**: a full-width field well under Weight, 8 apart. Placeholder "Last 86" when one is on file, in the coach's unit. No helper.
- **More, if you measured** (`plus` icon): the accordion (9.40), one section open at a time, none open at first. Headers: min-height 52, margin `0 -8px`, padding `6px 8px`, radius 12, name 500 16/20, small line 12/18 `ink-2`, 20 px chevron.

| Section                  | Small line                           | Fields, in order                                                                                                                                |
| ------------------------ | ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| More measurements        | "Chest, hip, arms, thighs"           | Chest, Hip, Left arm, Right arm, Left thigh, Right thigh (cm or in)                                                                             |
| Heart and blood pressure | "Resting heart rate, blood pressure" | "Resting heart rate" (bpm); the label "Blood pressure" (500 12/16 `ink-2`, margin `14px 0 6px`); "Systolic" and "Diastolic" (mmHg) side by side |

- **How the measurements sit**: gap 8. On the phone two to a row. From 1024 three on the first row (Chest, Hip, Left arm; 122.7 wide at 1440, 92 at 1100), then Right arm and Left thigh (188 and 142), then Right thigh alone at full width. That is what the file draws; the design notes say two to a row (14.1).
- Each has the placeholder "Last {n}" when a reading is on file. Muscle mass and body fat have no field here (O481).
- Opened heights at 1440: heart 325, measurements 361.

### 5.6 The body fat estimate

The last thing in the Body well: a row (the setting row's box), min-height 52, 8 above, a 1 px `rule` line on top, padding `8px 0 0`. It is not a field, takes no focus and is not announced when it changes.

| Case                              | Left, 500 16/20       | Small line, 12/16 `ink-2`    | Value                                      |
| --------------------------------- | --------------------- | ---------------------------- | ------------------------------------------ |
| A valid waist is typed            | "Body fat, estimated" | "From height and this waist" | "about 38%", 650 16/20                     |
| None typed, one on file (point 6) | same                  | "From the waist of 31 Oct"   | "about 38%"                                |
| None typed, none on file          | same                  | "From height and waist"      | "Add a waist to see it", 400 14/20 `ink-2` |

- **The number** is Relative Fat Mass (O481): `64 − 20 × height ÷ waist`, plus 12 for women, height and waist in the same unit, rounded to a whole percent. `packages/core` works it out. The screen only prints it.
- A typed waist counts only inside 30 to 220 cm; outside, the row falls back to the waist on file.
- **Hidden, with no row and no note**, when the client is under 20, is pregnant, or has no height or no sex. The Body well is then 200 tall at 1440 (192 on the phone). With no date of birth the age is unknown; the row is hidden (O499).
- It is never stored, never sent and never used for calories (O481).

### 5.7 Vitals: ranges and errors

Ranges are the route's: weight 20 to 400 kg; waist, chest and hip 30 to 220 cm; arms 10 to 90; thighs 20 to 120; heart rate 25 to 220; systolic 60 to 260; diastolic 30 to 180. In pounds and inches each range is converted and rounded inward.

- Under the field (9.11), checked in the form's order: "Enter a valid weight"; "Enter a weight between 20 and 400 kg" (pounds: 45 and 881); "Enter a weight with one decimal at most" (O699); "Enter a number"; "Enter a whole number" (heart rate, systolic, diastolic); "Enter 30 to 220 cm"; "Enter both blood pressure numbers" on the empty one of the pair. Editing a field withdraws its error; editing either blood pressure field withdraws both.
- **Submit with problems**: each is marked. If the first is inside a section, that section opens; if it is not, and no section is open, the first section holding a problem opens. The first failing field takes focus (120 ms later when a section had to open) and scrolls to the centre. The live region says "{n} problems. " before the sentences when there are two or more.
- **Empty submit**: the alert well at the end of the form, "Enter at least one measurement" and "Fill in only what was measured."; focus goes to Weight.

### 5.8 Goal: Activity

A well with the `pulse` icon, "Activity". The five stops (9.45) with the value above (16/20) and the description under the ends: Sedentary, "Desk work and little exercise."; Light, "Light exercise 1 to 3 days a week."; Moderate, "Exercise 3 to 5 days a week."; Very, "Hard exercise 6 to 7 days a week."; Athlete, "Training twice a day, or a physical job." Ends "Sedentary" and "Athlete". The level on file is chosen.

### 5.9 Goal: the goal, the target and the pace

A well with the `target` icon, "Goal" and the required mark. The Goal part (9.42), in this order:

1. **Goal choice**: Lose fat, Recomp, Maintain, Gain; 40 tall. A new goal has none chosen.
2. **Target weight**, required, unit in the label row, 8 above. Under Maintain with none typed, the chip "Hold at {78.0 kg}" (intake 5.11) fills it; it does not show for a weight under BMI 16.
3. **Start weight**, a setting row 60 tall, 8 above, no top line: "Start weight" over "Latest reading, {28 Nov}" or "From intake"; the weight in 650 16/20; the text button "Change", which swaps the row for a required field. The figures follow the start weight.
4. **"Pace"** label, then Gentle, Standard, Aggressive; 40 tall. Under Maintain none is pressed and the group is at .4.
5. **Value line**, 14/20, 10 above: "Standard · 0.38 kg a week · 1,639 kcal a day"; Maintain, "Maintain · {n} kcal a day"; moved by the slider, "Custom · …". The weekly figure is in the coach's unit (the file keeps kg; 14.3).
6. **The slider** (9.42) with its ticks and its floor mark in `flag`, and the ends "800" and "2,049 · TDEE" (Gain: "TDEE · {n}" at the left).
7. **Helper**: "Suggested for this goal."; "Custom target · suggested is 1,639 kcal."; "Maintain keeps calories at TDEE. Move the slider to set your own."; no goal, "Choose a goal to set its pace." with the pace and slider at .4; no date of birth, "Needs a date of birth."

Errors: "Choose a goal"; "Enter a target weight between 20 and 400 kg"; "Enter a start weight between 20 and 400 kg"; from age 19, a target under BMI 16 for the height, "Enter {43.6 kg} or more. Less is dangerously low for this height." (O594, O599). Focus goes to the first.

### 5.10 Goal: banners

Banner: the recessed well fill with a 1 px inner line of its colour at 62%, radius 16, padding `12px 16px`, gap 8, 14/20 `ink`; the 16 px icon (stroke 2.2) and the title (650) in its colour. Parts and words are intake 5.10's.

| When                                                                    | Colour, icon    | Title                                            | Text                                                                                  |
| ----------------------------------------------------------------------- | --------------- | ------------------------------------------------ | ------------------------------------------------------------------------------------- |
| The preview says below the floor for this client                        | `flag`, `warn`  | "Below the {1,200} kcal minimum for this client" | "This may not be healthy. Review at check-in."                                        |
| The preview says beyond the recommended pace                            | `over`, `alert` | "Beyond the recommended Aggressive pace"         | "This may not be healthy for every client. Review at check-in."                       |
| The server limited the pace                                             | `over`, `alert` | "Pace limited by the calorie floor"              | "The minimum for this client is {n} kcal/day ({−0.4 kg/wk})."                         |
| The target is from BMI 16 up to 18.5 for the height, from age 19 (O594) | `flag`, `warn`  | "Target weight is in the underweight range"      | "Under {50.4 kg} counts as underweight at this height. Use clinical judgment." (O599) |

They sit inside the Goal well, 8 under the helper and 8 apart. Each shows on its own condition, so at 1,000 kcal the first two show together. Above the Activity well, on `over`: medical flags, the `heart` icon, "Physician clearance required" and intake's sentence; no date of birth, the `alert` icon, "No date of birth on file", "A calorie target needs {first name}'s age." and the link "Add a date of birth" (O498), which opens the calendar of 9.58 there (O503); a chosen day is asked about first (5.17).

A save with no date of birth answers with the alert well "A goal needs a date of birth", "Add {first name}'s date of birth, then set the goal." A save the server refuses (`NUTRITION_REFUSAL`): "Calories cannot support the minimum macros", "The safe calorie target cannot fit minimum protein and fat. Choose a gentler pace.", and the button keeps "Save goal".

**Low target weight (O594, O599, O636).** The rule, the rounding and the server's refusal are intake 5.10's. Under BMI 16 only the refusal under the field shows, not the banner. A goal already saved stays as it is; the rule applies when it is saved again, so a low target on file is refused then too, whatever else changed. With nothing changed, Save closes the form unless its calories need an update (section 6); then the goal is saved again, so a low target is refused. If the server refuses the target (`TARGET_WEIGHT_TOO_LOW`): "The goal wasn't saved.", "The target weight is dangerously low for this height.", and the button keeps "Save goal".

### 5.11 Dietary profile: the three wells

| Well (icon)                      | Chips                                                                                             | Line under them, 4 above                                                                                                                                                                     |
| -------------------------------- | ------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Severe allergies (`alert`)       | the nine fixed codes: peanut, tree nut, milk, egg, fish, shellfish, soy, wheat and gluten, sesame | none chosen: "A severe allergy keeps those foods out of every plan."; else, in `flag`, 650 14/20 with the 16 px `warn`: "2 severe allergies · kept out of every plan" ("1 severe allergy …") |
| Religious and lifestyle (`food`) | halal, vegetarian, vegan, no beef                                                                 | none                                                                                                                                                                                         |
| Preferred foods (`heart`)        | the foods chosen, then "Add a food" (`plus`)                                                      | "The planner picks these more often. An allergy always wins."                                                                                                                                |

Chips are intake's, 44 tall with a 50 px row step. Their labels are the shipped catalog's.

### 5.12 Adding a preferred food

The shared sheet over the panel, at the panel's own width (480, or 372), or the bottom sheet on the phone (374 × 568 at 8, 268). Title "Add a preferred food", hint "The planner picks these more often.", the field "Search foods", the results (rows 52 tall, the name, then "Add", or a check and "Added"), and "Done", 52 tall. No match: "No food matches "{text}"." Measured at 1440: search y 124, results y 188 (312 tall), Done y 892. Its padding is 32 at both widths.

### 5.13 The impact on a published plan

After the wells, only when saving would move the published plan to Needs review (the preview route's answer): a banner on `flag` with `warn`, "Saving puts plan v{n} into Needs review", then one sentence for each allergen, "Lassi has milk.", "Raita and Lassi have milk." (The file says "Day {d}, meal {m}: …", but a plan's `day` is now its option number, so the build leaves it out.) A food that breaks a food rule adds a sentence for its rule (O518): "Chicken breast isn't marked as vegan.", "Egg and Milk aren't marked as vegan.", "Beef mince has beef." (O529). Over four foods in one sentence: three names and "{2} more". In the banner, a food named for an allergen is not named again for a rule. A banner that grew scrolls clear of the button bar once the panel has grown around it. With no published plan there is no banner and no question.

**Saving with an impact asks first** (9.54; O499): "Hold plan v{n} for review?", "{n} foods in the published plan have {allergen}. Saving moves the plan to Needs review until they change." (one food: "1 food … has … until it changes."), "Keep editing" and "Save and hold". For a food rule, the banner's sentences stand in the place of the allergen count, or after it. "Save and hold" reads the newest list and checks the plan again; a different answer asks again. The save carries the version of the list it was made from (O523). When someone else saved first, the form reads the list again, applies the coach's changes and saves once more; refused again, it says "The dietary profile wasn't saved. Someone else is changing it too. Everything you entered is still here." with "Try again" (O540), and the form shows the newest list with the coach's changes on top. After a save with no clear answer, only the entries this coach touched go onto the newest list: what someone else removed stays removed, and what they added stays. The message after a save names the plan the server held. If an entry this coach took off is on a newer list after a save with no clear answer, the form sends nothing and shows the newest list with that entry on: "The details changed since you opened this form." and "The form shows the newest ones. Check them, then save again." (O577). The form asks the same way when an entry this coach added was tried, and somebody may have taken it off since (issue 725). An entry this coach added that isn't on the newest list stays ticked, and the second line then names it: "Milk isn't saved yet. Check the list, then save again.", "Milk and Egg aren't saved yet. …", or "Milk, Egg and Fish aren't saved yet. …". "Save profile" then sends it. The owner's answer: "Keep it and name it (Recommended)" (O654). Measured 360 × 216 at 540, 392.

### 5.14 Leaving with changes

Cancel, the close, the form's own Back button (phone), Escape and a tap on the scrim ask when something changed: the confirm dialog (9.54), "Discard changes?", then "{3 measurements} for {first name} will not be saved." (only the date changed: "The date for …"; goal: "The changes to {first name}'s goal will not be saved."; dietary the same with "dietary profile"), "Keep editing" and "Discard" (O499). Width 360, radius 28, padding 24, title 650 22/28, text 15/22, buttons 48 tall, radius 14. Measured 540, 414, 360 × 172 at 1440; 16, 336, 358 × 172 at 390. With nothing changed the form leaves at once. **While a save runs, all of these do nothing** (O532): Cancel and the close, or Back on the phone, stand at 40% and are marked disabled, and work again after the answer. A reload with changes is guarded by the browser's own prompt. **The browser's own Back (button, key or swipe) does not ask, and what was typed is lost** (O510, "Accept the loss"): the Next.js docs show no way to block it, and MDN says cancelling a Back is not yet implemented.

### 5.15 The alert well and the toast

The alert well (9.50) is the last thing in the form, 8 above: radius 16, padding `12px 16px`, 14/20, `flag`, the 20 px `warn`. The toast is intake 5.16's: near glass, 48 tall, radius 24, 500 15/20, the 18 px `check`, 4 s. Phone: centred, 96 above the safe bottom (measured 91, 700, 208 × 48). Desktop: 32 from the foot, centred on the content column (measured 664, 920 at 1440). With an impact it has two lines (650 15/20 over 400 13/18 `ink-2`) and the `warn` icon.

**A failed save after the coach has left** is a toast (O610, shared 9.59): red when it surely failed ("The goal wasn't saved."), amber when nobody knows yet ("The goal may not be saved."). The date of birth's has two parts: "The date of birth wasn't saved." over the reason, red, or "The date of birth may not be saved." over "The save wasn't confirmed.", amber.

### 5.16 The check-in's own Body measurements

The check-in loses its "Body fat" field and gains the estimate row (O481). The section reads "Body measurements", small line "Muscle mass, waist, hip, chest", fields Muscle mass, Waist, Hip, Chest, then 5.6's row. Check-in 5.9 and 5.19 carry the change.

### 5.17 The date of birth: confirm, and correct

O519. The file does not draw it; it is built from the calendar (9.58) and the confirm dialog (9.54), with the main button in `lens` instead of `flag`.

- **A chosen day saves nothing.** The calendar closes and the dialog asks: "Born 12 March 1990, age 36", "Age sets the calorie target.", "Cancel" and "Save". With a date on file the line starts "On file now: 12 March 1992, age 34."
- **Correcting**: the Age row on the client page ends with "Edit" (named "Edit date of birth"), which opens the same calendar.
- **The calendar opens** on the date on file. With none, it opens 30 years back, because targets assume age 30 until a date is added.
- **While it saves**, "Save" reads "Saving…", Cancel stands at 40% and is marked disabled, and Escape and a press outside do nothing (O532).
- **When another date was saved first**, nothing is sent and the dialog stays: "Your date was not saved. Another one was saved first: 1 January 1980, age 46." Save replaces that date, Cancel keeps it.
- **After a save that changes the age the goal was made for**, a first date included, because without one the goal assumes age 30 (O531): "Date of birth saved", "The goal's calories were worked out with the old age. Open the goal and save it to update them.", "Not now" and "Open goal". After a first date the sentence is "The goal's calories were worked out for age 30. Open the goal and save it to update them." (O540).
- **A failed save** stays in the dialog, with "Try again" for "Save". With no clear answer it reads the client again; if the date is there it is saved, else "The date of birth may not be saved. The save wasn't confirmed." When the client can't be read before the date is sent, nothing was sent: "The date of birth wasn't saved." with the reason, unless an earlier try is still not confirmed.

## 6. States

| State                      | What shows                                                                                                                                                                                                                                                                                                      |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Loading                    | The real layout, each block breathing in its own box (9.8, `field`, 1.3 s): fields, the date, the estimate row, section headers, well headings (96 wide), chips, stops, slider, value line, ends, the start weight row. Helpers and errors hidden. `aria-busy`; nothing takes input. The two buttons stay drawn |
| Can't load                 | The button row goes. The in-flow empty note (9.27): the 56 px disc with `alert`, "Could not load {first name}'s vitals" ("goal", "dietary profile"), "Check your connection, then try again.", "Try again". At 1440: disc y 172, title y 244, line y 276, button y 318                                          |
| Empty (first reading)      | No helper under Weight, no placeholders; the estimate row says "Add a waist to see it"; Body well 236                                                                                                                                                                                                           |
| No goal on file            | "Set goal", nothing chosen, the pace waiting                                                                                                                                                                                                                                                                    |
| No dietary profile on file | No chips chosen, no "Version"                                                                                                                                                                                                                                                                                   |
| Problems                   | 5.7, 5.9                                                                                                                                                                                                                                                                                                        |
| Saving                     | The label rolls to "Saving…", the band crosses (9.14), the form is inert                                                                                                                                                                                                                                        |
| Saved                      | The check draws; 700 ms later the form leaves (200 with reduced motion). Then the toast: "Vitals saved for {first name}", "Goal saved for {first name}", "Dietary profile saved" (with an impact, under it "Plan v{n} now needs review")                                                                        |
| Save failed                | The alert well: "The vitals weren't saved." ("The goal wasn't saved.", "The dietary profile wasn't saved.") and "The connection dropped. Everything you entered is still here."; the button rolls to "Try again" and takes focus. Editing any field rolls it back                                               |
| Saved with nothing changed | Goal and dietary leave quietly, with no request; the goal is saved again when its calories need an update                                                                                                                                                                                                       |
| Long text                  | The title and name wrap; a chip never breaks inside a word; the estimate's small line wraps                                                                                                                                                                                                                     |
| Offline                    | The save fails as above (point 11)                                                                                                                                                                                                                                                                              |
| A role that may not edit   | The server refuses, as shipped (point 14)                                                                                                                                                                                                                                                                       |

## 7. Motion, moment by moment

Curves are shared 10: **control** is the spring 380/32 (390 ms), **layout** the spring 260/28 (492 ms), **card** `cubic-bezier(.3,1.4,.5,1)` over 440 ms, **IN** `cubic-bezier(.5,0,.9,.4)`, **OUT** `cubic-bezier(.22,1,.36,1)`. No sound and no haptics on web; on native, shared 10.7.

| Moment                                                                 | What moves, from and to                                                                               | Time and curve                                              | Reduced motion     |
| ---------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- | ------------------ |
| Panel opens                                                            | `translateX(40px)` and 0 to rest and 1; the scrim to .45                                              | 400 ms `cubic-bezier(.16,1,.3,1)`, the shared sheet's (9.6) | a 120 ms fade      |
| Panel closes                                                           | back to `translateX(40px)` and 0                                                                      | 180 ms IN                                                   | a 120 ms fade      |
| Data arrives                                                           | the body, then the button row (on the phone the pane, then the bar): opacity 0 and 12 px down to rest | layout, 40 ms apart                                         | none               |
| Phone page arrives and leaves                                          | the same rise, on the form and on the page it returns to                                              | layout, 40 ms apart                                         | none               |
| A section opens or closes                                              | its height; the chevron turns 180°                                                                    | 9.40's                                                      | instant            |
| Back-dated note, impact and safety banners                             | the slot's height, old to new; a banner also drops in on OUT (intake 5.10)                            | layout                                                      | instant            |
| The estimate, the button's words, the pace figures                     | the old text out over 200 ms IN, the new in over 260 ms OUT, starting at 80%                          | shared 10.4                                                 | swapped            |
| An error appears                                                       | shared 10.8's message entrance                                                                        | shared 10.8                                                 | a fade             |
| A choice's thumb, a stop's knob, the slider after a goal or pace press | to the new place                                                                                      | control                                                     | instant            |
| Saved                                                                  | the check draws, 700 ms hold, the panel closes; the page redraws 180 ms after it starts to close      | 9.14                                                        | 200 ms hold        |
| Dialog                                                                 | shared 9.54                                                                                           | shared 9.54                                                 | a fade             |
| Calendar                                                               | from −8 px, scale .98 and 0 to rest; out 180 ms IN; a pick closes it after 260 ms                     | card in                                                     | no hold, no travel |
| Toast                                                                  | 16 px up and 0 to 1                                                                                   | layout; held 4 s; the same back                             | a fade             |

**If interrupted.** Every CSS transition reverses from where it is. A second press on Save while it saves, or in the 700 ms after, does nothing. A choice made while a figure rolls replaces the target text. Closing while data loads cancels the load.

## 8. Interactions and keys

- **Press**: shared 10.3. No gestures of this screen's own; whether a drag closes the phone sheets is shared 9.6's own open point.
- **Enter** in a field moves to the next visible field; in the last, it saves.
- **Section headers**: Up, Down, Home and End move between them; Enter and Space open.
- **Stops and slider**: shared 9.45 and 9.42 (arrows, Home, End).
- **Escape** closes the top layer only: calendar, dialog, food search, then the form (which asks when something changed).
- **Tab** stays inside the panel, the dialog, the calendar and the food search.
- **Focus on opening** (desktop): Weight, or the first control of the form, 60 ms after it is ready. On the phone nothing takes focus, so the keyboard stays down.
- **Focus on leaving**: the control that opened the form, 60 ms later. For a menu row, the More button.
- **Focus order**: close, date, weight, waist, the section headers and their fields, Cancel, the primary.
- **The address** is the form's own route, so Back and a shared link work. A direct load opens the client page with the panel over it (point 15).

## 9. Accessibility

| Element        | Role and name                                    | State and notes                                                    |
| -------------- | ------------------------------------------------ | ------------------------------------------------------------------ |
| Panel          | `dialog`, modal, named by its title              | `aria-busy` while loading                                          |
| Phone page     | `region`, named by its title                     | the frame around it is already the page's `main`                   |
| Back           | button, "Back to {name}"                         |                                                                    |
| Close          | button, "Close"                                  |                                                                    |
| Date field     | button, "Measured on, {5 Dec 2026}"              | `aria-haspopup="dialog"`, `aria-expanded`, described by its helper |
| A field        | text field, "{label}, in {unit in words}"        | described by its helper or error; `aria-invalid`                   |
| Blood pressure | group, "Blood pressure"                          | the file draws no group; the check-in's does (14.3)                |
| Section header | button with `aria-expanded`, controls its region |                                                                    |
| Estimate row   | plain text, read in order                        | not a live region                                                  |
| Activity       | radio group, "Activity"                          | described by its helper                                            |
| Goal, Pace     | groups of pressed buttons                        | `aria-pressed`                                                     |
| Slider         | slider, "Calorie target"                         | value text "Standard, 0.38 kg a week, 1,639 kcal a day"            |
| Chips          | pressed buttons in a named group                 |                                                                    |
| Banner slots   | `status`                                         | their arrival is read                                              |
| Form alert     | `alert`                                          |                                                                    |
| Dialog         | `alertdialog`, named and described               | focus starts on "Keep editing"                                     |

Live region: "Saving", "Saved", the problems of a failed submit, the calendar's month and pick. Every target is at least 44 px in one axis and 40 in the other (the 40 px choices are shared 9.3's). State is never colour alone: each has an icon and words. **Contrast**: not measured for this screen; the tokens and grounds are those of the check-in (point 16). **Text size**: at 200% nothing was checked (point 16). **Right-to-left**: not drawn; the panel moves to the left edge and slides from it, icons and chevrons follow O118's rules (point 16).

## 10. Data mapping

| Element                          | Source                                                                                             |
| -------------------------------- | -------------------------------------------------------------------------------------------------- |
| Name, height, sex, date of birth | `GET /v1/clients/{id}`                                                                             |
| "Last …" and the latest reading  | `GET /v1/clients/{id}/vitals`, newest first; for each field the newest row that has it             |
| Save vitals                      | `POST /v1/clients/{id}/vitals`, metric, only the filled fields. **`bodyFatPct` is no longer sent** |
| Measured on                      | `recordedOn` of the same call for an earlier day; today is sent without a day (5.2)                |
| The estimate                     | `packages/core`, on the device, from height, sex, age and waist                                    |
| Goal figures and flags           | the shipped preview; `belowSexFloor` and `beyondRecommended` for the two banners                   |
| Save goal                        | `PUT /v1/clients/{id}/goal`                                                                        |
| Dietary profile and its version  | `GET`, `PUT /v1/clients/{id}/dietary-profile`                                                      |
| Impact                           | `POST /v1/clients/{id}/dietary-profile/preview`                                                    |

**Where the forms open** (all on the client page): the More menu's "Weigh-in and vitals", "Edit goal" or "Set goal", "Edit dietary profile"; "Edit" on the Plan section's Goal well and "Edit" or "Add" on its Dietary profile well; the "Set goal" step; the "Set goal" button of the empty notes; "Log weigh-in" with no weigh-ins. The check-in's "Log vitals" (check-in 5.21) too.

**Where a save shows.** Vitals: the figure, the chart, the pace sentence, "Current weight", the Waist row, the estimate and a "Weigh-in logged" line in Progress. Goal: the details rows and the Plan section's Goal well; the plan's own targets do not change. Dietary: the well's chips and the safety line; with an impact, the plan's "Needs review" state.

**Body fat on the client page** (O482, "Estimate only"): one row, "Body fat, estimated", "about {n}%", in place of the start-to-latest row. A value typed before this change stays in Progress on its own weigh-in line as measured, "body fat 31%, measured" (O481).

## 11. What was left out, and why

- Directions A and C: the owner chose B. The 440 width: he chose 480.
- A typed body fat field (O481) and muscle mass on this form.
- A "How it works" guide (point 9) and carbs and fat in the goal (point 10).
- A row for a client with no estimate: hidden, so it asks no question the coach cannot act on.

## 12. The rulings this design records

| Ruling | His words, 2026-12-23                                                                                              |
| ------ | ------------------------------------------------------------------------------------------------------------------ |
| O479   | "inclined towards on the page option B"; then, round 3, "Approve, on the right" (the panel on the right, 480 wide) |
| O480   | "Weigh-in and vitals (Recommended)"                                                                                |
| O481   | "Automatic, read-only (Recommended)"                                                                               |
| O482   | "Estimate only"                                                                                                    |
| O498   | "Block until added (Recommended)"                                                                                  |
| O499   | "Keep all five (Recommended)"                                                                                      |
| O503   | "Yes, calendar there (Recommended)"                                                                                |
| O505   | "Fade the button (Recommended)"                                                                                    |
| O510   | "Accept the loss"                                                                                                  |
| O518   | "Hold, like an allergy (Recommended)"                                                                              |
| O519   | "Confirm and correct (Recommended)"                                                                                |
| O523   | "Add the check (Recommended)"                                                                                      |
| O529   | Approve, "isn't marked as" (Recommended)                                                                           |
| O531   | "Yes, both (Recommended)"                                                                                          |
| O532   | "Yes, on every form (Recommended)"                                                                                 |
| O540   | The recommended option, 2026-12-24                                                                                 |
| O594   | "Warn, refuse under BMI 16"                                                                                        |
| O599   | "Use them (Recommended)"                                                                                           |
| O636   | "Refuse that too (Recommended)"                                                                                    |
| O652   | "80, entered last (Recommended)"                                                                                   |
| O670   | "Yes, in 781 (Recommended)"                                                                                        |

## 13. Acceptance

The build matches the file at 390x844, 1100x760 and 1440x1000, in light and dark, in every state of section 6 and moment of section 7, except the defects in 14.3. The safety behaviour of section 2 has tests. The estimate matches the published formula's worked values.

## 14. Notes on the file

### 14.1 Where the designer's notes and the file disagree

- The notes say the six measurements sit two to a row. From 1024 the file draws three, then two, then one (`#b-meas .fg .f`), as 5.5 says. The file wins.
- The notes say field values use normal figures here. The rule that sets them follows a stray closing brace in the file's CSS and never applies. The build uses normal figures, as the check-in does (check-in 14.3).

### 14.2 Behaviours of the file to know

- One script draws all three directions; only the branches for `b` are this design. The client page behind is `client-page-v3.html` in a frame, wired for the demo.
- Not the design: the `proto` and `glass` tabs, the 450 ms load and 900 ms save timers, the demo client and her readings.
- The file works out "beyond the pace" from the Aggressive stop, because its fixture joins two flags into one. The product reads both flags.

### 14.3 Prototype defects not to copy

- After "Change", the goal's figures stay those of 78 kg; in the product they follow the start weight.
- The value line's weekly figure stays in kg in pounds; the product uses the coach's unit.
- The loading More well is 12 px taller than the loaded one (173 against 161 at 1440). The skeleton must match the loaded height.
- Units are spoken as abbreviations, and Blood pressure is not a named group; use the check-in's words and group.
- `.seg button {line-height: 20px}` and the roll's `.14em` bottom padding fix clipped descenders; the kit has its own fix.

## 15. React Native equivalents, in one place

The phone layout is the native one. The page is a stack screen with the check-in's native frame; fields, date field, accordion, stops, slider, chips, bar, sheet, dialog and toast are the kit's native parts. The estimate row is a `View` row with the kit's roll. Springs are `withSpring` with the same stiffness and damping; the rise is a 12 px translate and a fade. Haptics are shared 10.7's. Native is built after every web screen (the owner's order), so nothing here is checked on a device.

## 16. Points settled, and what is open

All settled on 2026-12-23. The numbers are the ones the rest of this doc uses.

1. **No date of birth blocks a goal save** and links to adding one (O498). The server and the old iPhone form keep today's default age for now.
2. **A dietary save that flags the plan asks first**, "Hold plan v{n} for review?" (O499).
3. **Leaving with unsaved changes uses the dialog with a red "Discard"** (O499). The check-in keeps its sheet (O316).
4. **The scrim is 45%** on desktop (the doc's recommendation).
5. **372 wide from 1024 to 1279** (the doc's recommendation). Shared 9.6 says 300; these forms do not follow it.
6. **The estimate uses the last waist on file**, dated, when none is typed (the doc's recommendation).
7. **Heart rate and blood pressure stay folded** behind one tap (O499).
8. **"Measured on" goes back five years at most** (O499). The server refuses a day more than 10 years ago or after today at the outlet.
9. **"How it works" is left out** (the doc's recommendation).
10. **Carbs and fat are left out** of the goal form; the plan shows them (the doc's recommendation).
11. **Offline uses the failed save's words** (the doc's recommendation).
12. **The check-in's section** is built as 5.16 (the doc's recommendation).
13. **No date of birth hides the estimate**, because "under 20" cannot be ruled out (O499).
14. **A role that may not edit** is refused by the server, as shipped (the doc's recommendation).
15. **A direct load** of a form's address opens the client page with the panel open (the doc's recommendation).

Still open:

16. **Not measured**: contrast, 200% text, right-to-left, Safari, Firefox, a real phone, a screen reader.
17. **A save with no clear answer**: the build says "The vitals may not be saved." ("The goal …", "The dietary profile …"), because the first try may have worked, and the leaving dialog then says "Leave before it's confirmed?", "Stay here" and "Leave". A client changed in another tab while a goal form was open: "The details changed since you opened this form. The form shows the newest ones, with your changes on top. Check them, then save again." An unconfirmed vitals save with empty fields: "The measurements for {first name} may still be saved." These words are the owner's (O577; the two button names O589); those of 5.17 and "Someone else is changing it too." of 5.13 are his (O540). An offline or refused save keeps section 6's words.

Settled since: the client page's primary no longer shows through the panel's glass; it fades while a form covers the page (O505).

Truth-check, 2026-12-23: boxes measured from the approved file in headless Chromium; values read from its code; words copied from its script; rulings as relayed by the coordinating session.
