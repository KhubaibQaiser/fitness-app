# Tools (S10): Glass Deck design

**The prototype wins, with its "Guides" switch set to B.** [`prototype.html`](prototype.html) in this folder is the approved design, a byte-for-byte copy of the v2 file (sha256 `74cb0e846a8ff201414eeaf97dd763b75d8d2ca65060a873dca9ceef2ee1b9d5`; the same file is [`../../screens/tools.html`](../../screens/tools.html)). The file opens with its proto switch at "Guides: a fourth tab (A)". **Option A is not the design** (O287): press the switch once so it reads "Guides: a help button and panel (B)" before judging anything. With B set, where this text and the file disagree, the file wins, except for the guide's words (5.12) and the numbers (below), where this text wins.
**The proto controls are not the design.** The dashed "proto" pill and its panel (theme, replay entrance, loading, error, next load fails, loading takes 3 s, offline, the Guides switch, open the guides, deep link: Goal calories, calculator, empty, invalid input, long text and large numbers, pace, units, the working open, slow motion, reduced motion, reset, time of day) and the dashed "glass" pill (the glass tuner, which keeps its setting in the browser under `glass-tuning-tools-v2`) only exist to judge the prototype. Build none of it. The stand-in screens ("How targets are calculated", "How meals are planned", "Account", another dock item) with their "Back to Tools" button, and the file's 700 ms load timer, are not the design either.

