# The guides: How targets work, How meals are planned (S10): Glass Deck design

Two reading pages that explain the coach's numbers: one article each, with one example followed through beside it. Approved by the owner 2026-12-23 (O493): "2, worked example (Recommended)".

**Authority.** [`prototype.html`](prototype.html) in this folder is the approved file (sha256 `17051ef9660796883f96526db89aaee199460bd0a30e6b2ce787a2a08b8e64f1`, the same bytes as `2/prototype.html`). Where this doc and the file disagree, the file wins, except the defects in 14.3. The file in `1/` is the direction not picked and is not the design. The dashed "proto" and "glass" tabs, `window.__g`, and the Tools page the file opens from are review tooling, not the design.

**Shared parts** are in [`../shared/design.md`](../shared/design.md) and are named here as "shared 9.x". Tools' parts are "Tools 5.x" ([`../tools/design.md`](../tools/design.md)), the intake's "intake 5.x" ([`../intake/design.md`](../intake/design.md)). This doc states only what is this screen's own.

**Where a value came from.** Values in px, ms, weight or a curve are **read** from the file's code unless marked. "Measured" is a box read from the running file in headless Chromium at the viewport named. "Default" is a proposed default: the build uses it, and it has an open point. "Not specified" means the file is silent, and it has an open point (section 16).

## 1. Purpose

A coach who wonders where a client's calories, macros or meals came from reads it here, in order, with one worked example. Other screens link to a step.

## 2. What exists in code today, and what must keep working

| Guide                 | Route            | Code                                           | Today                                                                                   |
| --------------------- | ---------------- | ---------------------------------------------- | --------------------------------------------------------------------------------------- |
| How targets work      | `/tools/targets` | `packages/app/src/features/nutrition-criteria` | Five tabs (Overview, Calories, Goals, Macros, Safety), a "Layer 1" badge, Tamagui cards |
| How meals are planned | `/tools/meals`   | `packages/app/src/features/meal-composition`   | Six tabs (Overview, Breakfast, Lunch, Dinner, Snacks, Prep), a "Layer 2" badge          |

Kept as shipped: the two routes, every figure (they are read from `packages/core/src/nutrition`, never typed into the screen), the workspace's own paces from the public config (`usePublicConfig`, `weeklyDeltaKgFromPublicConfig`), `OVERVIEW_STEPS` and its keys (the Tools guides panel reads the same list, Tools 5.12), and the explainer export's name and props (S10 spec, Guides 5). The tabs, the badges and the developer phrasing go (S10 spec, Guides 1 and 4).

## 3. Layout

One page: the head, the who line, then a deck of two parts: the article and the example pane.

### 3.1 Desktop, 1280 and wider (designed at 1440x1000)

The sidebar shell as the intake draws it (sidebar 216 wide at 16, content from 248). The deck is a grid `minmax(0, 1fr) 320px`, gap `0 16px`, max-width 1040, `align-items: start`. The article is column 1; the example pane is column 2 and `position: sticky; top: 0`.

| Part (measured, 1440x1000, targets) | x   | y   | w    | h    |
| ----------------------------------- | --- | --- | ---- | ---- |
| Back pill "Tools"                   | 248 | 28  | 89   | 44   |
| Title                               | 349 | 24  | 388  | 52   |
| Who line                            | 248 | 76  | 1040 | 24   |
| Article pane                        | 248 | 116 | 704  | 4049 |
| Lead paragraph block                | 264 | 132 | 672  | 72   |
| Section 1                           | 264 | 212 | 672  | 173  |
| Section heading                     | 280 | 233 | 640  | 28   |
| "For the example" line              | 284 | 337 | 632  | 24   |
| A formula block                     | 268 | 574 | 664  | 86   |
| Example pane                        | 968 | 116 | 320  | 527  |
| Goal chooser                        | 992 | 204 | 272  | 42   |
| Contents list                       | 992 | 286 | 272  | 269  |
| A contents row                      | 992 | 286 | 272  | 44   |
| The other guide's row               | 984 | 563 | 288  | 52   |

Meals guide, same viewport (measured): article 248, 116, 704 × 1328; example pane 968, 116, 320 × 541; the meals chooser 992, 160, 272 × 42; the day's bar 992, 214, 272 × 10 (bar and key together 62 tall); contents list 992, 288, 272 × 269.

### 3.2 Compact desktop, 1024 to 1279 (measured at 1100x760)

