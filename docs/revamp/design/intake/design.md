# New client intake (S08): Glass Deck design

**The prototype wins.** [`prototype.html`](prototype.html) in this folder is the approved design, a byte-for-byte copy of the approved file (sha256 `3777681d324440bc9e8bef20474cf16dc5e3fe9e5dddcb35c0ad4bba11098bff`; the same file is [`../../screens/intake.html`](../../screens/intake.html)). Where this text and the file disagree, the file wins, except for three things where this text wins: the numbers (every energy figure, weekly change, warning and protein target is `packages/core`'s, below), the words the shipped code already has (5.9, 5.10), and the prototype defects listed in 14.2.

**The proto controls are not the design.** The dashed "proto" pill and its panel (theme, replay entrance, loading, can't load, the form states, the goal and safety states, the draft states, the create states, slow motion, reduced motion, reset, time of day) and the dashed "glass" pill (the glass tuner, which keeps its setting in the browser under `glass-tuning-intake-v1`) only exist to judge the prototype. The stand-in screens (Clients with its "New client" button, the client page with "Start another intake"), the file's timers (500 and 700 ms to load, 700 ms then 600 ms to save a draft, 900 ms then 520 ms to create, 4 s for the toast), its demo client (Sara Ahmed) and its table of numbers are not the design either.

- **State:** approved 2026-12-20 by the owner: "Approve and merge (Recommended)", pull request 556. The direction is his pick from six moving prototypes: "F: the working, shown" (O426). His answers to the mock's fourteen questions are part of it (O432 to O441) and are written beside the values they set.
- **Built:** nothing yet. The shipped intake is the eight-step screen of section 2.
- **Shared parts:** colour (with `veil`, `bar` and `g2f`), sky, glass at the values that ship (4.2), type, spacing, radii, icons, the segmented control's thumb rules (9.1), buttons and press (9.2), the dock (9.3), the sheet (9.6), the empty note in the flow (9.7, 9.27), skeletons (9.8), the form panel and its resize rule (9.10), the field well, its required mark and its error (9.11), the primary while it waits and on success (9.14), the section control in a pane (9.23), the well heading (9.27), the desktop shell (9.33), the results pane that pins and its fold (9.34), the labelled slider (9.35), the unit in a field well's label row (9.36), the accordion (9.40), the help button's look (9.41, for the round Close button), the Goal part (9.42), the scroller that reaches into the gutters (9.43), the action bar (9.44), the adherence stops (9.45, used here for activity), the multi-line well (9.46), the alert well (9.50), the confirm dialog (9.54), and the motion system (10.1 to 10.8). This doc states only what is the intake's own.
- **Parts the intake adds** (5.3 to 5.16): the step control, the save state, the working's lines, the choice with nothing chosen, the switch row, the chips, the safety banner, the "Hold at" chip, the signature pad, the path chart, the resumed note, the toast. They stay in this doc until a second screen uses one (design README, section 5); then they move to the shared doc.
- **How values were found:** read from the file's CSS and JavaScript. "Measured" means read from the file's layout in headless Chromium (Playwright) at the stated size, after the fonts had loaded, with no safe areas, on 2026-12-20 by the designer who drew the file, with the file's demo data and the states driven through the file's own scripted hooks. "Computed" means worked out from the file's own CSS or script. "Shipped" means read from the code on `main`. Anything the file does not give says "not specified in the prototype" and is listed under [Open points](#16-open-points).
- **Superseded:** the S08 spec's layout ([`../../screens/s08-intake.md`](../../screens/s08-intake.md)) where it conflicts with this file and the rulings: no left step rail (the five names sit under the title, 5.3; O411's "too many columns"), and the right "live preview" is the working (5.5). The spec's routes, owned paths, dependencies and tests stay the record; its Drafts, WhatsApp and date-of-birth lines are corrected in the same pull request as this doc.
- **Glass.** The file opens with its tuner at the owner's values, opacity x0.50, blur x0.25, saturation x1.00 (O265), which are the app's own values (shared 4.2).
- **Desktop shell.** From 1024 px the intake stands in the sidebar shell (shared 9.33, O281 to O283): the sidebar with words (Clients current), the brand, content from x 248, the 48/52 title, open sky past the content's largest width (1040).

**Six rules the build must keep:**

1. **Five steps, one at a time, in this order:** Client, Body and activity, Goal and safety, Diet, Review and sign. The draft's `step` is 1 to 5 (`IntakeDraftInput.step`).
2. **Every figure is `packages/core`'s.** The working's seven lines, the Goal part's range, stops, floor and words, the warnings and the goal date come from the shipped preview and pace code (`buildOnboardingPreview`, `buildPaceControlView`, `computeTargets`), run on what the coach has entered. The device computes only: the difference of two of those figures (the activity line, the goal's line), the kilograms between the weight and the target weight, and the coach's display units. The prototype's figures (1,490, 2,049, 1,639, 172 g, 28 Jun 2027) are the shipped code's output for its one demo body and stand in for the live values.
3. **Nothing is preset.** Sex, activity and goal start with nothing chosen and are required (the shipped `INITIAL_DRAFT` presets them to M, 1.55 and LOSE; the build removes those). The one default offered is the "Hold at" chip (5.11, O440), which the coach presses.
4. **Date of birth is required in step 1** (O432). No age is ever assumed: without a date of birth the working shows no figure.
5. **The signature is required** at step 5 and is never stored in a draft; a resumed draft is signed again (O438).
6. **The primary action is always in view, and never a lone grid row** (shared 9.44, O296). "Continue", "Back to review" and "Create client" are the screen's one solid lens primary (O292). It is never disabled.

## 1. Purpose

Capture a new client in five steps without losing work, show the coach why the daily target is what it is while the answers arrive, show the safety picture as values cross a line, and end on a review the client reads and signs.

## 2. The real flow today (code on `main`)