- **State:** approved 2026-12-09/10 by the owner: v1's verdict moved the guides off the page and liked the Goal part (O284); the result pinned at the top on the phone (O285); the dock's show-through left (O286); v2's help button and panel (O287); the rest approved (O288); the accordion one step at a time (O289).
- **Shared parts:** colour (with `veil` and `bar`), sky, glass at the values that ship (4.2), type, spacing, radii, icons, the segmented control (9.1), buttons and press (9.2), the dock and its count (9.3), the sheet (9.6), skeletons (9.8), the field well (9.11), the section control inside a pane (9.23), the empty note in the flow and the well heading (9.27), the status toast (9.62), the link row in a well (9.32), the desktop shell (9.33), and the parts Tools adds: the results pane that pins and its fold (9.34), the labelled slider (9.35), the unit in a field well's label row (9.36), one error line for a group of narrow wells (9.37), the BMI band scale (9.38), the macro bar (9.39), the accordion (9.40), the help button (9.41) and the Goal part (9.42); motion (10, with 10.14 for Tools), breakpoints and accessibility are in [`../shared/design.md`](../shared/design.md) ("shared" below). This file names them and adds only what is Tools'.
- **How values were found:** read from the file's CSS and JavaScript. "Measured" means read from the file's layout in headless Chromium (Playwright from `apps/web`) at the stated size, with the "Guides" switch at B, after the fonts had loaded (`document.fonts.check` true for Onest and Schibsted Grotesk), with no safe areas, on 2026-12-10 by the docs writer, with the file's starting values (75 kg, 175 cm, 30, male, Moderate, Lose fat, Standard). "Designer's notes" means the v2 notes, or the v1 notes where v2 did not change them. "Computed" means worked out from the file's own CSS or script. "Shipped" means read from the code on `main`. Anything the file does not give says "not specified in the prototype" and is listed under [Open points](#16-open-points).
- **Superseded:** the S10 spec's look ([`../../screens/s10-tools-guides.md`](../../screens/s10-tools-guides.md)) where it conflicts with this file and the rulings: the phone's results are pinned at the top, not a bar at the bottom (O285); the guides open from a help button in a panel, not as a page section or a fourth tab (O287). The spec's routes, owned paths, tests, budget and its Guides section (the two explainer screens, which are not designed here, 11) stay the record.
- **Glass.** The file opens with its tuner at the owner's values, opacity x0.50, blur x0.25, saturation x1.00 (O265), which are the app's own values (shared 4.2) except top glass, which the app draws at its full strength (O549). Every contrast figure here is at those values.
- **Desktop shell.** Tools is the first screen drawn in the sidebar shell after Today (shared 9.33, O281 to O283): the sidebar with words, the brand, content from x 248, the 48/52 title over a 16/24 line, open sky past the content's largest width.
- **Every number comes from `packages/core`.** BMR, TDEE, the target, the pace slider's range, its three stops, the calorie floor, the warnings, the weekly change, BMI and the macro grams are worked out on the device by `packages/core` through the shipped pace-control code (`packages/app/src/lib/pace-control.ts`, `buildPaceControlView`), exactly as the shipped calculators do today. The prototype re-implements Mifflin–St Jeor, the activity multipliers, the pace fractions and the floors in its own script, and reduces the engine's safe-band clamp to "never under the sex floor" (its own comment says so). **The build calls `packages/core` and must not copy the prototype's maths.** Numbers in this doc taken from the file are the file's, shown to place text; the build's may differ where the engine's clamp binds, and the engine's are right.
- **Owed, not built:** nothing. Everything drawn runs on what ships today (designer's notes, data check; 10).

## 1. Purpose

Tools is where the coach works out a client's numbers away from a client's page: daily burn and a calorie target (TDEE), BMI, and a macro split in grams, with the reasoning a tap away. The calculators are the screen's work; the guides are help for the calculator in front of the coach.

The idea, from the designers' notes and kept by the owner: one calculator at a time, chosen on a plate; its result in a pane that stays in view (pinned at the top of the phone, on the right on desktop) while the inputs are edited below or beside it; the inputs as recessed wells in a mid-glass pane; the guides behind a round help button, opening the shared sheet on the step for the calculator in use.

## 2. The real flow today (code on `main`)

Line references are to `main` at 70cc2709.

### 2.1 The shipped screen

- **Route:** web `apps/web/app/(coach)/tools/page.tsx` renders `ToolsScreen` (`packages/app/src/features/tools/index.tsx`), titled "Tools" with the subtitle "Nutrition utility calculators" (`index.tsx:24`). It shows two link cards first, "How targets are calculated" (`/tools/targets`) and "How meals are planned" (`/tools/meals`) (`index.tsx:8-19`), then the calculators under "Calculators" with tabs TDEE, BMI, Macro split (`tools-calculators.tsx:9-13`).
- **TDEE** (`tools-tdee.tsx`): weight, height, age, sex (Male, Female), activity on a segmented control of five (`lib/activity-levels.ts`: Sedentary, Light, Moderate, Very, Athlete), goal, and the shipped pace control `PaceField` (`features/goal-form/pace-field.tsx`) fed by `buildPaceControlView`; BMR, TDEE, Target. It reads `useMe()` and `usePublicConfig()` for the units and the workspace's paces (`tools-tdee.tsx:37-39`).
- **BMI** (`tools-bmi.tsx`): weight and height; BMI and a category, Underweight under 18.5, Normal under 25, Overweight under 30, Obese (`tools-bmi.tsx:25-28`).
- **Macro split** (`tools-macro-split.tsx`): presets Balanced 30/30/40, High protein 40/30/30, Low carb 40/40/20 (`:15-17`), daily calories, and grams of protein, fat and carbs.
- **The targets guide** (`/tools/targets`, `apps/web/app/(coach)/tools/targets/page.tsx`) renders `NutritionCriteriaScreen` (`packages/app/src/features/nutrition-criteria/index.tsx`), titled "How targets work", with tabs Overview, Calories, Goals, Macros, Safety. Its Overview holds the five steps this screen's guides use (`overview-panel.tsx:7-30`).
- **Must keep working:** the three calculators' numbers (their existing tests, S10 spec), the units from the coach's preferences, the workspace's pace table, the two guide routes, the `settings/nutrition` redirect, and the explainer's export, name and props (S10 spec, S09 hand-off).

### 2.2 What the screen reads

- `GET /v1/me` `unitPrefs` (the coach's choice, else the workspace's), through `unitPrefsFrom`.
- `GET /v1/config` `nutrition.weeklyDeltaKg`, when the workspace sets its own weekly paces; else the engine's fractions.
- Nothing else: no save, no send, no client. Everything else is worked out on the device.

## 3. Layout

### 3.1 Phone, designed at 390x844

One column that scrolls, inside the phone frame (max width 520, centred). The title and the plate scroll away; the results pane stays at the top of the scroller once it reaches it; the dock floats over the bottom.

```
.col     position:absolute; inset: (safe-t + 12px) 16px 0        (16 px gutter, 12 px under the safe area)
#scroll  position:absolute; inset:0; overflow: hidden auto; no scroll bar; overscroll-behavior: contain;
         padding-bottom: safe-b + 96px        (no border-radius: the prototype's `28px 28px 0 0` cut the title's corner and the
         help button on the phone; removed on the owner's word, O314. While the results pane is pinned, the inputs show
         in the two corner notches beside its rounded top corners; the scroller stays square, B11.)
  head (title, help button; min-height 52, 12 below) → the deck
.deck    display grid, one column, gap 12: the plate → the results pane → the inputs pane
```

Measured at 390x844, TDEE, the default state:

| Part                | x     | y   | Width | Height | Notes                                                                                                                  |
| ------------------- | ----- | --- | ----- | ------ | ---------------------------------------------------------------------------------------------------------------------- |
| Column / scroller   | 16    | 12  | 358   | 832    | content 959 tall                                                                                                       |
| Head                | 16    | 12  | 358   | 52     | flex, items centred                                                                                                    |
| Title "Tools"       | 16    | 18  | 60.8  | 28     | 24/28 display 650, `−.02em`, `ink-sky`                                                                                 |
| Help button         | 330   | 10  | 44    | 44     | the head's right end (`margin: -2px 0 -2px auto`), 9.41                                                                |
| Plate (the chooser) | 16    | 64  | 358   | 52     | buttons 116.7 × 44 at x 20, 136.7, 253.3                                                                               |
| Results pane        | 16    | 128 | 358   | 97     | 9.34; the hero 36, 141, 282 × 72                                                                                       |
| Target number       | 36    | 159 | 193.7 | 32     | with its unit; the line under it 36, 191 (20 tall)                                                                     |
| BMR and TDEE (side) | 241.7 | 155 | 76.3  | 44     | hidden under 360                                                                                                       |
| "Show the working"  | 322   | 155 | 44    | 44     |                                                                                                                        |
| Inputs pane         | 16    | 237 | 358   | 638    | mid glass, radius 28, padding 12, gap 8                                                                                |
| Well "Body"         | 28    | 249 | 334   | 192    | fields at y 285: 44, 147.3, 250.7, each 95.3 × 56; Sex choice 218.9, 357, 127.1 × 40; the units line 44, 413, 302 × 16 |
| Well "Activity"     | 28    | 449 | 334   | 128    | value line y 485 (20); slider 44, 505, 302 × 44; ends y 549 (16)                                                       |
| Well "Goal"         | 28    | 585 | 334   | 278    | goal choice 44, 621, 302 × 40; pace choice y 697; value line y 747; slider y 767; ends y 811; helper y 835             |
| Dock                | 16    | 768 | 358   | 64     | shared 9.3; five items 70 × 56, Tools current                                                                          |

Every well is 12 in from the pane (x 28 to 362) and its text 16 in from the well (x 44 to 346), as on Account.

**BMI** (measured 390x844): results pane 16, 128, 358 × 137 (the scale adds 40); the number 36, 157; the scale 36, 215, 282 × 38; the inputs pane 16, 277, 358 × 152 with one well "Body" (two fields 147 × 56 at x 44 and 199). **Macro split:** results pane 16, 128, 358 × 107; the three numbers 88.7 wide at x 36, 132.7, 229.3 (y 157, 28 tall); the bar 36, 215, 282 × 8; the inputs pane 16, 247, 358 × 314 with wells "Split" (138 tall) and "Calories" (144 tall; the field 44, 441, 302 × 56).

### 3.2 Desktop, designed at 1440x1000: the sidebar shell

Shared 9.33's sidebar, brand and page header; Tools' content in two columns, left to right, 960 px at most.

```
.col    position:absolute; inset: 0 16px 0 248px; #scroll reaches the screen's edges, padding 24px 16px 24px 248px (section 4)
head    grid: auto auto 1fr; column-gap 12; min-height 76; the title, then the help button (column 2, margin-top 4), then the line under it (row 2)
.deck   margin-top 16; max-width 960; columns minmax(0,1fr) 360px (320px from 1024 to 1279);
        areas "pl pl" / "in rs" / "gd rs" (the "gd" cell is empty in v2); gap 12px 16px; align-items: start
.plate  grid-area pl; justify-self start; buttons flex none, padding 0 18px
.res    grid-area rs; padding 24; stays in view (sticky, top 24) and never takes the pinned fill
```

Measured at 1440x1000, TDEE:

| Part                 | x     | y   | Width | Height | Notes                                                                                                        |
| -------------------- | ----- | --- | ----- | ------ | ------------------------------------------------------------------------------------------------------------ |
| Sidebar              | 16    | 16  | 216   | 968    | shared 9.33; items 192 × 48 at y 100, 152, 204, 256; Account y 924                                           |
| Brand                | 42    | 44  | 70.8  | 24     | shared 9.33                                                                                                  |
| Column / scroller    | 248   | 24  | 1176  | 976    | content 976 tall (no scroll)                                                                                 |
| Head                 | 248   | 24  | 1176  | 76     |                                                                                                              |
| Title "Tools"        | 248   | 24  | 119.1 | 52     | 48/52, shared 9.33                                                                                           |
| Help button          | 379.1 | 30  | 44    | 44     | 12 after the title (which ends at 367.1); centred on its line (designer: centre y 52 against the title's 50) |
| Line under the title | 248   | 76  | 1176  | 24     | "Calculators and guides", 16/24 `ink-sky`                                                                    |
| Plate                | 248   | 116 | 249.5 | 52     | buttons 71.8, 61.3, 108.5 × 44 at x 252, 323.8, 385.1                                                        |
| Inputs pane          | 248   | 180 | 584   | 662    | wells 260, 560 wide, at y 192 (200), 400 (136), 544 (286)                                                    |
| Fields (Body)        | 276   | 232 | 170.7 | 56     | at x 276, 454.7, 633.3; Sex choice 655.3, 304, 148.7 × 40                                                    |
| Results pane         | 848   | 180 | 360   | 308    | the hero 872, 205, 312 × 84; number 872, 221 (44 tall); the working always open below                        |
| Content's right edge | 1208  |     |       |        | 248 + 960; the rest is open sky (O283): 232 px at 1440, 712 at 1920                                          |

**BMI** at 1440x1000: results pane 848, 180, 360 × 373; scale 872, 301, 312 × 38; inputs pane 248, 180, 584 × 160 (fields 260 wide at x 276 and 544). **Macro split:** results pane 848, 180, 360 × 314; numbers 98.7 wide at x 872, 978.7, 1085.3 (32 tall); bar 872, 287, 312 × 8; inputs pane 584 × 294.

The gap between the inputs and the results is 16 at every desktop width in the file; shared 9.33 says the content gutter is 24 from 1440 (open point 6).

### 3.3 Compact desktop, 1024 to 1279 (measured at 1100x760)

The results column is 320 (`grid-template-columns: minmax(0,1fr) 320px`). Measured: inputs pane 248, 180, 500 × 662 (fields 142.7 wide); results pane 764, 180, 320 × 324 (the TDEE number 788, 221); the content 836 wide fills the window to 16 px from its right edge; the column scrolls (content 854 tall in 736); sidebar 16, 16, 216 × 728, Account at y 684. Everything else as 3.2.

### 3.4 768 to 1023

The phone layout, centred at 520 wide (measured at 768x1024: column 140, 12, 488 wide; plate buttons 160 wide; results pane 140, 128, 488 × 97; inputs pane 140, 237, 488 × 638, fields 138.7 wide; the dock 204, 948, 360 × 64, items 70.4 wide).

### 3.5 Under 375 px and under 360 px

- **Under 375** (`max-width: 374px`): the Sex row stacks (Account 3.5's rule: name above, choice under it at full width, buttons sharing it, padding `10px 0 12px`).
- **Under 360** (`max-width: 359px`): the section control's buttons padding `0 3px`, 12 px; the results pane's left padding 16; the BMR and TDEE beside the target are hidden (they are in the working); the big number 24/28 (the macro numbers 20/24); the setting choices 12 px.
- **The field row wraps** when three 92 px wells and two 8 px gaps do not fit (`flex: 1 1 92px; flex-wrap: wrap`): measured at 360x780, Weight and Age share the first row (132 wide each) and Height takes the second (272 wide); the Body well is 290 tall. With feet and inches, Height is one well with two inputs (shared 9.36): the whole second row on the phone (`flex-basis: 100%`), and the width of two wells and their gap on desktop (`flex: 2 1 calc(40% + 8px)`, the others `20%`).
- Measured at 360x780: results pane 16, 128, 328 × 97; plate buttons 106.7 wide; the pace value line wraps to two lines (40 tall); inputs pane 756 tall. At 320x700: column 288 wide; plate buttons 93.3; the side hidden; the number 32, 161, 216 × 28.

### 3.6 The sky and the veil

The shared sky (shared 3) with the `veil` layer: on the phone the veil covers the whole screen; on desktop `linear-gradient(90deg, veil 0, veil calc(288px + min(960px, 100vw − 264px)), transparent calc(568px + min(960px, 100vw − 264px)))`, so it ends 40 px past the content and fades over 280 (computed: solid to 1248 and clear at 1528 on a 1440 window).

### 3.7 z-order

Back to front: sky (0, with the veil and grain inside it); the app (1): the column, with the results pane at z 6 inside the scroller; the dock or sidebar (20), the brand (21); the scrim (50); the sheet (51). The stand-in screen (5), the glass tuner (60) and the proto controls (80) are not the design.

## 4. Scrolling

- **Phone:** the whole column scrolls. The results pane is `position: sticky; top: 0`, so once the plate has passed it stays at the scroller's top (measured 16, 12, 358 × 97 after scrolling 400 at 390x844) while the inputs pass beneath it. It takes the pinned fill when `scrollTop` is greater than the plate's bottom plus 12 (computed from the script: `plate.offsetTop + plate.offsetHeight + 12`, 116 at 390x844) (9.34).
- **Desktop:** the column scrolls when its content is taller than the window (3.3); the results pane stays in view (sticky, top 24) and never takes the fill: nothing passes beneath it.
- **Web (owner, 2026-12-24):** the scroller reaches both side edges of the screen at every width and pads its content back by the same amounts, so the panes' shadows are not cut in a line beside them (as Account, account doc 4). On desktop it also reaches the top of the screen, pads its content back by 24 and pins the results pane 24 down; scrolled, the inputs run up to the top edge. On the phone its top stays 12 under the safe area, so nothing shows above the pinned results pane. At rest nothing moves, and the measured boxes in section 3 give the content, not the scroller. The native screen is not changed.
- The bottom stays clear of the dock: padding `safe-b + 96px` on the phone, 24 on desktop.
- With the working open on the phone the pinned pane is 264 tall (measured at 390x844); on a short phone it covers more of the inputs (open point 4).
- No list here, nothing is windowed.

## 5. Parts

### 5.1 Title and the line under it

"Tools" (shared type: screen title on the phone, `ink-sky`; shared 9.33's 48/52 on desktop). On desktop the line under it reads "Calculators and guides" (16/24 `ink-sky`, no wrap), so the header keeps the shell's 76 px and the panes start where Today's do (v1 choice 12, kept by O284). The phone shows no line. No back button (a dock screen).

### 5.2 The plate (the calculator chooser)

The Inbox's filter plate holding the segmented control (shared 9.1): far glass `g1` with no drop shadow (`--sh: none`), padding 4, radius 24; thumb and buttons radius 20; buttons 44 tall, 14 px, 500 `ink-2`, 650 `ink` when pressed; on the phone they share the width (`flex: 1 1 0`, padding `0 6px`), on desktop each is as wide as its word (`flex: none`, padding `0 18px`). 52 tall in all. A `group` named "Calculator", its buttons `aria-pressed`. Words as shipped: "TDEE", "BMI", "Macro split" (v1 choice 6, kept by O284). Three buttons only: the fourth, "Guides", in the file belongs to option A and is not built (O287).

### 5.3 The results pane

Shared 9.34 (the pane, the pinned fill, the fold). Tools' contents per calculator:

| Calculator  | Hero                                                                                                                                                                                                                   | Beside it (phone ≥ 360)                          | The working (the fold)                                                                                                                                                                                                                 |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| TDEE        | label "Target"; the number with " kcal a day"; under it the weekly change ("−0.48 kg a week", "At TDEE"), or "Beyond Aggressive" (`over`) or "Below the minimum" (`flag`) with the 16 px `alert`                       | BMR and TDEE, each a small label over its number | rows "BMR" (small line "Mifflin–St Jeor") with "{n} kcal"; "TDEE" (small line "BMR × {multiplier}, {activity in lower case}") with "{n} kcal"; "Change" (small line "{pace} pace, {±n}% of TDEE", or "At TDEE") with "{±n} kcal a day" |
| BMI         | label "BMI"; the number to one decimal (no unit); under it the category, with `check` in `ink-2` for Normal, `alert` in `over` for Underweight and Overweight, `alert` in `flag` for Obese; then the band scale (9.38) | none                                             | the four bands as rows: "Underweight" "under 18.5", "Normal" "18.5 to 24.9", "Overweight" "25 to 29.9", "Obese" "30 and over"; the current row in `ink` 650; then "WHO adult categories." (12/16 `ink-2`)                              |
| Macro split | three columns "Protein", "Fat", "Carbs", each with its swatch dot (9.39), the grams with " g", and its share under it ("30%"); then the macro bar (9.39)                                                               | none                                             | rows "Protein", "Fat", "Carbs", each "{n} kcal", small line "{share}% of the day, at {4, 9 or 4} kcal per gram"                                                                                                                        |

- **Desktop:** the working is always open below the hero, there is no "Show the working" button and nothing beside the hero; the target shows once.
- **The pace's name is not in the hero** (v1 choice 9, kept): it is in the Goal well and in the working, so the pinned result stays one line.
- **Empty:** the number is a dash ("–") with no unit, and the line under it says what is missing: "Enter weight, height and age." (TDEE), "Enter weight and height." (BMI). The macro split shows dashes and keeps the shares. BMR, TDEE and the working's values are dashes too.
- **Large numbers:** a seven-figure result wraps inside the pane (`overflow-wrap: anywhere`); macro numbers over 99,999 go one to a row (the hero's three columns become rows, the share before the number).
- The section is a `section` named "Result" (a hidden heading).

### 5.4 The inputs pane and its wells

Mid glass `g2`, radius 28, padding 12, a grid with an 8 px gap (Account 5.3). Wells: shared 4 and 9.27 (radius 16, `well` fill, padding `12px 16px`, desktop 16; heading 14 px icon, 12/16 500 `ink-2`). Each well is a `section` named by its heading.

| Calculator  | Well     | Icon     | Holds                                                                                           |
| ----------- | -------- | -------- | ----------------------------------------------------------------------------------------------- |
| TDEE        | Body     | `user`   | Weight, Age, Height (or Height in ft and in), the group's error line, Sex, the units line (5.5) |
| TDEE        | Activity | `bolt`   | the value line and the activity slider (5.6)                                                    |
| TDEE        | Goal     | `target` | the Goal part (5.7, shared 9.42)                                                                |
| BMI         | Body     | `user`   | Weight, Height, the group's error line, the units line                                          |
| Macro split | Split    | `food`   | the preset choice and its value line (5.8)                                                      |
| Macro split | Calories | `bolt`   | "Daily calories", the error line, the helper (5.8)                                              |

### 5.5 Body: the fields, Sex and the units line

- **Fields:** the shared field well (9.11) with the unit in its label row (9.36). In a row that wraps (3.5), 8 apart. No asterisk: every field is needed and the result says what is missing (v1 choice 10, kept by O284).

| Field              | Label            | Unit (shown)            | Unit (spoken)                                | Keyboard              | Starts at (shipped) |
| ------------------ | ---------------- | ----------------------- | -------------------------------------------- | --------------------- | ------------------- |
| Weight             | "Weight"         | "kg" or "lb"            | ", in kg" / ", in lb"                        | `decimal`             | 75 kg or 165 lb     |
| Age                | "Age"            | "yr"                    | ", in years"                                 | `numeric`             | 30                  |
| Height (cm)        | "Height"         | "cm"                    | ", in cm"                                    | `decimal`             | 175                 |
| Height (ft and in) | "Height"         | "ft" and "in", one well | "Feet" / "Inches", in a group named "Height" | `numeric` / `decimal` | 5 ft 9 in           |
| Daily calories     | "Daily calories" | "kcal"                  | ", in kcal"                                  | `numeric`             | 2200                |

- When a unit changes on Account while Tools holds typed numbers, a typed weight and height are converted once to the new unit, to one decimal (80 kg to 176.4 lb, 6 ft 2 in to 188 cm). Untouched fields start at the numbers above in the new unit (Khubaib, 2026-12-24).
- Every keystroke works the numbers out again (no button). A value that is not a number above 0 is checked when the field is left, and again on each keystroke while it is marked. Height goes from 100 to 305 cm, or from 3 ft 4 in to 8 ft 11.9 in: feet a whole number from 1 to 8, inches from 0 to 11.9, empty inches 0 (`lib/height-schema.ts`). The group's error line: shared 9.37, with these sentences:

| Case                               | Sentence                                                                                    |
| ---------------------------------- | ------------------------------------------------------------------------------------------- |
| One field                          | "{Field} needs a number above 0." ("Weight needs a number above 0.")                        |
| Several                            | "{A}, {b} and {c} need a number above 0." ("Weight, age and height need a number above 0.") |
| Only the inches, outside 0 to 11.9 | "Inches go from 0 to 11.9."                                                                 |

Measured: the line 44, 341, 302 × 44 at 390x844 (two lines; the Body well grows to 236); 276, 288, 528 × 24 at 1440x1000.

- **Sex:** a setting row (Account 5.12's row and choice): "Sex", choices "Male", "Female", 8 below the fields with no rule line; under 375 it stacks.
- **The units line:** "Units: {kg or lb} and {cm or ft, in}. Change them in Account." (12/16 `ink-2`, 8 above), "Account" an inline text button (weight 650 `ink`, underlined 1 px at offset 4, radius 6, a transparent overhang `inset: -14px -8px` so it is 44 tall to touch) that opens Account (v1 choice 11, kept by O284).

### 5.6 Activity

- **Value line** (`vl`): the level's name, 500 16/20 `ink`, then "× {multiplier}" in 400 `ink-2`: "Moderate × 1.55". 4 below the heading.
- **The activity slider:** the labelled slider (9.35) with five stops (0, 1, 2, 3, 4 for Sedentary, Light, Moderate, Very, Athlete; the shipped words, `lib/activity-levels.ts`), a tick at each, the filled part from the left end to the knob, no floor tick. Named "Activity level"; it speaks "{name}, times {multiplier}" ("Moderate, times 1.55").
- **Ends:** "Sedentary" and "Athlete" (12/16 `ink-2`).
- Five words do not fit a segmented control on a phone (designer: 60 px each at 390), so activity is a slider (v1 choice 4, kept by O284). There is no sentence describing a level: none exists in the code (11).

### 5.7 Goal

The Goal part (shared 9.42), Tools' copy of it: the heading "Goal" with `target`; the goal choice (Lose fat, Recomp, Maintain, Gain); "Pace"; the pace choice (Gentle, Standard, Aggressive); the value line ("Standard · 0.48 kg a week · 2,106 kcal a day" in the file); the calorie slider; its ends; the helper or warning. Choosing a goal resets the pace to Standard and clears a custom target, as shipped (`tools-tdee.tsx`). The words, ranges, stops, floor, value and warnings are the shipped `buildPaceControlView`'s.

### 5.8 Macro split

- **Split:** the section control (9.23) with "Balanced", "High protein", "Low carb" (shipped presets), then the value line: "Balanced" (500 `ink`) then " · protein 30%, fat 30%, carbs 40%" (400 `ink-2`).
- **Calories:** one field "Daily calories" (unit "kcal"), the group's error line (one field: "Daily calories needs a number above 0."), then the helper "Grams use 4, 9 and 4 kcal per gram for protein, fat and carbs." (12/16 `ink-2`).
- The TDEE target is not carried into the macro split (not shipped; 11).

### 5.9 The dock and the sidebar

The shared five-item dock on the phone and tablet (shared 9.3), the sidebar on desktop (9.33), Tools current (`aria-current="page"`), with the Inbox count. Dark content passing under the phone dock shows through its glass at the owner's values; left as is (O286). Selecting Tools on Tools does nothing.

### 5.10 The help button

Shared 9.41. Tools' place: on the phone at the head's right end (330, 10 at 390x844); on desktop beside the title, 12 after it (379.1, 30 at 1440x1000). Named "Guides", `aria-haspopup="dialog"`, `aria-expanded` while the panel is open. A press opens the guides panel (5.11).

### 5.11 The guides panel

The shared sheet (9.6) holding the guides, from the bottom on the phone and from the right on desktop. Named by its title; it has no hint.

- **Header** (`sh-h`): flex, space between, gap 12, `margin: -8px -8px 8px 0`: the title "Guides" (24/28 display 650, `−.02em`) and a close button: 44 round, no glass, the 20 px `x` (stroke 1.75) in `ink`, named "Close guides".
- **Group heading** "How targets are calculated" (`gh`: 500 12/16 `ink-2`, margin `12px 0 4px`; no icon), then the accordion (9.40) of the five steps (5.12), then a link row (9.32) "Open the full guide" (5.12) with a `rule` line above it (`left: 8px; right: 8px`).
- **Group heading** "Meal planner", then one link row "How meals are planned" (5.12).
- **It opens on the step for the calculator in use:** TDEE opens "TDEE (daily burn)"; Macro split opens "Macros & fiber"; BMI opens none (the guide has no BMI step; open point 2). Focus goes 60 ms after opening to the open step's header, or to the close button when none is open. A deep link from another screen names a step: the panel opens with that step open and focus on its header (8.3).
- **A link row** closes the panel (with no focus return) and opens its screen; coming back returns focus to the help button.
- **Loading:** the step headers breathe in their own boxes (9.8). **Failed:** the in-flow empty note (shared 9.27) in place of the contents: the `alert` disc, "Can't load the guides", "Check your connection, then try again.", "Try again" (`btn2`), which loads again and then puts focus on the first step header (open point 3). **Offline:** nothing changes.
- Measured at 390x844 (TDEE, "TDEE (daily burn)" open, with the file's paragraph): sheet 8, 244, 374 × 592; title 32, 268; close 322, 260, 44 × 44; group headings y 316 and 740 (326 wide); step headers 24, 342 wide, 52 tall at y 336, 389, 442, 571, 624; the open body 32, 494, 326 × 76; link rows 24, 676 and 24, 760, 342 × 52. At 1440x1000: sheet 1044, 24, 372 × 952; close 1348, 48; headers 1068, 324 × 52 from y 124; link rows y 464 and 548. At 1100x760 the sheet is also 372 wide (704, 24, 372 × 712), where shared 9.6 gives 300 from 1024 to 1279 (open point 5). At 360x780: sheet 8, 168, 344 × 604; the "Open the full guide" row 64 tall (its small line wraps). The open body's height follows its words; with the shipped words of 5.12 it is shorter than the file's 76 (computed: one to three lines of 14/20 at these widths; not measured, since the file holds the old words).

### 5.12 The guide's words (from the shipped guide; the shipped text wins)

The designer wrote the accordion's paragraphs; they are not the shipped guide's. Each step below gives the shipped guide's words (`packages/app/src/features/nutrition-criteria/overview-panel.tsx:7-30`, the five steps under "The path in five steps"), which the build uses, and lists where the file's paragraph differs. **The build reads the step titles and bodies from the shipped guide's code, not from this doc or the file**, so the panel and `/tools/targets` cannot drift apart. The small lines under the titles are the file's; where the shipped guide words a small line's fact differently, the shipped wording is used and listed.

| #   | Title (shipped)      | Small line                                                                                                                                             | Body (shipped, verbatim)                                                                         | Where the file's paragraph differs (not built)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| --- | -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | "Client vitals"      | "Weight, height, age, sex and activity" (file)                                                                                                         | "Sex, age, height, weight, activity, and optional body-fat %."                                   | The file's: "Targets start from the client's weight, height, age, sex and activity level. Records are kept in metric; you see your own units." It leaves out the optional body-fat %, and adds a sentence on metric records and units that the shipped guide does not say. The small line also leaves out body fat (open point 1).                                                                                                                                                                                                                                                                                                                                                                             |
| 2   | "BMR (resting burn)" | "Mifflin–St Jeor" (file; the shipped Calories panel names it "Default formula", `calories-panel.tsx:26-35`)                                            | "Calories the body uses at rest. Mifflin–St Jeor, or Katch–McArdle if body fat is known."        | The file's spells out the Mifflin–St Jeor equation ("10 × weight in kg + 6.25 × height in cm − 5 × age, then + 5 for men or − 161 for women") and says "With a body fat figure, lean mass is used instead." The equation is the shipped Calories panel's (`calories-panel.tsx:33-35`), but it is not the step's text, and the file does not name Katch–McArdle.                                                                                                                                                                                                                                                                                                                                                |
| 3   | "TDEE (daily burn)"  | "BMR × activity" (file; the shipped Calories panel's formula reads "TDEE = BMR × activity", `:59`)                                                     | "BMR multiplied by how active the client is each week."                                          | The file's lists the five multipliers ("1.2 sedentary, 1.375 light, 1.55 moderate, 1.725 very active, 1.9 athlete"). They match the engine (`ACTIVITY_LEVELS`) and the Calories panel, but are not the step's text.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| 4   | "Goal calories"      | "The goal and its pace" (file)                                                                                                                         | "TDEE nudged by goal + named pace (clamped), or a coach calorie override (warns, hard min 800)." | The file's gives the pace percentages (Lose fat 10, 20, 25%; Recomp 5, 10, 15%; Gain 5, 10, 15%; Maintain at TDEE), which match the engine's `GOAL_DELTA`, and ends "No target is suggested under 1,500 kcal for men or 1,200 for women." The shipped guide says more and differently: named paces are clamped into a safe band (the sex floors, a 25% deficit cap, a 15% surplus cap, 1% of body weight a week), a coach's own calories warn instead of being clamped, with a hard minimum of 800 (`safety-panel.tsx:44-52`), and a workspace may set its own weekly paces (`goals-panel.tsx:64-67`). The file's sentence leaves out the override, its 800 minimum, the other caps and the workspace's paces. |
| 5   | "Macros & fiber"     | "Protein and fat first" (shipped: the Macros panel's subtitle begins "Protein and fat first", `macros-panel.tsx:29-31`); the file's is "Protein first" | "Protein and fat from body weight; carbs fill the rest; fiber from the calorie target."          | The file's gives protein per kilo (2.2 g to lose fat, 2.0 for recomp, 1.8 to gain, 1.6 to maintain; these match the engine's `PROTEIN_G_PER_KG`) and says "The full guide covers fat, carbs and fiber." It leaves out fat from body weight, carbs filling the rest and fiber from the calorie target.                                                                                                                                                                                                                                                                                                                                                                                                          |

**The rows under the steps:**

| Row                   | Words                                                                            | Small line                                                                                                                                                    | Where the file differs                                                      |
| --------------------- | -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Open the full guide   | "Open the full guide" (file; leads to `/tools/targets`)                          | "BMR, TDEE, goals, macros, fiber, and safety floors, live from the engine." (shipped, the targets guide's link on today's Tools screen, `tools/index.tsx:11`) | The file's small line is "Every formula, with the workspace's own figures." |
| How meals are planned | "How meals are planned" (shipped, `tools/index.tsx:15`; leads to `/tools/meals`) | "Breakfast allowlist, lunch/dinner patterns, snacks, and prep defaults." (shipped, `tools/index.tsx:16`)                                                      | The file's small line is "Opens in the meal planner."                       |

- The group heading "How targets are calculated" is the shipped link's title (`tools/index.tsx:10`); the guide screen itself is titled "How targets work" (`nutrition-criteria/index.tsx:28`).
- The shipped step bodies keep phrasing the S10 spec asks the guides to drop ("+", "hard min", "live from the engine"; spec, Guides 4). Rewriting them in plain words is a change to nutrition text and is not done here (open point 1).
- The shipped guide has text for all five steps; it has none for BMI (open point 2).

### 5.13 Where things lead

"Account" in the units line to Account; "Open the full guide" to `/tools/targets`; "How meals are planned" to `/tools/meals`; the dock or sidebar items to their screens. The file shows stand-ins for all of them (not the design). The two guide screens are not designed here (11).

## 6. States

| #   | State                                                                | What shows                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| --- | -------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Loading                                                              | The real layout with every block breathing in its own box (shared 9.8): the field wells (radius 16), the choices (radius 17), the hero's number and lines, the side, the value lines, the sliders, the ends, the helper; radius 8 elsewhere, `field`, opacity 1 to .35 over 1.3 s, alternating. The plate at opacity .4 with no input; the inputs and the results take no input; "Show the working" hidden. `aria-busy` on the deck. No box moves when the numbers arrive (designer: 16 boxes compared at 390 and 1440, none moved). The file's load lasts 700 ms                                                                                          |
| 2   | Default                                                              | 3.1, 3.2 (TDEE with the shipped starting values)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| 3   | Error (the units or the pace settings did not arrive)                | The plate and the results pane are hidden; the inputs pane holds the in-flow empty note (shared 9.27): the `alert` disc, "Can't load the calculators", "Your units and pace settings didn't arrive. Check your connection, then try again.", "Try again" (`btn2`), which loads again. The calculators are blocked, with no silent fall-back to kg, cm and the engine's paces (v1 choice 3, kept by O284). Measured at 390x844: inputs pane 16, 64, 358 × 296; note 28, 76, 334 × 272; button 135.4, 276, 119.3 × 48. At 1440x1000: pane 248, 128, 584 × 296; button 480.4, 340                                                                             |
| 4   | Offline                                                              | The status toast (shared 9.62; owner, 2026-12-25, O769) replaces the offline pill under the head, so the deck no longer moves. Its words are the fixed ones (owner, 2026-12-25, O772): "Offline." and "Last updated {time}.". The sentence drawn for the pill, "The calculators still work.", is replaced by O772 and goes. Nothing is switched off: nothing here needs the server once loaded. Said politely: the toast's words and, back, "Back online." (not after the coach closed the toast, shared 9.62) Until the toast is built, the live pill still says "Offline. The calculators still work."; that is what is live until then, not the design. |
| 5   | Empty (a cleared calculator)                                         | 5.3's dashes and reasons; the Goal part waits (shared 9.42, "no body details yet")                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| 6   | Invalid                                                              | A red edge on each bad well and one line under the group naming them (5.5)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| 7   | Pace: suggested, custom, beyond Aggressive, below the floor          | Shared 9.42; the last two also in the hero (5.3)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| 8   | Goal: Lose fat, Recomp, Maintain, Gain                               | The calorie slider's range, stops and filled part change with the goal (shared 9.42), as shipped                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| 9   | Units: kg and cm; lb and ft, in                                      | From the coach's preferences; ft and in share one well (3.5)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| 10  | BMI: underweight, normal, overweight, obese                          | The word and its icon (5.3), the marker on the scale (9.38), the current row in the working                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| 11  | Macro split: three presets                                           | The bar's three parts resize (9.39)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| 12  | Long text and large numbers                                          | 5.3                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| 13  | The working open (phone)                                             | 9.34's fold; BMR and TDEE beside the target fade out (they are in the fold). Measured at 390x844: the pane 358 × 264, the fold 36, 213, 330 × 167, rows 52, 53, 53 tall                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| 14  | Pinned (phone)                                                       | The results pane at the top with the pinned fill (9.34)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| 15  | Guides: closed, a step open, arrived by a deep link, loading, failed | 5.11                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| 16  | Reduced motion; dark theme                                           | 7.8; the shared dark tokens                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |

**Working, done, failed:** the screen has no action that waits on the server, so these exist only for the load: working is state 1, done is the entrance, failed is state 3. No save, send or export exists (designer's notes).

**Not drawn:** offline with nothing loaded (open point 7); the guides panel over the phone's soft keyboard and on a screen under 640 px tall (open point 4).

## 7. Motion, moment by moment

Values at normal speed (`k = 1`). Shared springs and easings: shared 10; Tools' own moments are listed with their values in shared 10.14 and ordered here.

### 7.1 Entrance, and arriving from another dock item

1. Loading (state 1). Controls jump to place on first layout (no transition); transitions return on the next frame.
2. On data, the deck's visible blocks (the plate, the results pane, the inputs pane) rise from `translateY(12px)` and opacity 0 on the layout spring (492 ms), 40 ms apart, one Web Animation each (shared 10.11 "rise").
3. On the first load only, the dock comes in 120 ms after (shared 9.3); on desktop the sidebar and the brand come in from 24 px to the left (shared 9.33).

Arriving from another dock item: the dock's thumb slides to Tools (390 ms, control spring curve) and the blocks rise as in step 2.

### 7.2 Press

Shared 9.2 on every control (scale .96 in 80 ms `ease-out`, back over 420 ms on the control spring curve).

### 7.3 Changing calculator

The plate's thumb slides (control spring); the inputs pane and the results pane each take their new height on the layout spring (clipped while they move); the inputs pane's new wells rise 12 px, 28 ms apart, on the layout spring; the hero fades in from 6 px below over 240 ms (`cubic-bezier(.22,1,.36,1)`); the working fades in over 240 ms.

### 7.4 A number changes

It rolls (shared 10.4): down when it falls, up when it rises. While a slider is dragged it cuts. When a line wraps or leaves and the results pane's height changes, the pane takes its new height on the layout spring.

### 7.5 The sliders and choices

A goal or pace choice: the thumb slides (390 ms, control spring curve) and the calorie slider's knob and filled part glide to the new stop (390 ms, control spring curve). The knob grows to 1.14 while held. A custom target: the pace thumb fades out over 240 ms. Values in shared 9.35 and 9.42.

### 7.6 Warnings and errors

A warning arrives: the helper line opens on the layout spring (height from 0, with its opacity); the hero's icon pops once (1.16 at 35% over 420 ms on the control spring curve). The group's error line opens the same way.

### 7.7 The results pane, the BMI marker, the macro bar, the guides

The working opens or closes: shared 9.34. Pinned: the fill and shadow over 240 ms (9.34). The BMI marker glides (390 ms, control spring curve) and the category rolls (9.38). The macro bar's parts resize on the layout spring (9.39). The guides panel in and out: the sheet's (9.6). A step opens or closes: shared 9.40; opening one closes the open one in the same motion.

### 7.8 Reduced motion

Shared 10.6: no rise, no slide, no glide, no grow, no pop, no fold, no turn; fades last 120 ms; numbers cut; a press dims to .8. The guides panel fades as one (the file sets `transition: none` on everything inside it, then fades the accordion's bodies and chevrons over 120 ms), so no chain of nested fades runs on after it closes (a fault the designer found and fixed in v2). After every moment nothing is left hidden, moved or still running (designer's notes, checked by script).

### 7.9 Haptics

None on this screen (shared 10.7 lists none for Tools); nothing on the web.

### 7.10 Slow motion

The file's 5x control multiplies every duration and delay. A judging tool only.

## 8. Interactions and keys

### 8.1 Pointer and touch

| Gesture     | Where                         | Result                                                                 |
| ----------- | ----------------------------- | ---------------------------------------------------------------------- |
| Tap / click | A plate button                | Changes calculator (7.3)                                               |
| Tap / click | "Show the working" (phone)    | Opens or closes the fold                                               |
| Type        | A field                       | The numbers are worked out again at once                               |
| Tap / click | A choice                      | Changes the value (5.5 to 5.8)                                         |
| Drag        | A slider                      | Moves the knob; vertical drags scroll the page (`touch-action: pan-y`) |
| Tap / click | "Account" in the units line   | Opens Account                                                          |
| Tap / click | The help button               | Opens the guides panel                                                 |
| Tap / click | A step header                 | Opens it, closing the open one; on the open one, closes it             |
| Tap / click | A link row in the panel       | Closes the panel and opens its screen                                  |
| Tap / click | The scrim or the close button | Closes the panel                                                       |
| Hover       | A step header, a link row     | `hover` fill (pointer devices)                                         |
| Tap / click | Dock item                     | Another screen; Tools on Tools does nothing                            |

### 8.2 Keyboard

| Key                                     | Result                                                                             |
| --------------------------------------- | ---------------------------------------------------------------------------------- |
| Tab / Shift-Tab                         | Normal order (9.3); inside the panel Tab and Shift-Tab stay in the panel, wrapping |
| Enter or Space on a plate button        | Changes calculator; focus stays on the button                                      |
| Left / Right on the activity slider     | One stop (the native range input, step 1)                                          |
| Arrow keys on the calorie slider        | 10 kcal (Left and Down less, Right and Up more)                                    |
| Page Up / Page Down on it               | 100 kcal                                                                           |
| Home / End on a slider                  | The range's ends (the native range input)                                          |
| Enter or Space on a step header         | Opens or closes it                                                                 |
| Up / Down / Home / End on a step header | The previous, next, first or last header, wrapping                                 |
| Escape                                  | Closes the panel; focus returns to the help button                                 |

### 8.3 Deep links

Other screens (the goal form, intake, the plan editor) open the guides on a step (S10 spec, Guides 3 and 5; the S09 hand-off). The file's step keys are `vitals`, `bmr`, `tdee`, `goal`, `macros`: the panel opens with that step open and focus on its header. The address form of a deep link (a query or a hash on `/tools`, or the explainer's export opened in another screen's side sheet) and the step anchors' final names are not specified in the prototype (open point 8). "Open the full guide" still leads to `/tools/targets` for the long form.

### 8.4 The page address

Web `/tools` (the URL stays). Opening the panel does not change the address in the file.

## 9. Accessibility

### 9.1 Names

| Element              | Name or role                                                                                                           |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Column               | `main`, labelled by the title                                                                                          |
| Status toast         | shared 9.62                                                                                                            |
| Plate                | `group` "Calculator"; buttons `aria-pressed`                                                                           |
| Results pane         | `section` named "Result" (a hidden heading)                                                                            |
| "Show the working"   | "Show the working" / "Hide the working", `aria-expanded`, `aria-controls` the fold                                     |
| Side (BMR, TDEE)     | a description list (`dl`)                                                                                              |
| BMI scale, macro bar | hidden from assistive technology (the number and the category say it)                                                  |
| Wells                | `section`, labelled by the heading                                                                                     |
| Fields               | labelled by their label with the unit in words (9.36); `aria-invalid` when marked; described by the group's error line |
| Error line           | `role="alert"`                                                                                                         |
| Choices              | `group` named "Sex", "Goal", "Pace", "Macro split"; buttons `aria-pressed`                                             |
| Sliders              | native range inputs named "Activity level" and "Calorie target", with `aria-valuetext` (5.6, shared 9.42)              |
| Help button          | "Guides", `aria-haspopup="dialog"`, `aria-expanded`                                                                    |
| Panel                | `dialog`, `aria-modal`, labelled by "Guides"; the page behind `inert`                                                  |
| Close button         | "Close guides"                                                                                                         |
| Step header          | a `button` inside a heading (level 4), `aria-expanded`, `aria-controls` its body                                       |
| Step body            | `region`, labelled by its header                                                                                       |
| Dock                 | shared 9.3                                                                                                             |

### 9.2 Announcements (polite)

Once the numbers have been still for 700 ms: "Target {n} kcal a day. BMR {n}, TDEE {n}." plus the warning's sentence when there is one; "No target yet. Enter weight, height and age."; "BMI {n}, {category in lower case}."; "No BMI yet. Enter weight and height."; "Protein {n} grams, fat {n} grams, carbs {n} grams."; "No grams yet. Enter the daily calories." Also the status toast's words (shared 9.62); "Back online." (not after the coach closed the toast, shared 9.62)

### 9.3 Focus order

Phone: the help button; the plate; "Show the working"; the fields; Sex; "Account"; the activity slider; the goal and pace choices; the calorie slider; then the dock. Desktop: the sidebar first (shared 9.33), then the help button and the same order (the working has no button). In the panel, in the markup's order: the close button, the step headers, "Open the full guide", "How meals are planned" (Tab wraps; focus starts on the open step's header, 5.11). Focus rings: shared 12; plate and choice buttons −2 px; a field's ring on its well (9.11); a slider's on its knob (+3 px, 9.35); step headers and link rows −2 px; `btn2` in `on-lens` at −4 px.

### 9.4 Contrast

Measured by the designer on real pixels (text hidden, its colour against the worst pixel behind it) at the app's glass values (O265):

| Where                                                                                            | Lowest                    |
| ------------------------------------------------------------------------------------------------ | ------------------------- |
| v1, 4,144 text boxes at 390, 1024, 1280 and 1440, both themes, 05:00, 13:00 and 20:00, 15 states | 5.09:1 light, 5.56:1 dark |
| v2, 3,786 text boxes at 390, 1024, 1280 and 1440, both themes, three times of day                | 5.17:1 light, 7.63:1 dark |
| v2, the guides panel with only its own text hidden (the page behind showing through), 722 boxes  | 5.09:1 light, 9.51:1 dark |

No pair under 4.5:1. Not in the count: text at 40% (the waiting pace controls) and the loading blocks; disabled controls are exempt. Dark content showing through the phone dock: left, judged by eye (O286).

### 9.5 Other

Touch areas: plate buttons 44; choice buttons 44 with their overhang; sliders 44 tall; "Show the working", the help button and the close button 44; "Account" 44 with its overhang; step headers and link rows 52 and up; "Try again" 48. Every slider has the keyboard as the other way. State is words with an icon, never colour alone (the BMI category, the warnings).

## 10. Data mapping and API changes

Rule (O178): only what the database already holds; an API may change or be added; no new table or column.

### 10.1 Element to source

| Element                                                                       | Source                                                                                                                                                                                   |
| ----------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Weight and height units                                                       | `GET /v1/me` `unitPrefs` (the coach's, else the workspace's), `unitPrefsFrom`                                                                                                            |
| The three paces' weekly change                                                | `GET /v1/config` `nutrition.weeklyDeltaKg` when the workspace sets it, else the engine's fractions                                                                                       |
| BMR, TDEE, the target, the slider's range, stops, floor, value line, warnings | `packages/core` on the device (`bmr`, `tdee`, `paceSliderBounds`, `recommendedKcalForPace`, `resolvePaceEnergy`, `calorieFloor`), through `buildPaceControlView` (`lib/pace-control.ts`) |
| "Mifflin–St Jeor", "BMR × 1.55"                                               | the engine's formula and the chosen multiplier                                                                                                                                           |
| BMI and its category                                                          | the shipped calculation and cut points (`tools-bmi.tsx`)                                                                                                                                 |
| Macro presets and grams                                                       | the shipped presets (`tools-macro-split.tsx`) and `KCAL_PER_G`                                                                                                                           |
| The guide's steps                                                             | the shipped guide's code (`nutrition-criteria/overview-panel.tsx`), 5.12                                                                                                                 |
| The two guide screens                                                         | existing routes `/tools/targets`, `/tools/meals`                                                                                                                                         |
| Inbox count on the dock                                                       | `Pulse.unreadCount` (shared 9.3)                                                                                                                                                         |

### 10.2 Changes needed

None. No API, contract or database change.

## 11. What was left out, and why

| Left out                                                       | Why                                                                                                                                                                                                         |
| -------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| "Use for a client…" (fill from a client, save to one)          | The S10 spec puts it in future work                                                                                                                                                                         |
| Saved or recent calculations                                   | Needs a new table (O178)                                                                                                                                                                                    |
| Copy or share a result                                         | Not in the shipped screen or the spec                                                                                                                                                                       |
| A sentence describing each activity level                      | No such words exist in the code; only the names and multipliers do                                                                                                                                          |
| Carrying the TDEE target into the macro split                  | Not shipped                                                                                                                                                                                                 |
| Body fat (the engine's Katch–McArdle branch)                   | The shipped calculator does not ask for it                                                                                                                                                                  |
| A fourth tab "Guides" (option A in the file)                   | O287                                                                                                                                                                                                        |
| The results as a bar at the bottom of the phone (the S10 spec) | O285                                                                                                                                                                                                        |
| The two guide screens (`/tools/targets`, `/tools/meals`)       | "How targets are calculated" needs its own prototype next (an article with anchors, also shown in other screens' side sheets); "How meals are planned" belongs to the meal planner track (designer's notes) |

## 12. His words, and the rulings this design records

- v1: "Guides section should be somewhere else. as a new tab beside TDEE, BMI, Macro Split? or an icon button with help icon that opens up a side panel with guides as accordions? btw, i like the "Goal" component design; can probably re-use it in client intake?" (O284). The coordinator's reading, not his words: v1's other choices stand as drawn (activity as a five-stop slider, a failed load blocks with a retry, the chooser's words, no asterisk, a link to Account for the units, the line under the desktop title); the Goal part is a shared part for intake (shared 9.42).
- Where the result sits on the phone: "Pinned at the top (Recommended)" (O285).
- Dark content under the phone dock: "Leave it, judge by eye" (O286).
- v2's two guide ideas: "Help button with a panel (Recommended)" (O287).
- The rest of the design: "Approve (Recommended)" (O288).
- The accordion: "One at a time (Recommended)" (O289).

Rulings this design also follows: O178, O182, O184, O200, O265 (glass), O281 to O283 (the desktop shell).

## 13. Acceptance

Layout and type match the prototype, with "Guides" at B, to the pixel on each platform at 390x844 and 1440x1000 (and 1100x760 for the compact desktop, 360x780 for the wrapped fields), in every state of section 6, light and dark, with the file's glass at the app's values; the guide's words and every number are the build's own (5.12, the header), so text boxes holding them are compared by their rules, not their contents. Motion matches the values here and recorded clips of the prototype (the entrance, a calculator change, a goal and a pace change, a warning arriving, the working opening, pinning, a step opening and replacing another, the panel opening and closing) judged frame by frame in its 5x slow motion. Glass is judged by eye per platform (ADR-0022, O272, O286). Android below 12 gets solid surfaces. The calculators' existing tests pass unchanged, so the numbers are unchanged (S10 spec).

## 14. Notes on the file

### 14.1 Where the designers' notes and the file disagree

The file wins (with B set):

- v2's notes say the panel is 372 wide on desktop "24 from the top, right and bottom"; so is the file, at every desktop width, including 1024 to 1279, where shared 9.6 gives 300 (open point 5).
- v2's notes describe the round help button as "far glass, a 20 px icon, to be matched to shared 9.21 when built"; shared 9.21's round header button is a 28 px seat with a 16 px icon. Both are written in shared 9.41; the choice is open point 9.
- The v1 notes say the result's content is 960 px at most with "results on the right (360 px; 320 under 1280)"; the file agrees, and puts a 16 px gap between the columns at every width, where shared 9.33 says 24 from 1440 (open point 6).

### 14.2 Behaviours of the file to know before building

- The file opens with option A; B must be set (header).
- The file's maths is a stand-in (header). Its custom-target helper names the Standard stop as "suggested" ("Custom target · suggested is {Standard's kcal} kcal."); the shipped helper names `suggestedValue`, and the build uses the shipped one.
- The file's guide paragraphs are not the shipped guide's (5.12).
- The guides panel's error state appears whenever the screen's load has failed; "Try again" in it reloads the screen's data.
- The live region waits 700 ms after the last change before it speaks.

### 14.3 Prototype defects not to copy

- The prototype's maths, including the simplified safe-band clamp (header).
- The prototype's step paragraphs and small lines where 5.12 replaces them.
- Option A's fourth tab and its Guides pane.

## 15. React Native equivalents, in one place

The column: a `ScrollView` with the results pane as a sticky header (`stickyHeaderIndices`) on the phone and its pinned fill from the scroll offset on the UI thread (`useAnimatedScrollHandler`); on desktop two columns in a row. The rise `entering` with `withDelay(i × 40, withSpring({stiffness: 260, damping: 28}))`; the panes' new heights an animated height on the layout spring from `onLayout`. Choices and the plate as shared 9.1. The sliders: a custom track with a Gesture Handler `Pan` on the knob and an accessible `adjustable` role (`accessibilityActions` increment and decrement, `accessibilityValue` with the value text), since a native slider would not match this look (open point 10). Rolling numbers two stacked `Animated.Text`. The fold and the accordion bodies an animated height on the layout spring; the chevrons `withSpring` rotation. The panel: the shared sheet (9.6). Reduced motion `useReducedMotion()`. Web-only techniques and their stand-ins: `backdrop-filter` → expo-blur `BlurView`; `color-mix` → pre-mixed constants; `linear()` → a real spring; `inert` → `importantForAccessibility` and `pointerEvents`; `position: sticky` → `stickyHeaderIndices`; `grid-template-rows: 0fr → 1fr` → a measured animated height.

## 16. Open points

For the owner or a designer. Each gives the prototype's current choice.

1. **Plain words in the guide.** The shipped step bodies keep the phrasing the S10 spec asks the guides to drop ("goal + named pace (clamped)", "hard min 800", "live from the engine"). The build uses them verbatim (5.12). Rewriting them changes nutrition text and needs the owner's word, and the same change on `/tools/targets` so the two never differ. The file's own paragraphs are not a candidate (5.12 lists their gaps). The step 1 small line leaves out the optional body-fat %.
2. **BMI help.** The shipped guide has no BMI step, so on BMI the panel opens with every step closed. Whether BMI gets a step or a line of help is not specified; no words exist for it in the shipped guide.
3. **The guides' failed state.** The file shows "Can't load the guides" when the screen's load failed. The steps' words ship with the app; only the workspace's paces (`goals-panel.tsx`) come from the server. Whether the panel can fail at all, or shows the steps with a note, is not specified.
4. **Short phones and the soft keyboard.** The pinned results pane with the working open (264 tall at 390) on a short phone, the pane while the soft keyboard is open, and the panel on a screen under 640 px tall were not checked (designer's notes).
5. **The panel's width from 1024 to 1279.** The file draws it 372 wide; shared 9.6 gives 300 there. Which one Tools takes is not specified.
6. **The desktop gap at 1440 and up.** The file keeps 16 px between the inputs and the results; shared 9.33's gutter is 24 from 1440.
7. **Offline with nothing loaded.** Not drawn (as Account and the Inbox).
8. **Deep-link addresses.** The file's step keys (`vitals`, `bmr`, `tdee`, `goal`, `macros`) are a proposed default; how another screen addresses a step, and whether the panel and the explainer's side sheet (S09 hand-off) are one part, are not specified.
9. **The help button's look.** The file's round button (44 px far glass, a 20 px icon, shared 9.41) or shared 9.21's round header button (a 28 px seat, a 16 px icon). Not specified.
10. **Native sliders.** A touch drag on the sliders was not checked by the designer (only the keyboard and scripted values), nor the native range input's thumb mapping in Safari and Firefox; on iPhone and Android the slider is a custom control (15).
11. **A workspace's own paces.** The file draws only the engine's fractions; a workspace that sets `nutrition.weeklyDeltaKg` was not drawn.

**Not checked by anyone:** a real phone or tablet; Safari and Firefox; a screen reader's speech; safe areas; 200% zoom and system text size; the native side; contrast with the tuner off the owner's values, at 1920, and at solid surfaces; the open step's height with the shipped words (5.11).

**Truth check:** the docs writer compared a sample of values with the file line by line at the commit that added this doc: the plate's padding, radius and button sizes; the results pane's radius, padding and the pinned threshold; the fold's timings; the slider's rail, knob, ticks and floor tick; the 10 and 100 kcal key steps; the BMI bands, cut points and marker; the macro bar's height, gap and shares; the accordion's header, body and one-open rule; the panel's header and rows; the error and offline sentences; the desktop columns (360, 320 under 1280) and the 960 maximum.