The same grid; the article narrows. Article 248, 116, 500 wide; example pane 764, 116, 320 × 527. Nothing else changes.

### 3.3 Phone, under 1024 (designed at 390x844)

A flex column, gap 12: the example pane first, then the article. The pane is `position: sticky; top: 0; z-index: 6` and folds to one line; the dock is shared 9.3's.

| Part (measured, 390x844, targets) | x   | y   | w   | h    |
| --------------------------------- | --- | --- | --- | ---- |
| Back button                       | 16  | 16  | 44  | 44   |
| Title                             | 68  | 24  | 306 | 28   |
| Who line                          | 16  | 64  | 358 | 24   |
| Example pane, folded              | 16  | 100 | 358 | 72   |
| Its label and figure              | 32  | 108 | 286 | 44   |
| Its fold button                   | 322 | 108 | 44  | 44   |
| Article pane                      | 16  | 184 | 358 | 4837 |
| Lead paragraph block              | 28  | 196 | 334 | 116  |
| Section 1                         | 28  | 320 | 334 | 193  |
| Dock                              | 16  | 768 | 358 | 64   |

Pane open (measured): 16, 100, 358 × 487; goal chooser 32, 164, 322 × 42; the note line 32, 218, 322 × 16; contents 32, 246, 322 × 269; the other guide's row 24, 523, 338 × 52.