- **The shipped screen:** `packages/app/src/features/client-onboarding/` (`index.tsx`, the `step-*.tsx` files, `use-onboarding-draft.ts`), routes `apps/web/app/(coach)/clients/new/page.tsx` and native `clients/new`. Eight steps (`STEP_META`: Identity, Height, Contact, Body, Goal, Medical, Diet, Review) with a progress bar, in the old shell. `validate-step.ts` holds the rules; `onboarding-preview.ts` builds the preview; `step-goal.tsx` draws the shipped `GoalFields` and `PaceField`; `step-diet.tsx` draws `DietaryChips` and `PlanFoodPicker`; `signature-surface*.ts(x)` capture the signature.
- **What it reads and writes:** drafts through `GET`, `POST`, `PUT`, `DELETE /v1/intake-drafts` (`apps/api/src/routes/intake-drafts.ts`; a coach's own drafts, removed on create or after 30 days, O7); the create through the onboarding route with `draftId`, which removes the draft; `GET /v1/config` for the pace table; `GET /v1/me` for the coach's units and default country.
- **What must keep working:** every field the shipped steps send (section 10); the phone's E.164 parsing with the workspace's default country (`resolvePhoneE164`); the height in cm or feet and inches (`resolveHeightCm`, `heightDisplayUnit`); the pace control's range, stops, floor, labels and helper words (`buildPaceControlView`); the dietary codes; the signature surface on web and native; the hand-off to the client page with the toast (screens README, hand-offs).

## 3. Layout

### 3.1 Phone, designed at 390x844

The page is the shared phone column (max width 520, 16 px gutters, 12 px under the top safe area), in the scroller that reaches into the gutters (shared 9.43). The dock is hidden while the form is open and the action bar takes its place (shared 9.44, O295).

Measured, step 2 with the demo client, light theme:

| Part                         | x     | y   | w     | h   | Notes                                                                                                    |
| ---------------------------- | ----- | --- | ----- | --- | -------------------------------------------------------------------------------------------------------- |
| Head                         | 16    | 12  | 358   | 52  | flex, items centred, gap 8                                                                               |
| Close button                 | 16    | 16  | 44    | 44  | first in the head                                                                                        |
| Title "New client"           | 68    | 24  | 237.8 | 28  | 24/28 (shared 5), takes the free width                                                                   |
| Save state                   | 313.8 | 16  | 60.3  | 44  | last in the head; width follows its words                                                                |
| Line under the title         | 16    | 64  | 358   | 24  | "Step 2 of 5 · Body and activity"                                                                        |
| The working (pane)           | 16    | 100 | 358   | 101 | pinned: `position: sticky; top: 0`; 89 tall while it holds only its sentence                             |
| The working's figure         | 36    | 129 | 282   | 32  | 28/32                                                                                                    |
| "Show the working"           | 322   | 119 | 44    | 44  |                                                                                                          |
| Form pane                    | 16    | 213 | 358   | 376 | 12 under the working; height by content                                                                  |
| A field well in a row of two | 44    | 289 | 147   | 56  |                                                                                                          |
| Unit switch                  | 260   | 239 | 94    | 40  | in the well's heading row                                                                                |
| "Add measurements" header    | 36    | 351 | 318   | 52  | shared 9.40                                                                                              |
| Activity stops               | 44    | 481 | 302   | 44  | shared 9.45                                                                                              |
| Action bar                   | 16    | 601 | 358   | 64  | 12 under the pane; sticky at `safe-b + 12` from the bottom (756 when the pane is taller than the window) |
| Back                         | 24    | 609 | 74.7  | 48  |                                                                                                          |
| Continue                     | 106.7 | 609 | 259.3 | 48  | on step 1, alone: 24, 342 wide                                                                           |

Other measured boxes at 390: a full-width field well 44, 302 × 56; the goal choice 44, 302 × 40 with buttons 74 × 34; the slider 302 × 44; a banner 334 wide, 104 tall on three lines; a switch row 302 × 52 with its track 48 × 28; a chip 44 tall; a review row 302 × 36; an Edit button 44 × 44; the path chart 302 × 96; the signature pad 302 × 160; the resumed note 358 × 44 on two lines (it pushes the working to y 156); the working open 358 × 443 (its lines 318 × 48, a total's line 49); the error summary 334 × 84; the dialog 16, 325, 358 × 194; the sheet 8, 544, 374 × 292 with rows 326 × 52; the toast 196.4 × 48 at y 700, centred.

### 3.2 Desktop, designed at 1440x1000: the sidebar shell

Content starts at x 248 and stops at 1288 (largest width 1040); past it is open sky (O283, O441). Two columns: the form (`minmax(0, 1fr)`) and the working (360), gap 16, both starting at the same top; the action bar is a block after the form, inside the form's column (shared 9.44).

Measured, step 2 with the demo client, light theme:

| Part                         | x      | y   | w     | h   | Notes                                                                                 |
| ---------------------------- | ------ | --- | ----- | --- | ------------------------------------------------------------------------------------- |
| Head                         | 248    | 24  | 1040  | 52  | `max-width: 1040px`, gap 12                                                           |
| Title                        | 248    | 24  | 231.8 | 52  | 48/52 (shared 9.33)                                                                   |
| Save state                   | 1168.8 | 28  | 63.2  | 44  | pushed right (`margin-left: auto`), 14 px                                             |
| Close button                 | 1244   | 28  | 44    | 44  | last (`order: 9`), right edge on the content's                                        |
| Line under the title         | 248    | 76  | 1176  | 24  | empty on desktop: the step control says the step (5.3)                                |
| Step control                 | 248    | 112 | 323.2 | 42  | 12 under the title's line                                                             |
| A step's button              | 380.1  | 115 | 57.5  | 36  | width by its word                                                                     |
| Form pane                    | 248    | 170 | 664   | 390 | 16 under the step control                                                             |
| A field well in a row of two | 276    | 248 | 300   | 56  |                                                                                       |
| The working (pane)           | 928    | 170 | 360   | 487 | `position: sticky; top: 0`, padding 24                                                |
| The working's figure         | 952    | 211 | 312   | 44  | 40/44                                                                                 |
| A line of the working        | 952    | 291 | 312   | 48  | a total's line 49                                                                     |
| Action bar                   | 248    | 572 | 664   | 72  | 12 under the pane; sticky at the bottom (912 when the pane is taller than the window) |
| Back                         | 256    | 580 | 90.7  | 56  |                                                                                       |
| Continue                     | 604    | 580 | 300   | 56  | `flex: 0 1 300px`, pushed right                                                       |

Other measured boxes at 1440: a full-width field well 276, 608 × 56; the goal choice 608 × 40 with buttons 150.5 × 34; a banner 640 × 64; a switch row 608 × 52; the review's chart 608 × 96; the signature pad 608 × 160; the resumed note 485.5 × 24 at y 108 (it pushes the panes to y 204); the dialog 540, 403, 360 × 194; the sheet 1044, 24, 372 × 952; the toast 196.4 × 48 at 669.8, 920; the error summary 640 × 64.

### 3.3 Compact desktop, 1024 to 1279 (measured at 1100x760)

The same two columns; the working is 320 wide (shared check-in rule: `grid-template-columns: minmax(0, 1fr) 320px` under 1280). Measured: head 248, 24, 836 × 52; form pane 248, 170, 500 wide; the working 764, 170, 320 wide; field wells in a row of two 218 wide; action bar 248, 500 × 72 with Continue 300 wide. No sideways scroll, the action bar in view and no clipped label at 1024x768, 1100x760 and 1280x800 (checked).

### 3.4 768 to 1023

The phone layout at 520 wide, centred (shared 11). Nothing of its own.

### 3.5 Under 360

The shared under-360 rules (section control at 12 px, the bar's quiet button at `0 14px`). The intake adds one: a chip's padding drops to `0 10px`. Checked at 340x700: no sideways scroll, the action bar in view, no clipped label; the Goal part's value line wraps to two lines there, as Tools' does. 320 px was not checked (open point 9).

### 3.6 Fit and overflow

- The column scrolls in the shared scroller; nothing else scrolls. The working on desktop stays in view while the form scrolls; if the working is taller than the window (it is 585 at most with three safety lines; a window under about 780 tall), its foot is reached only at the end of the page, as the check-in's side pane. Not specified further (open point 10).
- On the phone the working pinned and folded is 101 tall and the action bar 64; the form has the rest. Open, the working is 443 tall and is no longer pinned (`position: relative`), so it scrolls with the page.
- A field scrolls clear of the bar when focused (`scroll-margin: 24px 0 100px`, shared 9.44).
- Long names: the name wraps in the review (`overflow-wrap: anywhere`); the field shows an ellipsis (shared 9.11).

### 3.7 z-order

The sky 0; the page 1; the pinned working 6; the action bar 7; the dock or sidebar 20, the brand 21; the sheet's scrim 50 and sheet 51; the dialog's scrim 60 and dialog 61; the toast 70.

## 4. The steps and their fields

Each step's content is a grid with an 8 px gap of wells (shared 9.27: radius 16, padding `12px 16px`, 16 on desktop; a heading of a 14 px icon and 500 12/16 `ink-2`). Inside a well, fields are 8 apart. Required fields carry the red asterisk (shared 9.11).

| Step                | Well (icon, heading)                                                         | Fields, in order                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| ------------------- | ---------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1 Client            | `user`, "Client"                                                             | Full name, required. Sex, required: the label "Sex" (500 12/16 `ink-2`, 6 above the control, 14 under the field before it) and the choice "Female", "Male" (5.6). Date of birth, required (O432): a field well holding a date                                                                                                                                                                                                                                          |
|                     | `chat`, "Contact"                                                            | WhatsApp number, required, placeholder "e.g. 0300 1234567" (there is no "WhatsApp" checkbox: O433). Email                                                                                                                                                                                                                                                                                                                                                              |
| 2 Body and activity | `scale`, "Height and weight"                                                 | The heading row holds the height unit switch, "cm" and "ft, in" (5.6; O441). Then two wells side by side (`flex: 1 1 128px`, gap 8): Height, required, unit "cm", or Height in "ft" and Inches in "in"; Weight, required, in the coach's unit. Then the accordion (shared 9.40), one item: "Add measurements", small line "Waist, chest, hip, arms, thighs", holding seven wells (Waist, Chest, Hip, Left arm, Right arm, Left thigh, Right thigh), each with its unit |
|                     | `pulse`, "Activity", required                                                | The activity stops (5.7)                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| 3 Goal and safety   | `target`, "Goal", required                                                   | The Goal part (5.8): the goal choice, Target weight (required), the "Hold at" chip when it applies (5.11), "Pace", the pace choice, the value line, the calorie slider, its ends, the helper                                                                                                                                                                                                                                                                           |
|                     | (no well)                                                                    | The safety banners (5.10), one under another, 8 apart                                                                                                                                                                                                                                                                                                                                                                                                                  |
|                     | `heart`, "Medical"                                                           | Medical conditions (the multi-line well, shared 9.46, here `min-height: 76px`), placeholder "e.g. hypertension, asthma", helper "One per line, or separated by commas." Then the switch rows (5.9): "Physician clearance required", and, for a female client only, "Currently pregnant"                                                                                                                                                                                |
| 4 Diet              | `alert`, "Severe allergies"                                                  | Chips (5.9): Peanut, Tree Nut, Milk, Egg, Fish, Shellfish, Soy, Wheat Gluten, Sesame. Helper: "A severe allergy keeps those foods out of every plan."                                                                                                                                                                                                                                                                                                                  |
|                     | `food`, "Religious and lifestyle"                                            | Chips: Halal, Vegetarian, Vegan, No Beef                                                                                                                                                                                                                                                                                                                                                                                                                               |
|                     | `heart`, "Preferred foods"                                                   | The foods the coach has added, as pressed chips; adding one uses the shipped food search (open point 3). Helper: "The planner picks these more often."                                                                                                                                                                                                                                                                                                                 |
| 5 Review and sign   | `user` "Client", `scale` "Body and activity", `target` "Goal", `food` "Diet" | Four summary wells (5.12), each with Edit. The Goal well ends with the path chart (5.13). The safety banners sit between Goal and Diet                                                                                                                                                                                                                                                                                                                                 |
|                     | `edit`, "Signature", required                                                | The heading row holds "Clear". The signature pad (5.14)                                                                                                                                                                                                                                                                                                                                                                                                                |

## 5. Parts

### 5.1 The head

Shared head (check-in doc 5.1). The Close button is the round far-glass button of shared 9.41 with the 20 px `x`, named "Close new client". The title is "New client". On the phone the order is Close, title, save state; from 1024 it is title, save state, Close, with the save state pushed right and the head capped at 1040 wide (O441).

### 5.2 The save state (new)

Where a draft's save stands, in the head. `role="status"`.

- Box: flex, items centred, gap 6, `min-height: 44px`, 500 13/20 (14 px from 1024), `ink-sky`, no wrap.
- **Saving:** a 6 px round dot in the text colour that breathes (opacity to .35 and back, .6 s each way, `ease-in-out`), then "Saving…" (read as "Saving the draft…").
- **Saved:** the 16 px `check` (stroke 2.2), then "Saved" (read as "Draft Saved").
- **Not saved:** the text in `flag`: the 16 px `warn`, "Not saved", then a "Retry" button (650, underlined 1 px with 4 px offset, 44 tall, padding `0 4px`). The alert region says "The draft was not saved. Everything you entered is still here."
- **Before the first save:** empty; it takes no room.
- When it saves (O437): on every step change, and when a field is left (`change`); a choice, a switch, a chip or an activity stop saves when pressed. Typing alone does not save.

### 5.3 The step control (new) and the line under the title

- **From 1024:** the section control in a pane (shared 9.23: a `field` track with `inset 0 0 0 1px rule`, padding 3, radius 17, the sliding thumb at radius 14) with five buttons, "Client", "Body", "Goal", "Diet", "Review": `min-height: 36px`, padding `0 14px`, 14 px, gap 6; `inline-flex`, 12 under the title's line. The current step is pressed (the thumb, `ink` at 650). A finished step shows the 14 px `check` (stroke 2.6) before its word. A step not yet reached is at opacity .45, `aria-disabled`, and does nothing. A reached step is a way back (and forward again). Each is named by the step's full name, with ", done" when finished. Measured: 323.2 × 42 at step 1.
- **Under 1024:** no control. The line under the title reads "Step 2 of 5 · Body and activity" (14/20 `ink-sky`, `min-height: 24px`; shared who-line type).
- From 1024 the line under the title is empty and keeps its 24 px.

### 5.4 The form pane

The form panel of shared 9.10: mid glass `g2`, radius 28, padding 12, a grid with an 8 px gap, focusable by script, named by the title. Changing step is the panel's content exchange (7.2).

### 5.5 The working (new)

The calculation behind the daily target, in Tools' results pane (shared 9.34): on the phone pinned at the top with its fold; from 1024 the right column, the fold always open.

**The headline** (the pane's hero): a label 500 12/16 `ink-2`, the figure 650 28/32 display `−.02em` with proportional numerals (40/44 from 1024) and its unit " kcal" (500 14/20 `ink-2`), then a line 14/20 `ink-2`.

| When                                                                             | Label                 | Figure     | Line under it                                                                               |
| -------------------------------------------------------------------------------- | --------------------- | ---------- | ------------------------------------------------------------------------------------------- |
| No figure can be worked (sex, date of birth, height, weight or activity missing) | none                  | none       | "The working fills in as the answers arrive."                                               |
| Body known, no goal                                                              | "To hold this weight" | TDEE       | "A goal turns this into a daily target."                                                    |
| Goal chosen                                                                      | "Daily target"        | the target | "{protein} g protein", then " · {target weight} kg around {goal date}" when there is a date |

**The seven lines.** Under the headline (in the fold on the phone; 12 above from 1024, 8 on the phone). Each line is a button: flex, items centred, gap 12, `min-height: 48px`, padding `6px 0`, full width, a 1 px `rule` line above every line but the first. Left: the name 500 15/20 and under it a small line 400 12/16 `ink-2`. Right: the figure 500 15/20, tabular numerals, no wrap.

| #   | Name                                                                                             | Small line                                                                                                           | Figure                                                                    | Goes to | Notes                                   |
| --- | ------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- | ------- | --------------------------------------- |
| 1   | "At rest"                                                                                        | "{Female or Male}, {age} yr, {height} cm, {weight} kg"; before: "Needs sex, date of birth, height and weight"        | "{BMR} kcal"                                                              | step 1  |                                         |
| 2   | "Activity"                                                                                       | "{level}: × {factor}" ("Light: × 1.375"); before: "Needs an activity level"                                          | "+{TDEE − BMR} kcal"                                                      | step 2  |                                         |
| 3   | "To hold {weight} kg" ("To hold this weight" before a weight)                                    | "What the body burns in a day"                                                                                       | "{TDEE} kcal"                                                             | step 2  | a total; current while there is no goal |
| 4   | "{goal}, {pace in lower case}" ("Lose fat, standard"; "Maintain"; "Goal and pace" before a goal) | the weekly change ("0.37 kg a week"; "No change a week"); before: "Needs a goal"                                     | "{target − TDEE} kcal" with its sign ("−410 kcal", "+205 kcal", "0 kcal") | step 3  |                                         |
| 5   | "Daily target"                                                                                   | "Safe minimum {floor} kcal"; before: "What to eat in a day"                                                          | "{target} kcal"                                                           | step 3  | a total; current once there is a goal   |
| 6   | "Protein"                                                                                        | "Set by the goal and the weight"                                                                                     | "{protein} g"                                                             | step 3  | O436                                    |
| 7   | "Goal date"                                                                                      | "{kg} kg to lose, about 6 months" (or "to gain"); "Maintain has no date"; before: "Needs a goal and a target weight" | the date, "28 Jun 2027" (O439)                                            | step 3  |                                         |

- **A line with no figure yet** shows an en dash "—" in `ink-2`.
- **A total** (lines 3 and 5) has a stronger rule above it: `ink` mixed 38% with transparent.
- **The current total** has its name and figure at weight 650.
- **A target under the safe minimum** has its figure in `flag` (the banner and the safety line say it in words; colour is never the only sign).
- **A line is a way back** to the step that sets it, only if that step has been reached (O441); otherwise it is `aria-disabled` and does nothing. Its spoken name is "{name}: {figure}, {small line}. Go to {step}".
- Hover (pointer devices, pressable lines): the `hover` fill. Press: shared 9.2. Focus: the shared ring at 2 px offset, radius 8.
- **The words are plain** (O435): no "BMR", "TDEE" or "deficit" in the working. The slider's end still reads "TDEE", as the approved Goal part does.
- **Safety lines** under the seven lines, 10 above, 4 apart: the state's 16 px icon (stroke 2.2) and its title at 650 14/20 in the state's colour (5.10).
- **On the phone:** the pane's padding and top row are shared 9.34's (`12px 8px 12px 20px`; the hero `min-height: 56px`; the round button named "Show the working" / "Hide the working", its `down` icon turning 180°). Folded and pinned by default (O441). Once the page has scrolled 4 px the pane takes the pinned fill (`bar`, a layer inset 1 px at the pane's radius, opacity over 240 ms). Open, it is not pinned.

### 5.6 A choice with nothing chosen (new)

Sex, the height unit, goal and pace are the section control in a pane (shared 9.23) with equal buttons (`flex: 1 1 0`, padding `0 6px`, 34 tall with a 44 px touch area), as the Goal part uses it. What is new: **it can start with nothing pressed.** Then the thumb is at opacity 0; when a choice is made the thumb is placed at once on the chosen button (no slide from a corner) and fades in over 240 ms. Sex and goal start that way; the height unit starts on the coach's unit; pace starts on Standard, as shipped.

A required choice left empty shows its error under it (shared 9.11's line) and a fine `flag` edge on the control (`inset 0 0 0 1px`, `flag` mixed 62% with transparent). The edge goes on the control only, never on the other fields in its well.

### 5.7 Activity

The adherence stops (shared 9.45) with five stops named "Sedentary", "Light", "Moderate", "Very", "Athlete" (`ACTIVITY_LEVELS`), nothing chosen at first, required. The value line above shows the chosen word, or "How active is the client in a normal week?" in `ink-2`. The ends read "Sedentary" and "Athlete". No last-week tick. The helper under it is the chosen level's description (O434):

| Level     | Description                                |
| --------- | ------------------------------------------ |
| Sedentary | "Desk work and little exercise."           |
| Light     | "Light exercise 1 to 3 days a week."       |
| Moderate  | "Exercise 3 to 5 days a week."             |
| Very      | "Hard exercise 6 to 7 days a week."        |
| Athlete   | "Training twice a day, or a physical job." |

### 5.8 The Goal part

Shared 9.42, with these differences, all the intake's own:

- The goal choice starts with nothing pressed and is required (5.6).
- "Target weight" (required, in the coach's unit) sits between the goal choice and "Pace", 8 under the goal choice.
- The helper never turns into the warning: past the Aggressive pace or under the floor it stays "Custom target · suggested is {n} kcal.", and the warning is the safety banner under the well (5.10), so each thing is said once.
- Before the body is known the helper reads "Enter height, weight and activity to set a calorie target."; before a goal, "Choose a goal to set its pace." (the pace choice, the slider and its ends wait at opacity .4 in both).
- The value line is 14/20 at every width here.

Everything else (the four goals, the three paces, the slider's range, stops, floor tick and filled part, the ends, "Suggested for this goal.", "Maintain keeps calories at TDEE. Move the slider to set your own.", the glide, the roll) is shared 9.42 and `buildPaceControlView`'s.

### 5.9 The switch row and the chip (new)

**Switch row** ("Physician clearance required", "Currently pregnant"). A `button` with `role="switch"` and `aria-checked`: flex, space between, gap 12, `min-height: 52px`, padding `6px 0`, full width, a 1 px `rule` line above (none on the first). Words 500 16/20. Track: 48 × 28, radius 14, the well's fill and shadow plus `inset 0 0 0 1px rule`; knob 22 round, 3 in from the left and top, `ink-2`. On: the track `lens`, the knob moved 20 px right and `on-lens`. The knob moves over 390 ms on the control spring; the fills over 240 ms. Focus: the shared ring at 2 px offset, radius 8. Both words are the shipped ones (`step-medical.tsx`).

**Chip** (allergies, lifestyle, preferred foods). A toggle `button` with `aria-pressed`: `inline-flex`, gap 6, `min-height: 44px`, padding `0 14px` (`0 10px` under 360), radius 22, 500 14/20 `ink-2`, `field` fill, `inset 0 0 0 1px rule`. Pressed: `lens` fill, `on-lens` text at 650, no edge, and a 16 px `check` (stroke 2.4) that opens before the word (its width 0 → 16 over 390 ms on the control spring, opacity over 140 ms `linear`). Chips wrap, 8 apart, padding `2px 0 4px`. Press: shared 9.2. Focus ring at 2 px offset. The words are `formatRestrictionLabel`'s.

### 5.10 The safety banners and the safety lines

A banner is the alert well (shared 9.50) in the state's colour: radius 16, padding `12px 16px`, the well's fill and shadow plus `inset 0 0 0 1px` of the colour mixed 62% with transparent; a 16 px icon (stroke 2.2, 2 px down) in the colour; the title at 650 in the colour and the sentence under it in `ink`, 14/20. It arrives by fading in and dropping from −4 px over 240 ms (`OUT`). The banners are a `status` region in step 3 and are repeated on the review; the same states appear under the working as safety lines (5.5).

| State           | When                                   | Colour, icon    | Title                                                                                                                            | Sentence                                                                                                         |
| --------------- | -------------------------------------- | --------------- | -------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Below the floor | `belowSexFloor`                        | `flag`, `warn`  | "Below the {floor} kcal minimum for this client"                                                                                 | "This may not be healthy. Review at check-in."                                                                   |
| Beyond the pace | `beyondRecommended`                    | `over`, `alert` | "Beyond the recommended Aggressive pace"                                                                                         | "This may not be healthy for every client. Review at check-in."                                                  |
| Pace limited    | `paceAdjustment`                       | `over`, `alert` | the shipped title ("Pace limited by the calorie floor", "Pace limited to the safe deficit", and the others of `goal-preview.ts`) | the shipped detail                                                                                               |
| Pregnancy       | female and "Currently pregnant" on     | `flag`, `flag`  | "Pregnancy noted"                                                                                                                | "The planner will not generate a meal plan for this client. Use clinical judgment. GymOS is not medical advice." |
| Medical         | clearance on, or any condition entered | `over`, `heart` | "Physician clearance required", or "Medical conditions noted" when only conditions are entered                                   | "{the conditions, comma separated}. Use clinical judgment. GymOS is not medical advice."                         |

The first three sentences are the shipped pace control's and preview's words, split into title and sentence. The pregnancy and medical words are new and approved as drawn (O435).

### 5.11 The "Hold at" chip (new, O440)

When the goal is Maintain, a weight is entered and the target weight is empty, a chip sits 8 under the Target weight field: "Hold at {weight} kg" (the chip of 5.9 with `ink` text at 650, never pressed-looking). Pressing it copies the weight into the target and the chip goes. It is never applied by itself.

### 5.12 The review's summary wells

Each is a well whose heading row holds the heading and an "Edit" button at the right (650 14/20, underlined 1 px with 4 px offset, at least 44 × 44, radius 12; named "Edit client", "Edit body and activity", "Edit goal", "Edit diet"). Under it, key-value rows (Account 5.11's: `min-height: 36px`, padding `8px 0`, 14/20, a `rule` line above every row but the first; the name `ink-2`, the value 500, right-aligned, wrapping anywhere).

| Well              | Rows                                                                                            |
| ----------------- | ----------------------------------------------------------------------------------------------- |
| Client            | Name. Sex. Date of birth ("12 Mar 1994 · 32 yr"). WhatsApp. Email, when given                   |
| Body and activity | Height ("165 cm" or "5 ft 5 in"). Weight. Activity. Each measurement given                      |
| Goal              | Goal. Target weight. Pace ("Standard · 0.37 kg a week"; none for Maintain). Then the path chart |
| Diet              | Severe allergies. Lifestyle. Preferred foods. Each reads "None" when empty                      |

The daily target, protein and goal date are not repeated here: the working beside the review says them. Edit opens that step with the primary reading "Back to review" and Back hidden; "Back to review" returns to step 5.

### 5.13 The path chart (new)

In the Goal summary, 8 under the rows: an SVG as wide as the well's content and 96 tall. A 1 px `rule` axis 20 above the bottom. Today's weight: a 4 px `lens` dot at the left (x 6), its weight in 650 12/16 `ink` beside it, "Today" under the axis at the left. The goal: a 5 px ring (`g2f` fill, 2 px `lens` stroke) at the right (x width − 6), its weight above it at the right in 650, the goal date under the axis at the right. Between them the path ahead: a 2 px round-capped dotted `lens` line (dash .012, gap .028 of the path's length). The weights map top to bottom between y 24 and y 70.

- **Past the recommended pace or under the floor:** the path and the ring's stroke are `flag`; the goal dot sits where its date falls between today and the Aggressive pace's date; the Aggressive pace's path is drawn beside it to the right edge (1.5 px `ink-2`, dashes 2 and 5, opacity .7, a 3 px dot at its end); two lines of words take the free corner at the right (top for a loss, above the axis for a gain): "{target} kg by {date}" in 650 `ink` and "Aggressive pace: {date}" in `ink-2`.
- **No date:** only today's dot and weight, and a line under the chart: "Maintain holds this weight: there is no goal date.", or "This pace does not move toward the target weight.", or "The path ahead draws once a goal and a target weight are set."
- It draws by a wipe from the left over 700 ms (`out`).
- Named "The path ahead: 78 kg today to 68 kg by 28 Jun 2027" (or "78 kg today. No goal date yet").

### 5.14 The signature pad (new)

- Box: 160 tall, radius 16, `field` fill, `inset 0 0 0 1px rule`, clipped, a crosshair cursor, `touch-action: none`.
- A dashed 1 px `rule` line 44 above the bottom, 24 in from each side; under it at the left, "{first name} signs here" (400 12/16 `ink-2`).
- The stroke: 2.2 px, round caps and joins, `ink`, smoothed through the midpoints of the points it passes. It redraws in the theme's `ink` when the theme changes.
- "Clear" in the heading row empties it.
- Missing on Create: the pad takes the `flag` edge and its error line reads "The client's signature is needed"; focus goes to the pad.
- Named "Signature pad. The client signs here with a finger or the mouse." The capture and its PNG are the shipped `SignatureSurface`'s (open point 4).

### 5.15 The resumed note (new)

When a draft is resumed, a pill under the title's line (the offline pill's look, shared 9.29: `field` fill, `inset 0 0 0 1px edge`, radius 10, 13/20 `ink-2`, a 14 px `clock`): "Draft resumed, saved {when}. The signature is taken again at the end." It opens on the layout spring like the offline pill and stays for the whole session of that draft. `role="status"`.

### 5.16 The toast (new)

After create, on the client page: top glass `g3`, radius 24, `min-height: 48px`, padding `0 20px 0 16px`, the 18 px `check` (stroke 2.4) and "{name} added" in 500 15/20, no wrap. Centred, `safe-b + 96` above the bottom on the phone; from 1024, 32 above the bottom and centred on the content. In: from 16 px lower and opacity 0, on the layout spring with opacity over 240 ms. It leaves after 4 s the same way back. `role="status"`. The words are the hand-off's (screens README).

### 5.17 The action bar

Shared 9.44. Quiet button "Back" (hidden on step 1 and while editing from the review); the primary "Continue" on steps 1 to 4, "Back to review" while editing from the review, "Create client" on step 5, with the 20 px `right` arrow; it waits and succeeds as shared 9.14 ("Creating…", then the check). From 1024 the primary is pushed to the right when it stands alone.

### 5.18 Leaving: the close question

Close, or a press on the dock or sidebar, with anything entered: the confirm dialog (shared 9.54). Title "Keep this draft?"; line "{name, or "This intake"} is at step {n} of 5. A draft waits under New client for 30 days." (and " The signature is not kept." when signed); buttons "Keep draft" (the way back's look, focused first) and "Discard draft" (the act's look). Either one leaves to Clients; a small toast says "Draft kept" or "Draft discarded". Escape or the scrim stays on the form. With nothing entered, Close leaves at once.

### 5.19 The Continue row on Clients

"New client" on Clients, when the coach has drafts, opens the sheet (shared 9.6): title "New client", hint "Continue an unfinished intake, or start a new one.", one row per draft (the sheet's row: 52 tall, radius 16; the name at 500, or "No name yet"; under it "Step {n} of 5 · saved {when}" in 12/16 `ink-2`; "Continue" in 650 14 px and the 20 px `next` chevron at the right), newest first, then the primary "Start a new intake". With no drafts, "New client" opens an empty intake at once. Not on Today (O200, O441).

### 5.20 Icons

All 24 × 24, stroke `currentColor`, no fill, round caps and joins, stroke 1.75 unless a part says otherwise. Paths as in the file:

| Name     | Path data                                                                                                                        |
| -------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `user`   | circle `12,12 r9`; circle `12,10 r3`; `M6.3 19c1.1-2.3 3.2-3.5 5.7-3.5s4.6 1.2 5.7 3.5`                                          |
| `chat`   | `M4.5 19.5l1.2-4A7.5 7.5 0 1112 19.5a7.4 7.4 0 01-3.5-.9z`                                                                       |
| `scale`  | `M6 4.5h12A1.5 1.5 0 0119.5 6v12a1.5 1.5 0 01-1.5 1.5H6A1.5 1.5 0 014.5 18V6A1.5 1.5 0 016 4.5zM8.5 9a5 5 0 017 0M12 11.5l1.5-2` |
| `pulse`  | `M3.5 12.5h4l2-5 3.5 10 2.5-5h5`                                                                                                 |
| `target` | circle `12,12 r8.5`; circle `12,12 r4.5`; `M12 11.9v.2`                                                                          |
| `heart`  | `M12 19.5s-7.5-4.4-7.5-9.7A4.3 4.3 0 0112 7.3a4.3 4.3 0 017.5 2.5c0 5.3-7.5 9.7-7.5 9.7z`                                        |
| `alert`  | circle `12,12 r8.5`; `M12 7.5v5.5M12 16.3v.2`                                                                                    |
| `food`   | `M7 3.5v6.5a2.5 2.5 0 005 0V3.5M9.5 3.5v17M17 20.5v-7c-1.7-.5-2.5-2-2.5-4.5 0-3 1-5 2.5-5.5z`                                    |
| `doc`    | `M7 3.5h7l4 4V20a.5.5 0 01-.5.5h-10.5a.5.5 0 01-.5-.5V4a.5.5 0 01.5-.5zM14 3.5v4h4M9.5 12.5h5M9.5 16h5`                          |
| `edit`   | `M4.5 19.5l1-4L16 5l3 3L8.5 18.5zM14 7l3 3`                                                                                      |
| `check`  | `M5 12.5l4.5 4.5L19 7.5`                                                                                                         |
| `right`  | `M4.5 12h15M13.5 6l6 6-6 6`                                                                                                      |
| `x`      | `M6.5 6.5l11 11M17.5 6.5l-11 11`                                                                                                 |
| `down`   | `M6 9.5l6 6 6-6`                                                                                                                 |
| `next`   | `M9.5 6l6 6-6 6`                                                                                                                 |
| `warn`   | `M12 4.5l8.5 15h-17zM12 10v4.5M12 17v.2`                                                                                         |
| `flag`   | `M6 20.5V4M6 5.5c4-2 6.5 2 11.5 0v7.5c-5 2-7.5-2-11.5 0`                                                                         |
| `clock`  | circle `12,12 r8.5`; `M12 7.5V12l3 2`                                                                                            |

Fonts and weights are shared 5's (Onest and Schibsted Grotesk); the intake adds none.

## 6. States

| State                                          | What shows                                                                                                                                                                                                                                 | Words                                                                                                                                                                   |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Empty (a new intake)                           | Step 1, nothing entered, nothing chosen. The working: its sentence and seven lines, each naming what it needs, with dashes                                                                                                                 | "The working fills in as the answers arrive."                                                                                                                           |
| A step with problems                           | Continue pressed with a rule failing: every failing field shows its error (shared 9.11), focus goes to the first, the alert region says the sentences, prefixed "N problems. " when more than one. Editing a field withdraws its own error | the table below                                                                                                                                                         |
| Safety states                                  | Banners in step 3 and on the review, lines under the working (5.10)                                                                                                                                                                        | 5.10                                                                                                                                                                    |
| Maintain with no target                        | The "Hold at" chip (5.11)                                                                                                                                                                                                                  | "Hold at 78 kg"                                                                                                                                                         |
| Draft saving, saved, not saved                 | The save state (5.2)                                                                                                                                                                                                                       | "Saving…", "Saved", "Not saved" with "Retry"                                                                                                                            |
| A draft resumed                                | The form at the draft's step with every field restored, unsigned; the resumed note (5.15)                                                                                                                                                  | 5.15                                                                                                                                                                    |
| Loading a draft                                | The real layout with its wells as breathing placeholders (shared 9.8), nothing pressable. The working's lines are drawn as the empty state's, not as placeholders                                                                          | none                                                                                                                                                                    |
| Could not load a draft                         | The empty note in the flow (shared 9.7) inside a pane: the `alert` icon, title, line, "Try again"                                                                                                                                          | "Could not load this draft"; "Check your connection, then try again. The draft is safe."                                                                                |
| The close question                             | 5.18                                                                                                                                                                                                                                       | 5.18                                                                                                                                                                    |
| The Continue row                               | 5.19                                                                                                                                                                                                                                       | 5.19                                                                                                                                                                    |
| Creating                                       | The primary waits (shared 9.14), the form inert                                                                                                                                                                                            | "Creating…"                                                                                                                                                             |
| Create failed: the connection                  | An alert well at the foot of the review (shared 9.50), the primary reads "Try again", focus on it                                                                                                                                          | "The client wasn't created." / "The connection dropped. Everything you entered is still here."                                                                          |
| Create failed: the server refuses a field      | The screen goes to that field's step with an error summary at its top that takes focus (the alert well, `role="alert"`, focusable), the field's own error under the field, and the primary reading "Back to review"                        | Summary: "The client wasn't created: 1 problem here" / "{field}: {what is wrong}". Field (the phone, as drawn): "This number was not accepted. Check it and try again." |
| Created                                        | The client page with the toast (5.16)                                                                                                                                                                                                      | "{name} added"                                                                                                                                                          |
| A long name                                    | The field shows an ellipsis; the review wraps it                                                                                                                                                                                           | none                                                                                                                                                                    |
| Offline, and a draft that is too large or gone | Not drawn                                                                                                                                                                                                                                  | not specified in the prototype (open points 5 and 6)                                                                                                                    |

**The field rules and their sentences** (the shipped rules of `validate-step.ts`, regrouped into five steps, with the three required choices and the required date of birth added):

| Step | Field           | Rule                                           | Sentence                                                |
| ---- | --------------- | ---------------------------------------------- | ------------------------------------------------------- |
| 1    | Full name       | not empty                                      | "Enter the client's name"                               |
| 1    | Sex             | chosen                                         | "Choose a sex"                                          |
| 1    | Date of birth   | given (O432)                                   | "Enter a date of birth"                                 |
| 1    | WhatsApp number | not empty; a valid number (`resolvePhoneE164`) | "Enter a WhatsApp number"; "Enter a valid phone number" |
| 1    | Email           | empty, or an address                           | "Enter a valid email"                                   |
| 2    | Height          | 100 to 305 cm                                  | "Enter a height between 100 and 305 cm"                 |
| 2    | Weight          | 20 to 400 kg                                   | "Enter a weight between 20 and 400 kg"                  |
| 2    | A measurement   | empty, or a positive number                    | "Enter a valid number"                                  |
| 2    | Activity        | chosen                                         | "Choose an activity level"                              |
| 3    | Goal            | chosen                                         | "Choose a goal"                                         |
| 3    | Target weight   | 20 to 400 kg                                   | "Enter a target weight"                                 |
| 5    | Signature       | signed                                         | "The client's signature is needed"                      |

A date of birth in the future, or one that makes the client under 16, has no sentence in the file (open point 7). The height and weight sentences name metric bounds; their words in other units are not specified (open point 8).

## 7. Motion, moment by moment

Durations and springs are shared 10.1 and 10.2: the control spring (stiffness 380, damping 32, mass 1; run over 390 ms for thumbs and knobs, 420 ms for the press release), the layout spring (stiffness 260, damping 28, mass 1; 492 ms), `OUT` `cubic-bezier(.22,1,.36,1)`, `IN` `cubic-bezier(.5,0,.9,.4)`, `out` `cubic-bezier(.16,1,.3,1)`. A transition that names no curve runs on `ease`. Keyframe curves apply to the whole animation.

| #    | Moment                            | Trigger                                                            | What moves                                                                                                                                                                                                                                                                                                                                                   | Duration, curve                                                  | Interrupted                                                                                  |
| ---- | --------------------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| 7.1  | Entrance                          | the screen arrives, or a draft has loaded                          | the step control, the working, the form pane and the action bar each rise from 12 px lower and opacity 0, 40 ms apart in that order; on a hard load from 1024 the sidebar and brand enter as shared 9.33                                                                                                                                                     | layout spring                                                    | a second load restarts it                                                                    |
| 7.2  | A step for another                | Continue, Back, a step in the control, a line of the working, Edit | shared 9.10's content exchange: the old content leaves over 100 ms `linear` sliding 16 px (left going forward, right going back); the new arrives from 16 px on the other side and opacity 0, starting 100 ms in; the pane's height runs old to new; the step control's thumb slides; the page scrolls to its top (smooth); focus goes to the pane 200 ms in | exchange and height: layout spring; thumb: 390 ms control spring | the new exchange starts from where things are; the old content is removed when its fade ends |
| 7.3  | A choice made                     | a press on a choice                                                | the thumb slides, or, from nothing chosen, is placed at once and fades in over 240 ms; the label's colour over 140 ms `linear`                                                                                                                                                                                                                               | 390 ms control spring                                            | follows the last press                                                                       |
| 7.4  | An activity stop chosen           | a press or an arrow key                                            | shared 9.45: the knob glides, the fill grows, the word rolls                                                                                                                                                                                                                                                                                                 | 390 ms control spring                                            | follows the last press                                                                       |
| 7.5  | The working fills in or changes   | any answer that changes a figure                                   | a changed figure rolls (shared 10.4: out 200 ms `IN`, in 260 ms `OUT`); a changed small line rises in from 6 px lower and opacity 0 on the layout spring; the headline's figure rolls; the first appearance of a figure is a roll from the dash                                                                                                              | as stated                                                        | the last value wins                                                                          |
| 7.6  | The slider dragged                | dragging the calorie knob                                          | nothing eases: the working's figures, the value line and the headline cut to each value; a choice of pace afterwards glides the knob and the filled part (shared 9.35)                                                                                                                                                                                       | none while dragging; 390 ms control spring for the glide         | n/a                                                                                          |
| 7.7  | A banner or a safety line arrives | a value crosses a line                                             | the banner fades in and drops from −4 px; the banner block's height runs old to new; the safety lines rise in as 7.5's small line                                                                                                                                                                                                                            | 240 ms `OUT`; height on the layout spring                        | n/a                                                                                          |
| 7.8  | A switch, a chip                  | a press                                                            | 5.9                                                                                                                                                                                                                                                                                                                                                          | 390 ms control spring; fills 240 ms                              | follows the last press                                                                       |
| 7.9  | The accordion                     | "Add measurements"                                                 | shared 9.40                                                                                                                                                                                                                                                                                                                                                  | layout spring; chevron 390 ms                                    | shared                                                                                       |
| 7.10 | An error line                     | Continue with a problem                                            | shared 9.11: fade in and drop from −4 px                                                                                                                                                                                                                                                                                                                     | 240 ms `OUT`                                                     | n/a                                                                                          |
| 7.11 | The working's fold (phone)        | "Show the working"                                                 | shared 9.34's fold; the chevron turns 180°                                                                                                                                                                                                                                                                                                                   | layout spring; 390 ms control spring                             | reverses                                                                                     |
| 7.12 | The pinned fill (phone)           | the page scrolls past 4 px                                         | the `bar` layer's opacity                                                                                                                                                                                                                                                                                                                                    | 240 ms                                                           | reverses                                                                                     |
| 7.13 | The save state                    | a save starts, ends or fails                                       | the words change at once; the dot breathes                                                                                                                                                                                                                                                                                                                   | .6 s each way, `ease-in-out`                                     | n/a                                                                                          |
| 7.14 | The resumed note                  | a draft resumed                                                    | opens as the offline pill (shared 9.29)                                                                                                                                                                                                                                                                                                                      | layout spring; opacity 240 ms                                    | n/a                                                                                          |
| 7.15 | The path chart                    | the review arrives, or the path changes                            | the wipe from the left; a change of height runs old to new                                                                                                                                                                                                                                                                                                   | 700 ms `out`; layout spring                                      | restarts                                                                                     |
| 7.16 | Create                            | "Create client"                                                    | shared 9.14: the label rolls to "Creating…", the band sweeps, then the check draws; then the client page with the toast (5.16)                                                                                                                                                                                                                               | shared                                                           | a failure returns the label ("Try again")                                                    |
| 7.17 | The close question, the sheet     | Close; "New client"                                                | shared 9.54; shared 9.6                                                                                                                                                                                                                                                                                                                                      | shared                                                           | shared                                                                                       |
| 7.18 | Press                             | any pressable                                                      | shared 9.2                                                                                                                                                                                                                                                                                                                                                   | 80 ms in, 420 ms back                                            | shared                                                                                       |

**Reduced motion** (shared 10.6), for every moment above: no move, no slide, no roll, no wipe, no glide; only opacity, colour and background change, over 120 ms with no delay. A step change is a cut with the new content fading in over 120 ms. The working's figures change at once. The chart shows at once. The breathing dot and the waiting band stop; the primary dims to .8 while it waits. Checked on the file: a step change, a goal choice, the close question and create all land.

**Haptics** (shared 10.7): "success" when the client is created (the check draws in the primary); nothing else. No sound.

**Slow motion:** the file's 5x control multiplies every duration; it is a review tool.

**Page to page.** In: the intake opens from "New client" on Clients (or a Continue row); a resumed draft shows the loading state until its fields arrive, then 7.1. Out: after the create succeeds the app goes to the new client's page and shows the toast there (the hand-off of the screens README); "ready" for the toast is the client page's own entrance. Leaving by Close goes to Clients. What happens if the client page is late to load is the client page's loading state.

## 8. Interactions and keys

- **Pointer and touch.** Everything is a press; there is no swipe between steps and no gesture of the intake's own. The slider drags (shared 9.35); the signature pad draws under a finger or the mouse (`touch-action: none`, so the page does not scroll under a stroke).
- **Keyboard.** Tab order is the markup's order: the sidebar (from 1024), Close and the save state's Retry, the step control, the working (its fold button on the phone, then its lines), the form's fields top to bottom, then the action bar. The working comes before the form in the markup, which is the visual order on the phone; from 1024 it stands to the form's right but is still reached first (open point 19). Enter in a text or date field is Continue. The choices are buttons (Enter or Space). The activity stops take the arrow keys, Home and End (shared 9.45). The slider takes arrows (the shipped step), Page Up and Down, Home and End (shared 9.42). The accordion's header takes Enter or Space. In the dialog and the sheet Tab cycles their buttons and Escape takes the way back. The signature pad is focusable but has no keyboard way to sign (open point 4).
- **First focus.** On a step change, the pane (so a screen reader starts at the step), or the error summary when one is shown; on a problem, the first failing control; in the dialog, "Keep draft"; in the sheet, its first row.
- **The soft keyboard.** Shared 9.44's rule (the bar rides above it; fields scroll clear). Simulated only in the shared doc; not checked here (open point 11).
- **Leaving with unsaved input.** A reload or a closed tab warns when the last save has not finished. The browser's own Back is not guarded in the file (open point 12).
- **The page address.** Not specified in the prototype: whether the step or the draft's id is in the address (open point 13).

## 9. Accessibility

| Element                      | Name                                                               | Role and state                                                                                                                                |
| ---------------------------- | ------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------- |
| The page                     | "New client" (the title)                                           | `main`, named by the title                                                                                                                    |
| Close                        | "Close new client"                                                 | button                                                                                                                                        |
| Save state                   | its words                                                          | `status`; "Retry" a button                                                                                                                    |
| Step control                 | "Steps"                                                            | `navigation`; each button named by the step ("Body and activity, done"), `aria-pressed` on the current, `aria-disabled` on a step not reached |
| The working                  | "The working"                                                      | a section; its fold's button "Show the working" / "Hide the working", `aria-expanded`                                                         |
| A line of the working        | "{name}: {figure}, {small line}. Go to {step}"                     | button; `aria-disabled` when its step is not reached                                                                                          |
| A field                      | its label, with the unit in a hidden span (shared 9.36)            | `aria-required`, `aria-invalid`, described by its error or helper                                                                             |
| Sex, Height unit, Goal, Pace | "Sex", "Height unit", "Goal", "Pace"                               | `group` of buttons with `aria-pressed`                                                                                                        |
| Activity                     | "Activity"                                                         | `radiogroup`, `aria-required`; stops are `radio`s named by their words                                                                        |
| Calorie slider               | "Calorie target"                                                   | native range; its value text is the value line                                                                                                |
| Switch rows                  | their words                                                        | `switch`, `aria-checked`                                                                                                                      |
| Chips                        | their words                                                        | button, `aria-pressed`; each group named by its well's heading                                                                                |
| Banners                      | their words                                                        | inside a `status` region                                                                                                                      |
| Edit                         | "Edit client" and the others                                       | button                                                                                                                                        |
| Path chart                   | 5.13's sentence                                                    | `img`                                                                                                                                         |
| Signature pad                | "Signature pad. The client signs here with a finger or the mouse." | `img`, described by its error                                                                                                                 |
| Error summary                | its words                                                          | `alert`, focusable                                                                                                                            |
| Dialog, sheet                | their titles                                                       | `alertdialog` and `dialog`, modal                                                                                                             |
| Toast, resumed note          | their words                                                        | `status`                                                                                                                                      |

- **Announcements.** A polite region says "Step {n} of 5, {step}" on a step change, "Creating the client." and "{name} added." An alert region says the problems on Continue, a failed draft save and a failed create.
- **Touch targets.** Every control is at least 44 × 44 (checked in every state at 390 and 1440); the 34-tall choices carry the 44 px touch area of shared 9.23.
- **Colour is never the only sign.** A required field has its asterisk and `aria-required`; an error has its icon and sentence; a safety state has its icon and words; a figure under the safe minimum is also in the banner and the safety line.
- **Contrast.** Every pair is one the shared doc already measures (ink and `ink-2` on wells and on mid glass, `flag` and `over` on a well, `on-lens` on `lens`, `ink-sky` on the veiled sky); the intake adds no new pair. Not measured again on this file's pixels (open point 14).
- **Right-to-left and system text size.** The shared rulings (O200 items 5 and 6); nothing of the intake's own was drawn for them.

## 10. Data mapping and API changes

### 10.1 Element to source

| Element                                               | Source                                                                                                         |
| ----------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| Full name, sex, date of birth, WhatsApp number, email | `IntakeDraftData.client.name`, `.sex`, `.dob`, `.phone`, `.email`                                              |
| Height and its unit                                   | `client.heightCm`, `client.intake.heightDisplayUnit` (`cm` or `ft_in`)                                         |
| Weight                                                | `vitals.weightKg` (the goal's `startWeightKg` on create); shown in the coach's unit (`GET /v1/me` `unitPrefs`) |
| Measurements                                          | `vitals.waistCm`, `chestCm`, `hipCm`, `armLeftCm`, `armRightCm`, `thighLeftCm`, `thighRightCm`                 |
| Activity                                              | `client.activityLevel` (1.2 to 1.9)                                                                            |
| Goal, pace, target weight, the calorie slider         | `goal.preset`, `goal.rate`, `goal.targetWeightKg`, `goal.targetKcal`                                           |
| Medical conditions, physician clearance, pregnant     | `client.medicalFlags.conditions` (`parseConditions`), `.physicianClearanceRequired`, `.pregnant`               |
| Allergies, lifestyle, preferred foods                 | `dietary[]`: `allergen:*`, `religious:*`, `preferred:<food id>` with the food's name in `note`                 |
| Signature                                             | `client.intake.signaturePngBase64`, `signedAt`, on create only                                                 |
| The draft's step                                      | `IntakeDraftInput.step`, 1 to 5                                                                                |
| The Continue row                                      | `GET /v1/intake-drafts`: `clientName` (null: "No name yet"), `step`, `updatedAt`                               |
| The working, line 1                                   | `GoalPreview.bmrKcal`, `ageYears`                                                                              |
| The working, line 2                                   | `tdeeKcal − bmrKcal`; the level's word and factor                                                              |
| The working, line 3 and the headline before a goal    | `GoalPreview.tdeeKcal`                                                                                         |
| The working, line 4                                   | `GoalPreview.dailyEnergyDeltaKcal`; the pace label (`paceLabel`); `expectedWeeklyDeltaKg`                      |
| The working, line 5 and the headline                  | `GoalPreview.targetKcal`; `sexFloorKcal` (`buildPaceControlView`)                                              |
| The working, line 6                                   | protein: `computeTargets(...).targets.proteinG` (10.2)                                                         |
| The working, line 7; the chart's date                 | `GoalPreview.estimatedTargetDate`, `etaWeeks` (`formatGoalEta`'s words, lower case after a comma)              |
| The Goal part                                         | `buildPaceControlView` (shared 9.42)                                                                           |
| The banners                                           | `belowSexFloor`, `beyondRecommended`, `paceAdjustment` (`GoalPreview`); `medicalFlags`                         |
| The chart's Aggressive path                           | the same preview run at the Aggressive pace                                                                    |

Nothing needs a new table or column (O178).

### 10.2 Changes needed (app code; none built)

1. The intake preview returns protein: add `proteinG` from `computeTargets` to what `buildOnboardingPreview` gives the screen (O436). No API change.
2. Five steps instead of eight: `STEP_META` and `validateStep` regroup (the spec's test list), with sex, activity and goal required and unset (`INITIAL_DRAFT` loses its three presets) and date of birth required (O432).
3. The preview must not run without a date of birth (rule 4): today `ageYearsFromDob` answers 30 for a missing one.
4. Dates in the intake print day first (O439); `formatPreviewDate` prints month first today.
5. A draft saves on a step change and when a field is left (O437).

## 11. What was left out, and why

- **A "WhatsApp" checkbox:** no field backs it (O433).
- **A step rail beside the sidebar:** too many columns (O411); the step control is under the title.
- **Body fat and the check-in weekday** (`vitals.bodyFatPct`, `goal.checkinWeekday`): in the draft's shape, not in the spec's five steps, not drawn.
- **Progress photos:** not part of intake.
- **The five directions not picked** (A to E): pull request 556's history.

## 12. His words, and the rulings this design records

| Ruling | His words                                | What it sets here                                                                                                                                                                                                                  |
| ------ | ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| O426   | "F: the working, shown"                  | the whole design: five steps, the working as the companion (5.5)                                                                                                                                                                   |
| O432   | "Require it in step 1 (Recommended)"     | date of birth required; no assumed age (rule 4, section 6)                                                                                                                                                                         |
| O433   | "No checkbox (Recommended)"              | "WhatsApp number", no checkbox (section 4)                                                                                                                                                                                         |
| O434   | "Accept as copy (Recommended)"           | the activity descriptions (5.7)                                                                                                                                                                                                    |
| O435   | "Plain words (Recommended)"              | the working's names, the pregnancy and medical banners, the create errors (5.5, 5.10, section 6)                                                                                                                                   |
| O436   | "Add to preview (Recommended)"           | the Protein line and its source (5.5, 10.2)                                                                                                                                                                                        |
| O437   | "Step change + field left (Recommended)" | when a draft saves (5.2)                                                                                                                                                                                                           |
| O438   | "Sign again (Recommended)"               | a resumed draft is unsigned (rule 5, 5.15)                                                                                                                                                                                         |
| O439   | "28 Jun 2027 (Recommended)"              | day-first dates (5.5, 5.12, 5.13)                                                                                                                                                                                                  |
| O440   | "Keep the chip (Recommended)"            | "Hold at {weight} kg" (5.11)                                                                                                                                                                                                       |
| O441   | "Accept all five (Recommended)"          | the height switch and units (section 4); the Continue row on Clients (5.19); the working pinned and folded on the phone (5.5); a line goes back only to a reached step (5.5); the header's right end and the 1040 width (3.2, 5.1) |

Earlier rulings it rests on: O7 (drafts), O178 (only what the database backs), O200 (the Continue row is not on Today), O207 item 5 (date of birth in the first step), O281 to O283 (the desktop shell), O284 (the Goal part reused), O292 (one primary), O295 and O296 (the dock hidden, the bar's structure), O411 (no extra column).

## 13. Acceptance

The built screen is compared with the file at 390x844 and 1440x1000, in light and dark, in every state of section 6, with the file's demo client; layout and type to the pixel, the numbers being the live ones for that client (they equal the file's for the demo body). Motion is compared against recordings of the file for 7.1, 7.2, 7.5, 7.6, 7.11 and 7.16, at normal speed and at 5x. Glass is judged by eye per platform. The owner approves the built screen's screenshots beside the mock before the screen pull request merges (O149).

## 14. Notes on the file

### 14.1 Behaviours of the file to know before building

- The file's numbers come from a table printed by the shipped code for one body (165 cm, 78 kg, born 12 Mar 1994), both sexes, five activity levels, four goals, three paces and the slider in 50 kcal steps. Typing another height, weight or date of birth does not change them. The build computes live.
- The file computes the goal date itself from the weekly change, with `estimateGoalWeeks`' arithmetic; the build uses the preview's own date.
- "Today" in the file is fixed at 20 Dec 2026.

### 14.2 Prototype defects not to copy

1. The calorie slider moves in 50 kcal steps; the shipped control's step stands (10 kcal by the arrows, shared 9.42).
2. Weight and measurements are in kg and cm only; the build uses the coach's units.
3. The preferred foods are six fixed chips; the build uses the food search (open point 3).
4. The date of birth is the browser's own date field and shows "dd/mm/yyyy" in the browser's locale; the control to build is open point 2.
5. While a draft loads, the working's lines are not placeholders; whether they should breathe is open point 15.
6. The spoken name of a working line that cannot be pressed ends in ". " with nothing after it; the build ends it at the small line.
7. The resumed note's time is a fixed phrase in the file ("2 days ago", or the phrase of the row pressed); the build formats `updatedAt`.
8. The phone number is checked by digit count only; the build uses `resolvePhoneE164`.
9. The error summary names one problem; several refused fields are open point 6.

## 15. React Native equivalents, in one place

Every shared part's equivalent is beside it in the shared doc (9.x, 10.1, 10.10). The intake's own:

- **Step exchange:** two keyed children with `exiting` (100 ms linear, `translateX` ∓16) and `entering` (`withDelay(100, withSpring)`, stiffness 260, damping 28), the pane's height a shared value on the same spring (shared 9.10).
- **The working's figures:** two stacked `Animated.Text` per figure (shared 10.4); a flag set while the slider's gesture is active skips the roll.
- **The working's lines:** `Pressable`s with `accessibilityState={{ disabled }}` and the spoken name of 5.5.
- **The pinned working (phone):** a sticky header (`stickyHeaderIndices`) with the fill's opacity driven from the scroll offset on the UI thread (shared 9.34).
- **A choice with nothing chosen:** the thumb's opacity a shared value (0 → 1 over 240 ms); its position set without animation when it was hidden.
- **Switch row:** a `Pressable` with `accessibilityRole="switch"`; the knob's `translateX` by `withSpring({stiffness: 380, damping: 32})`; the fills by `interpolateColor`.
- **Chip:** a `Pressable` with `accessibilityState={{ selected }}`; the check's width a shared value on the control spring.
- **Path chart:** `react-native-svg`; the wipe a clip rect's width by `withTiming(700, Easing.bezier(.16, 1, .3, 1))`. Whether the app's chart kit draws it instead is the builder's question to raise (open point 16).
- **Signature pad:** the shipped `signature-surface.native.tsx`, restyled to 5.14.
- **Toast, resumed note:** an absolutely placed view with `entering` on the layout spring; a height-animated row as the offline pill.
- **Date of birth:** open point 2.

Platform differences beyond these are not specified in the prototype (open point 17).

## 16. Open points

Each gives the file's current choice. None blocks reading the design; each needs an answer before or during the build.

1. **The date of birth's bounds.** The file caps the field at today and has no lower bound; the shipped screen has `use-dob-bounds.ts`. File's choice: the browser field with `max` today. Which bounds and what sentence a date outside them gets: not specified.
2. **The date of birth's control.** The file uses the browser's date field. His rule is one look on every platform with app-drawn controls; what the date control is (three wells, a sheet with wheels, a typed date) is not specified.
3. **Adding a preferred food.** The file shows six chips. The shipped step opens `PlanFoodPicker`; its Glass Deck look inside this well is not specified.
4. **Signing without a pointer, and the capture.** The pad has no keyboard way to sign; the shipped surface's export (size, PNG) is assumed unchanged. Not specified.
5. **Offline.** No offline state is drawn. File's choice: none. Whether the offline pill (shared 9.29) shows and what Create does offline: not specified.
6. **Other server answers.** A draft that is gone or expired (404), a draft too large (422 `DRAFT_TOO_LARGE`, whose shipped sentence is "This draft is too large to save. Shorten the longest answers and try again."), and several refused fields on create: not drawn. File's choice: one summary, one field.
7. **An age the planner refuses.** A client under 16 or a date in the future has no sentence or banner in the file. Not specified.
8. **Height and weight errors in other units.** The sentences name cm and kg. Not specified for ft, in and lb.
9. **320 px.** Checked at 340, not at 320. File's choice: the under-360 rules.
10. **A short desktop window.** The working can be taller than the window with three safety lines. File's choice: it scrolls with the page at the end. Not specified further.
11. **The soft keyboard** over the pinned working and the action bar on a real phone: not checked.
12. **The browser's own Back** with unsaved input is not guarded in the file (a reload or closed tab is).
13. **The page address:** whether the step and the draft's id are in it. File's choice: neither.
14. **Contrast on this file's pixels** was not measured; the pairs are the shared doc's.
15. **The working while a draft loads:** drawn as empty lines, not placeholders.
16. **The path chart's kit** on native: the app's chart kit, or `react-native-svg` as in section 15.
17. **Platform differences** (iOS, Android, web) beyond section 15: not specified in the prototype.
18. **The first save.** The file creates nothing until a field is left; whether a draft is created (`POST`) on the first field or on the first step change is the build's reading of O437, and is not drawn.
19. **The tab order from 1024.** The working is reached before the form, though it stands to its right. File's choice: the markup's order (the working first), as the check-in's side pane. Whether the form should come first on desktop is not specified.

## 17. Truth check

Before this doc was merged, these were compared with the file line by line: the measured boxes of 3.1 to 3.3 (read from the file in headless Chromium on 2026-12-20); the working's seven names, small lines and figures against the file at the demo client (1,490; +559; 2,049; −410; 1,639; 172 g; 28 Jun 2027); the twelve field sentences of section 6 against the file's rules; the five activity descriptions; the banners' five titles and sentences; the switch row, chip, signature pad, toast and save state values of section 5 against the file's CSS; the step exchange's 100 ms, 16 px and layout spring against the file's script. The file's sha256 is in the first paragraph.