Meals guide (measured): opening on 4 meals: pane 16, 100, 358 × 164 folded (label, chooser 32, 128, 286 × 42, the day's bar and key 32, 182, 334 × 62, the key on two lines); article from y 276. With 3 meals the key takes one line and the pane is 24 shorter.

### 3.4 768 to 1023

The phone layout. Not checked (open point 9).

### 3.5 Under 375

No sideways scroll at 360x740 (measured: document width 360; the four goal names fit their buttons).

## 4. Scrolling

The page scrolls as one (`#scroll`, the intake's scroller). On desktop the pane sticks at the top; on a phone it sticks at the top and gains the `bar` fill behind it once the page has scrolled 4 px (`.res.stuck .bk`, opacity over `t-move`). The article's width never exceeds 70 characters for running text (`max-width: 70ch` on paragraphs).

**The current section.** While the page scrolls, the current section is the last one whose top is at or above a line: on desktop 40 px under the scroller's top, on a phone the pane's bottom plus 24. At the very end of the page the last section is current. The contents row for it is marked (5.5).

**Going to a section** (a contents row, an anchor in the address, a link from another screen): the section's top lands 16 px under the scroller's top on desktop, and 12 px under the folded pane on a phone; the pane folds first if it was open; the section's heading takes focus without scrolling again; the address gains `#<anchor>`. For 900 ms after the jump the scroll does not change the current section.

## 5. Parts

### 5.1 The frame

- Head: the round back button on a phone (the check-in's page head, check-in 3.1; named "Back to Tools"); from 1024 the back pill "Tools" (shared 9.51) before the title. Title: the guide's name (5.8).
- Who line (14/20, `ink-sky`; 16/24 from 1024): "How GymOS works out calories and macros." / "How a day’s meals are put together."
- The sidebar or dock marks Tools as the current place.

### 5.2 The article

The pane is shared 9.10's surface (mid glass, radius 28), padding 12 (16 from 1024), `display: block`.

- **Lead**: one paragraph, no heading. Padding `4px 12px 8px` (16 at the sides from 1024).
- **Section** (`section[id]`, named by its heading): padding `4px 12px 8px`; every section after the lead has 8 above, a `rule` line on top and 20 of padding under the line.
- **Heading** `h2`: display 650 20/24, tracking −.015em, flex with gap 10. In the targets guide the five steps carry their number in a disc before the words: 28 round, `field` fill, inset 1 px `edge`, display 650 14/1. Read aloud as "Step {n}: {title}". "Safety & progress" and every meals heading have no disc.
- **Paragraph**: 16/24, 8 above, `text-wrap: pretty`. `.q` is the same in `ink-2`. `.s` is 14/20 `ink-2`.
- **Small heading** `h3`: 500 12/16 `ink-2`, margin `16px 0 6px`.
- **Formula block**: margin `12px -12px 0`, padding `10px 16px`, radius 16, `field` fill, inset 1 px `rule`; each line its own block, 500 14/22.
- **Value list**: a well (shared 9.11's well surface, margin `12px -12px 0`, padding `8px 16px`) holding the key and value rows of shared 9.27: label left in `ink` with an optional small line (400 12/16 `ink-2`), value right 650, no wrap.
- **Goal card** (targets, step 4): margin `12px -12px 0`, padding `12px 16px`, radius 16, `well` fill, `wellbox` shadow. Row 1: the goal's name (display 650 16/20) and "{n} g/kg protein" (500 12/16 `ink-2`). Row 2: its sentence (14/20 `ink-2`). Row 3: three equal cells, gap 8, 8 above: each radius 12, padding `8px 4px`, `field` fill, inset 1 px `rule`, centred: the pace's name (500 12/16 `ink-2`) over its value (display 650 16/24, no wrap).
- **Food tags** (meals, Breakfast): wrap, gap 6; each 24 tall, padding `0 10px`, radius 12, `thumb` fill with the chip's edges, 500 12/24. They are not buttons.
- Wells, formula blocks and cards stand 12 px outside the text's edges, as the client page's wells do.

### 5.3 "For the example"

A well under a step: margin `12px -12px 0`, padding `12px 16px`, radius 16, `well` fill, `wellbox`. The label "For the example" (500 12/16 `ink-2`), then one line of working (500 16/24, the result 650). The line changes with the goal chosen in the pane (7).

### 5.4 The example pane

The intake's context pane (`.res`: radius 28, mid glass; padding `8px 8px 8px 16px` on a phone, 24 from 1024).

- **Targets.** Label "Example: woman, 32, 165 cm, 78 kg" (500 12/16 `ink-2`; 13 from 1024). The figure: "{kcal}" (display 650 20/24 on a phone, 28/32 from 1024, rolling, shared 10.4) and "kcal a day" (500 14/20 `ink-2`). Then, inside the fold on a phone and always shown from 1024: the goal chooser, the note line "Light activity, at the app’s standard pace." (400 12/16 `ink-2`, margin `12px 0`), the contents list (5.5), the other guide's row (5.6).
- **The goal chooser** is the in-well chooser (shared 9.42's goal choice, class `seg ch`): `field` fill, inset 1 px `rule`, radius 17, padding 3; four equal buttons 36 tall, 13 px, each with a hit area 5 px taller above and below; the thumb radius 14. Lose fat, Recomp, Maintain, Gain; Lose fat first.
- **Meals.** Label "A day with", then the same chooser with "3 meals", "4 meals", "5 meals" (opens on 4, what a new plan starts with), always visible. Under it, always visible: the day's bar and key (5.7). Then the fold: the contents list and the other guide's row.
- **The fold** (phone only): a 44 round button at the pane's right with the `down` icon, named "Contents", `aria-expanded`; the icon turns 180°. The fold is a grid row going 0fr to 1fr. From 1024 there is no button and the fold is always open.

### 5.5 The contents list

An ordered list; each row is a button 44 tall, gap 10, 500 15/20 `ink-2`, a `rule` line between rows. The current row is `ink` and 650 (weight and colour, never colour alone) and carries `aria-current="true"`.

- Targets: a 24 round number disc (as 5.2's, 12 px) for steps 1 to 5 and an empty space of the same width for "Safety & progress"; the title; at the right the example's figure for that step (400, `ink-2`, no wrap): "78 kg", "{BMR} kcal", "{TDEE} kcal", "{target} kcal", "{n} g protein".
- Meals: the six titles, no discs, no figures.

### 5.6 The other guide's row

The link row (shared 9.32), with a `rule` line 4 px above it inset 8 at each side. From targets: "How meals are planned" / "Meals a day, and what goes in each." From meals: "How targets work" / "BMR, TDEE, goals, macros, fiber and safety." It opens the other guide at its top.

### 5.7 The day's bar (meals)

Tools' proportional bar (the macro bar of the Tools results pane, Tools 5.3): a flex row, gap 2, 10 tall, each segment radius 4 with `flex-grow` equal to its share and a 4 px floor. Tones by meal, all from `lens`: Breakfast full, Lunch 55%, Dinner 28%, Snack an outline (no fill, inset 1.5 px `lens`). Under it the key, 8 above, wrap with gaps `4px 16px`, 14/20 `ink-2`: per meal an 8 px swatch in its tone, the name and its share (500 `ink`), in the day's order. The bar is hidden from assistive technology; the key carries the facts.

### 5.8 The words

Every figure is from `packages/core/src/nutrition`; the build prints the constants, not these digits. The sentences are the shipped guide's in plain words, corrected to what the app does (O511, O526, O535, O542).

**How targets work.** Lead: "GymOS sets calorie and macro targets with fixed formulas, not AI guesses. Every new goal follows five steps, in this order."

| Anchor   | Heading            | Content, in order                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| -------- | ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `vitals` | Client vitals      | "Sex, age, height, weight and activity."                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `bmr`    | BMR (resting burn) | "Calories the body uses at rest." Small heading "Formula: Mifflin–St Jeor"; "From weight, height, age and sex. Body fat % is recorded, but doesn’t change the target."; formula "BMR = 10 × weight + 6.25 × height − 5 × age + sex term", "Men + 5 · Women − 161", "Weight in kg, height in cm".                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `tdee`   | TDEE (daily burn)  | "BMR multiplied by how active the client is each week."; formula "TDEE = BMR × activity"; list Sedentary × 1.2, Light × 1.375, Moderate × 1.55, Very active × 1.725, Athlete × 1.9 (`ACTIVITY_LEVELS`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `goal`   | Goal calories      | "TDEE is nudged by the goal you pick and how fast you want to move."; "A named pace sets the target as TDEE × (1 + adjustment), then keeps it inside the safety limits. A minus is a deficit, a plus a surplus."; four goal cards (below); formula "Named pace: TDEE × (1 + adjustment), rounded, then kept inside the limits", "Your own calories: a warning below the floor for the client’s sex or past Aggressive; never under 800", "The weekly change shown is worked out from the stored target"; "Dragging Pace past the named paces warns instead of blocking, down to 800 kcal."                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `macros` | Macros & fiber     | "Protein and fat first. Carbs fill the leftover calories. Fiber is a separate gram target." Small heading "Protein by goal"; "Lowest for Maintain. The other goals need more to keep or build muscle."; list Lose fat 1.8 g/kg, Recomp 2 g/kg, Maintain 1.6 g/kg, Gain 1.8 g/kg; "For Lose fat, protein and fat count body weight only up to a BMI of 30." (O837). "Fat and carbs": Fat (default) 0.9 g/kg; Fat (minimum) 0.8 g/kg, "If calories are too low for the default"; Protein floor 1.6 g/kg, "Last resort. Very low own calories can go below both"; Carbs "What’s left", "After protein and fat take their calorie share". "Calories per gram (Atwater)": Protein 4 kcal/g, Carbs 4 kcal/g, Fat 9 kcal/g; formula "Remaining = target − (protein × 4) − (fat × 9)", "Carbs (g) = remaining kcal ÷ 4". "Fiber": "14 grams per 1,000 kcal of the calorie target (IOM Adequate Intake)."; formula "Fiber (g) = 14 × target kcal ÷ 1,000, rounded"; small "Fiber is set as a goal target. Plan totals show calories, protein, fat and carbs only."                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `safety` | Safety & progress  | "Named paces stay inside the safety limits. Your own calories warn instead of blocking."; list: Women, floor 1,200 kcal a day, "A warning below it"; Men, floor 1,500 kcal a day, "A warning below it"; Largest deficit 25% of TDEE, "Named paces stop here"; Largest surplus 15% of TDEE, same small line; Weekly change 1% of body weight, "Named paces stop here"; Your own calories, lowest 800 kcal a day, "Nothing lower can be saved". "If a target is unsafe": "The named paces (Gentle, Standard, Aggressive) are held inside the limits above. A named pace is refused only when protein and fat can’t fit its calories. Dragging Pace past the named paces warns instead, and create and save stay available. Weekly check-in suggestions are still held inside the limits. A goal’s calories stay the same until you change the goal. Applying a check-in changes the plan, not the goal." "Expected weekly weight change": "From the gap between target calories and TDEE, at about 7,700 kcal per kg."; formula "kg a week = (target − TDEE) × 7 ÷ 7,700", "A minus is a loss, a plus a gain". "After the first target": "Weekly check-ins draw a straight line through the last 3 to 6 weeks of weigh-ins and compare it with the expected rate. If a change is needed, carbs move first, then fat towards its floor. For Lose fat, protein can go down last, to no less than 1.6 g per kg of the weight that counts."; small "GymOS provides general fitness nutrition guidance, not medical advice. Use clinical judgment for clients with medical conditions." |

Goal cards (`GOAL_DELTA`, `PROTEIN_G_PER_KG`), paces Gentle, Standard, Aggressive: Lose fat, "Deficit with enough protein to protect muscle.", −10%, −20%, −25%, 1.8 g/kg; Recomp, "Mild deficit. Lose fat while keeping or building muscle.", −5%, −10%, −15%, 2 g/kg; Maintain, "Eat at TDEE to hold weight steady.", 0%, 0%, 0%, 1.6 g/kg; Gain, "Surplus to support muscle gain.", +5%, +10%, +15%, 1.8 g/kg. The minus is U+2212.

**The example's lines** (one per step, the goal's name and figures following the chooser):

| Step | Line                                                                                                    |
| ---- | ------------------------------------------------------------------------------------------------------- |
| 1    | "Woman, 32 years, 165 cm, 78 kg, light activity."                                                       |
| 2    | "10 × 78 + 6.25 × 165 − 5 × 32 − 161 = **1,490 kcal**"                                                  |
| 3    | "1,490 × 1.375 = **2,049 kcal**"                                                                        |
| 4    | "{Goal}, Standard: 2,049 × {0.80, 0.90, 1.00, 1.10} = **{target} kcal a day**, about {−0.37 kg} a week" |
| 5    | "{Goal}: 78 kg × {1.8, 2, 1.6, 1.8} g = **{n} g protein**"                                              |

Figures by goal (the shipped preview's, section 10): Lose fat 1,639 kcal, −0.37 kg a week, 140 g; Recomp 1,844, 156 g; Maintain 2,049, 125 g (no weekly clause); Gain 2,254, 140 g. The weekly words for Recomp and Gain are the preview's own.

**How meals are planned.** Lead: "Each day is built from fixed meal templates, not AI guesses. A new plan starts with three meals and one snack. Add or remove snacks in the draft."

| Anchor      | Heading       | Content                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ----------- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `overview`  | Meals per day | "Each meal’s share of the day’s calories."; a value list of the three templates (`MEAL_TEMPLATES`): "3 meals", "Breakfast 28% · Lunch 47% · Dinner 25%"; "4 meals, one snack", "Breakfast 25% · Lunch 35% · Snack 12% · Dinner 28%"; "5 meals, two snacks", "Breakfast 24% · Snack 8% · Lunch 32% · Snack 8% · Dinner 28%"                                                                                                                  |
| `breakfast` | Breakfast     | "Breakfast starts from the foods below. It can borrow a protein or a staple from lunch and dinner."; "Pattern": "Protein, staple and a drink, sometimes with fruit, yogurt or a fat. The drink is always 1 cup."; "Breakfast foods": the tags of `BREAKFAST_FOOD_NAMES` (today: Egg (whole, boiled), Egg scrambled, Omelette, Greek yogurt (plain), Granola yogurt bowl, Bran bread, Oats (dry), Black coffee, Green tea, Chai with stevia) |
| `lunch`     | Lunch         | "The biggest meal of the day."; "Pattern": "Protein, staple and a vegetable or fruit, sometimes with a fat. Olive oil is preferred."                                                                                                                                                                                                                                                                                                        |
| `dinner`    | Dinner        | "Built like lunch, from the same kind of foods."; "Pattern": "Protein, staple and a vegetable or fruit, sometimes with a fat."                                                                                                                                                                                                                                                                                                              |
| `snacks`    | Snacks        | "A new plan has one snack. Add or remove snacks in the draft."; then a "For the example" well whose label is the chosen day's name and whose line is "With 3 meals there is no snack." / "One snack: fruit, sometimes with yogurt, an egg, bread, nuts or a snack food." / "Two snacks, each built the same way."                                                                                                                           |
| `prep`      | Prep          | `PREP_PREFERENCES.summary` ("Prefer Stevia as the sweetener. Prefer olive oil for light frying when oil is needed."); small "Given to the AI as a hint for prep notes."                                                                                                                                                                                                                                                                     |

## 6. States

| State                                | What shows                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Populated                            | Sections 3 to 5. The page itself has no request: its text is static.                                                                                                                                                                                                                                                                                                                                                                                                                 |
| The workspace's paces loading        | Only the twelve pace values in step 4 breathe in their own boxes (shared 9.8); everything else reads. Nothing is inert.                                                                                                                                                                                                                                                                                                                                                              |
| The workspace's paces failed to load | In step 4, in place of the sentence, the cards and the formula: a banner (intake 5.10's, `over`, the `alert` icon, `role="alert"`): "Can’t load this workspace’s paces", "The paces are not shown until they load.", and the text button "Try again" (44 tall, underlined). The rest of the guide reads on. "Try again" loads again; when it has loaded, focus goes to the step's heading. Default paces are never shown in their place.                                             |
| The workspace sets its own paces     | Step 4's sentence becomes "This workspace sets Lose fat as a weekly change in kg. A named pace is still kept inside the safety limits, and the weekly change shown is worked out from that safe target."; the overridden cells read "−0.5 kg/wk" (`formatPaceKgPerWeek`; 13 px on a phone); the formula gains a first line "Named pace in kg: TDEE + weekly kg × 7,700 ÷ 7, rounded, then kept inside the limits". Which goals the sentence names follows the config (open point 4). |
| Page loading, page error             | None of its own: the route's shell draws at once (shared 9.57).                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Offline                              | With the guide loaded: the status toast (shared 9.62; owner, 2026-12-25, O769), also for a refetch of the config that fails after a first load. Nothing loaded: the failed state as drawn.                                                                                                                                                                                                                                                                                           |
| Long text                            | Headings and rows wrap; a contents figure never wraps.                                                                                                                                                                                                                                                                                                                                                                                                                               |

## 7. Motion, moment by moment

Tokens are shared 10's: `t-move` 240 ms, `t-ui` 390 ms, the layout spring (stiffness 260, damping 28) and the UI spring (380, 32), `out` `cubic-bezier(.16, 1, .3, 1)`. No haptics and no sound anywhere on this screen.

| Moment                             | Trigger                | What moves                                                                                                                                                                                                                                                                                                                    | Reduced motion              |
| ---------------------------------- | ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------- |
| Arrival                            | The page opens         | The pane, then the article: each from 12 px lower and transparent, on the layout spring, 40 ms apart                                                                                                                                                                                                                          | No rise                     |
| A goal or a meal count is chosen   | A chooser button       | The thumb slides on the UI spring (`t-ui`). The pane's figure rolls (shared 10.4: the old digits leave 80% of a line in 200 ms, the new arrive in 260 ms). Each example line and the snack line rise 6 px from transparent on the layout spring. The day's bar is redrawn; its segments ease `flex-grow` on the layout spring | The values swap             |
| The fold (phone)                   | The fold button        | Grid row 0fr to 1fr on the layout spring, opacity over `t-move`; the icon turns on the UI spring                                                                                                                                                                                                                              | Cut                         |
| Going to a section                 | A contents row, a link | The pane folds; the page scrolls smoothly (the browser's own smooth scroll)                                                                                                                                                                                                                                                   | The page jumps              |
| The current row changes            | Scrolling              | Weight and colour change at once; no animation                                                                                                                                                                                                                                                                                | Same                        |
| The pane's fill when stuck (phone) | Scrolled 4 px          | The `bar` fill fades in over `t-move`                                                                                                                                                                                                                                                                                         | Cut                         |
| Paces loading                      | The config is fetched  | The values breathe, 1.3 s alternate                                                                                                                                                                                                                                                                                           | No breathing, a static fill |
| Press                              | Any button             | Shared 10.3                                                                                                                                                                                                                                                                                                                   | Shared                      |

Interrupted: a second chooser press retargets the thumb and replaces the lines; a second jump replaces the first.

## 8. Interactions and keys

- Tab order on desktop: back pill, the article's own controls (only "Try again" when shown), then the pane: chooser, contents rows, the other guide's row. On a phone the pane comes first, as it is first on the page.
- Enter or Space on a contents row goes to the section and moves focus to its heading. Escape on a phone folds an open pane and returns focus to the fold button.
- The chooser's buttons are plain buttons with `aria-pressed`; arrow keys are not bound.
- Arriving with an anchor in the address opens on that section with focus on its heading. Without one, nothing takes focus.
- Back (the button, the pill, the sidebar's Tools) returns to Tools, with focus on its help button (Tools 5.11).
- No gestures. No soft keyboard: the page has no field.

## 9. Accessibility

| Element               | Name, role, state                                                                   |
| --------------------- | ----------------------------------------------------------------------------------- |
| Page                  | `main` named by the title                                                           |
| Article               | `article` named by the title; each section a region named by its heading            |
| Step heading          | "Step {n}: {title}"; the disc is hidden                                             |
| Example pane          | `aside` named "Example and contents"; on the meals guide "Meals a day and contents" |
| Chooser               | A group named "The example’s goal" or "Meals a day"; buttons with `aria-pressed`    |
| Contents              | An ordered list of buttons; the current one `aria-current="true"`                   |
| Fold button           | "Contents", `aria-expanded`, `aria-controls`                                        |
| Day's bar             | Hidden; the key is read                                                             |
| Paces failed          | `role="alert"`                                                                      |
| The example's figures | Not announced as they change (they follow the user's own press)                     |

Touch targets: every button is at least 44 tall or has a 44 tall hit area (the chooser's buttons are 36 with a 5 px overhang each way; measured: none under 44 by the hit area). Contrast: the tokens are the approved ones; no pair was computed for this screen (open point 8). Right to left and system text size: not specified (open point 7).

## 10. Data mapping

| Element                                                                 | Source                                                                                                                                                                                                                                                                                                                                                 |
| ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Step titles                                                             | `OVERVIEW_STEPS` (`nutrition-criteria/overview-steps.ts`); keys `vitals`, `bmr`, `tdee`, `goal`, `macros` are the anchors                                                                                                                                                                                                                              |
| Multipliers, pace percentages, protein, fat, fibre, floors, caps, 7,700 | `ACTIVITY_LEVELS`, `GOAL_DELTA`, `PROTEIN_G_PER_KG`, `FAT_G_PER_KG_DEFAULT`, `FAT_G_PER_KG_MIN`, `PROTEIN_G_PER_KG_MIN`, `KCAL_PER_G`, `FIBER_G_PER_1000_KCAL`, `CALORIE_FLOOR_KCAL`, `COACH_OVERRIDE_KCAL_MIN`, `MAX_DEFICIT_FRACTION`, `MAX_SURPLUS_FRACTION`, `MAX_WEEKLY_BW_FRACTION`, `KCAL_PER_KG`                                               |
| The workspace's paces                                                   | The public config, as shipped (`usePublicConfig`, `weeklyDeltaKgFromPublicConfig`, `formatPaceKgPerWeek`, `formatPacePct`)                                                                                                                                                                                                                             |
| Meal shares, breakfast foods, prep line                                 | `MEAL_TEMPLATES`, `BREAKFAST_FOOD_NAMES`, `PREP_PREFERENCES.summary`                                                                                                                                                                                                                                                                                   |
| The example's figures                                                   | The shipped calculation run on the fixed example body (woman, born so that she is 32, 165 cm, 78 kg, activity 1.375, Standard pace, each goal): `computeTargets` through the goal preview. The file prints the values that path returned on 2026-12-20; the build calls the same code so the example can never disagree with the engine (open point 2) |

No new route, table or column. Anchors: the six targets anchors and the six meals anchors of 5.8 are fixed; a link is `/tools/targets#goal`. The old tab names `calories` and `goals` were never addresses and are not kept.

## 11. What was left out, and why

- The tabs, and the "Layer 1" and "Layer 2" badges (S10 spec).
- A contents list without the example (direction 1, not picked).
- Fat, carbs and fibre in grams for the example: the fixture holds no such figure, and the file computes nothing.
- BMI: the shipped guide has no BMI text (Tools open point 2).
- A link from each step to its calculator: not asked.

## 12. The rulings this design records

| Ruling | His words, 2026-12-23                                                                                                                                                                                                                                                    |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| O493   | "2, worked example (Recommended)"                                                                                                                                                                                                                                        |
| O495   | "Keep all three (Recommended)". Its point about this guide, the line about measured body fat, is replaced by O526                                                                                                                                                        |
| O511   | "Use the new words (Recommended)": the breakfast, lunch, dinner, snack and prep words of the meals guide, corrected to match the engine (5.8)                                                                                                                            |
| O526   | "Use the new words (Recommended)": sentences in both guides corrected to what the app does (5.8). It replaces the dinner line and the one-snack line of O511. O535 changes some of these texts again                                                                     |
| O535   | "Use the new words (Recommended)": the last corrections to both guides (5.8). Check-ins draw a straight line through the weigh-ins, and no screen could add or remove snacks then; the plan page can now, so that line is back. The other changes are shorter or clearer |
| O542   | "Use the new sentence (Recommended)": the goal's calories sentence in "Safety & progress" (5.8). Applying a check-in changes the plan, not the goal                                                                                                                      |

## 13. Acceptance

The build matches the file at 390x844, 1100x760 and 1440x1000, in light and dark, for both guides, in every state of section 6 and moment of section 7, except the defects in 14.3. Every figure on the page is read from `packages/core` (a test fails if a constant changes and the page does not). The anchor test of the S10 spec passes for all twelve anchors. The example's figures equal the shipped calculation's for the example body.

**Truth check.** The boxes in section 3 were measured from the file (sha256 above) in headless Chromium (Playwright 1.64) at the three sizes. Compared with the file's CSS line by line: the deck's grid, the pane's paddings, the heading and its disc, the formula block, the goal card and its cells, the tags, the chooser, the contents row, the bar and its tones. Not compared: the shared parts' own values, which stand as the shared doc has them.

## 14. Notes on the file

### 14.1 How the file is put together

One script draws both directions and the instructions page; in this file `KIND` is `guides` and `DIR` is `2`. Branches on `DIR=='1'` and on the meal page are dead here. The CSS above the line `.seg button{line-height:20px}` is the intake prototype's, then the client page's rich text rules and Tools' bar rules, unchanged; everything after is this screen's.

### 14.2 Behaviours of the file to know

- The approved Tools prototype is embedded whole (`#cp`) only so the guide can be opened from its panel; its two link rows are caught. It is not part of this design.
- The workspace's paces in the proto switch (−0.25, −0.5, −2 kg a week for Lose fat) are demo values. The example keeps the app's own figures in every workspace, and its note says so (O526, O535).
- The 900 ms "Try again" wait is the file's.

### 14.3 Prototype defects not to copy

- The intake's CSS sets tabular figures on some parts; build normal figures (shared 5).
- `.seg button{line-height:20px}` and the roll box's `padding-bottom: .14em` are the file's fix for clipped descenders (issue 615); use the shared values once that issue is fixed.
- The example's numbers are typed into the file; the build computes them (section 10).
- On a phone, a value beside a long small line ("What’s left", the protein floor) runs 8 to 10 px past its box; keep it inside.
- On a phone the meals pane is 140 tall (164 with a snack) when stuck, because the bar's key stays; kept as drawn (open point 6).

## 15. React Native equivalents, in one place

The phone layout is the native one: a stack screen with the kit's page head, a `ScrollView` with the pane as a sticky header (the blur mounted only while stuck, as the client page's pinned bar), the fold a measured height on the layout spring, the chooser the kit's segmented control, the roll the kit's. Going to a section is `scrollTo({y, animated: true})` from each section's measured `y`. Springs are `withSpring` with the same stiffness and damping. Native is built after every web screen (the owner's order), so nothing here is checked on a device.

## 16. Open points

For the owner. Each gives the file's current choice.

1. The sentences are the shipped guide's rewritten in plain words (S10 spec, Guides 4). The Tools panel reads the same step words from code (Tools 5.12, its open point 1), so the panel and this page must change together. The file's sentences until he rules on the panel's.
2. The example body (a woman, 32, 165 cm, 78 kg, light activity, Standard pace): the intake prototype's demo client. Whether the example is fixed, or follows a client when the guide is opened from that client's goal form: fixed, in the file.
3. Closed by O526: body fat never changes a target, so the text says so and the Katch–McArdle part is gone.
4. A workspace with its own paces: the sentence names "Lose fat" in the file; the shipped text says "Lose/Gain". Which goals it names when only some are overridden: not specified.
5. Offline, and a refetch of the config that fails after a first load: ruled 2026-12-25 (O769): the status toast (shared 9.62). With nothing loaded, the failed state as drawn.
6. The meals pane on a phone keeps its key while stuck (140 tall of 844).
7. Right to left, and the system's larger text sizes: not specified.
8. Contrast pairs for this screen's own parts (the number disc, the outline tone of the bar, `ink-2` in a cell): not computed.
9. 768 to 1023 and tablets: the phone layout, not checked.
10. Deep links from the goal form, the intake and the plan editor (S10 spec, Guides 3): the anchors exist; the screens that link, and whether they open this page or the Tools panel on that step (Tools 8.3, its open point 8), are not specified.
11. Not checked by anyone: Safari, Firefox, a real phone, a screen reader, 200% zoom.
