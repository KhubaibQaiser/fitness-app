# Plan (S06): Glass Deck design

**The prototype wins.** [`prototype.html`](prototype.html) in this folder is the approved design, a byte-for-byte copy of v3 (sha256 `56266a73e36c62ae91e74c20107c6ca0fa4841c68049108550e560da5ee318da`; the same file is [`../../screens/plan.html`](../../screens/plan.html)). Where this text and the file disagree, the file wins, except where this text says the file is wrong (14.3), for the parts that wait on ADR-0024 (11), and for the numbers (below).
**Except the rows.** For the meal and option rows (3.2, 5.4, 5.5) and the option sheet's food names (5.8), [`rows-v1/direction-a.html`](rows-v1/direction-a.html) wins over the prototype: the owner picked direction A on 2026-12-18 (O401).
**Except the layout, once approved (v4).** For the page's layout from 1024 (3.2, 3.3, 3.8) and where the "Kept out" and "Versions" wells sit (5.6), [`../../screens/plan-v4.html`](../../screens/plan-v4.html) is the proposed file: direction A with the side column removed, after the owner's words "Drop Plan's side column too" (O412, 2026-12-18). **Superseded before approval by v5 (O415, 2026-12-19).**
**Except the layout, the options and the head (v5, approved).** For the layout from 1024, the meal's options, adding and removing options, the head's caption and actions, the More menu and the side wells, [`../../screens/plan-v5.html`](../../screens/plan-v5.html) and section 17 are the design, after his review of v4 (O415). **State: approved 2026-12-19 (O416), with compact meal tabs; open points 34 to 47 ruled as recommended.** PR 440 is rebuilt to match (17.14).
**Except saving (v6 and v7).** One "Save" for the whole plan (owner, 2026-12-25 to 2026-12-29: O783, O785, O787 to O799, O816 to O819, O826, O827): [`../../screens/plan-v6.html`](../../screens/plan-v6.html), [`../../mocks/S06/plan-v7.html`](../../mocks/S06/plan-v7.html), [`../../mocks/S06/plan-v7-late-states.html`](../../mocks/S06/plan-v7-late-states.html) and section 18 are the design for how a draft's changes are saved, and replace "saved at once" in 5.8 and 17.7. The contract is [`docs/specs/plan-one-save.md`](../../../specs/plan-one-save.md).
**Except snacks and a new draft (v8).** Adding and removing a snack, the reason a coach gives, and "Start a new draft" (owner, 2026-12-29: O804 to O815, O825): [`../../mocks/S06/plan-v8-snacks-new-draft.html`](../../mocks/S06/plan-v8-snacks-new-draft.html) and section 19 are the design.
**The proto controls are not the design.** The dashed "proto" pill and its panel (theme, replay the arrival, slow motion, reduced motion, long name, phase marks, reset, the four goal types, the thirteen states) and the dashed "glass" pill (the glass tuner) only exist to judge the prototype. Build none of it. Not the design either: the dashed monospace "phase 2" marks; the stand-in sheet that every flow with its own screen opens ("Stand-in. This flow is its own screen and gets its own prototype. Nothing is saved." with Back); the scripted chat; the timed generation; the in-page refit after a snack change (it stands in for the solver); every food, amount, date, weight and adherence figure (demo data).

- **State:** approved 2026-12-09 by the owner as the v3 file stands (O315): "rest looks good to me. approved from my side", after his two changes to v2 ("client name shouldnt be that highlighted at the top. it can go in the header"; "the UI shouldnt be specific to weight loss"), which v3 draws.
- **What this screen is.** The plan editor, route `/clients/{clientId}/plan` (S06 "Editor"). The client page's Plan section (the S06 "Plan tab", route `/meal-plan`) is the client page's and stays as [`../client-page/design.md`](../client-page/design.md) 5.9; its action opens this screen.
- **Shared parts:** colour (with `veil` and `bar`), sky, glass at the values that ship (4.2), type, spacing, radii, icons (section 8; this screen's own shapes are in 5.14), the segmented control and the dock (9.1, 9.3), buttons and press (9.2), the sheet (9.6), the empty note (9.7, in the flow as 9.27), skeletons (9.8), the round header button (9.21), the pinned bar (9.22, with this screen's differences in 5.1), the menu (9.25), the smaller page parts (9.27: well heading with an action, wells, the in-flow empty note, the client page's macro bar), the desktop shell (9.33), and the parts this screen adds: the amount stepper (9.52), the check row (9.53), the confirm dialog and the danger button (9.54), the change mark in a row (9.55) and the stage line (9.56); motion (10, with 10.16 for this screen), breakpoints and accessibility are in [`../shared/design.md`](../shared/design.md) ("shared" below). This file names them and adds only what is the Plan's.
- **How values were found:** read from the file's CSS and JavaScript. "Measured" means read from the file's layout in headless Chromium (Playwright from `apps/web`) at the stated size, after the fonts had loaded (`document.fonts.check` true for Onest and Schibsted Grotesk), with no safe areas, with the file's reduced-motion switch on (`#rm=1`) so that the arrival had ended, on 2026-12-10 by the docs writer. "Designer's notes" means the v3 notes, or the v1 and v2 notes where v3 did not change them. "Computed" means worked out from the file's own CSS or script. "Shipped" means read from the code on `main` at 76a5cf49. Anything the file does not give says "not specified in the prototype" and is listed under [Open points](#16-open-points).
- **Superseded:** the look of the S06 spec ([`../../screens/s06-plan.md`](../../screens/s06-plan.md)) for the editor and Review & publish, where it conflicts with this file: no seven-day week, no day chips and no "Day vs target" column; meals with one to three options; a draft always starts at three meals and one snack (no meals-per-day choice). The spec's routes, owned paths and budgets stay the record; the spec is updated in the same pull request as this doc.
- **Glass.** The file opens with its tuner at the owner's values, opacity x0.50, blur x0.25, saturation x1.00 (O265), which are the app's own values (shared 4.2) except top glass, which the app draws at its full strength (O549).
- **Every nutrition number comes from the engine.** Meal shares, option totals, "in range" and the percentage off, the macro grams and every food's energy are worked out in `packages/core` and sent by the API. The prototype sums them in its own script from a demo food table, and refits portions after a snack change with a simple step search; **the build must not copy the prototype's maths.** No language model produces energy or macros, and a plan stays a draft until a coach publishes it (AGENTS.md, ADR-0001).
- **Two kinds of owed work.** Much of what is drawn runs on the API today; some needs API or engine work with no database change (10.2); the parts the file marks "phase 2" wait on ADR-0024, which is only proposed (pull request 385), and are not specified here as buildable (11).

## 1. Purpose

The Plan screen shows the coach the plan as the client gets it, in its status, and lets the coach tune a draft and sign it off knowingly. It answers, in order: which version is the client on, what does a day hold, is every option in range and free of the client's allergens, and how did earlier versions go.

The idea, from the designer's notes: **the plan is the page.** The pinned bar carries the client's name; the page's one heading is the plan (its name or "Version n"). A day is the meals in order, each with one to three interchangeable options at matching energy, each option one row that opens it. A change in a draft made from a check-in shows inside the rows, not in a side panel. The side column holds what keeps the plan safe and how each version went. Nothing reaches the client until the coach publishes (designer's v2 note, the owner's pick "New draft to review (Recommended)").

## 2. The real flow today (code on `main`)

Line references are to `main` at 76a5cf49.

### 2.1 The shipped screen

- Routes: web `apps/web/app/(coach)/clients/[clientId]/plan/page.tsx` renders `PlanScreen` (`packages/app/src/features/plan/index.tsx`); `.../meal-plan/page.tsx` renders the client page's Plan tab (`ClientDetailScreen tab="plan"`).
- `PlanScreen` (`index.tsx:31-158`) reads `useClientDetail`, picks the preferred plan (`pickPreferredPlanId`), reads `usePlan`, and holds `day` (1 to 7), `mealCount` (3, 4 or 5) and the selected plan.
- States: a skeleton while loading (`PlanSkeleton`); "Could not load." with retry; without a plan, a page header "Meal plan" / "7-day generation from goal targets" and either "Set a goal first. The plan is generated from its targets." with "Set a goal", or a card with the kcal, a "Meals per day" segmented control ("3 meals", "+1 snack", "+2 snacks") and "Generate 7-day plan" ("Generating…" while it waits). A safety-gate refusal shows `OverridePrompt` (reason of at least 5 characters, "Give at least 5 characters so the audit log is useful", "Override and generate").
- `PlanEditor` (`plan-editor.tsx`): back button, the title header with rename (`plan-title-header.tsx`), a status badge, a versions control, "AI suggestion. Review before publish", "Download PDF", "Regenerate" (with "Create draft v{n}"), the day's kcal and macros against the targets with a percentage chip, "Customized day" / "Matches daily template", meals with item cards (`plan-item-card.tsx`: food, grams, a stepper "Smaller portion" / "Bigger portion", "Swap food", "Override macros" with four fields), "Add food", "Regenerate meal", and the publish confirm (`plan-publish-confirm.tsx`: "Review before publish", "Publish with off-target totals", "I reviewed this plan. Publish").

### 2.2 The APIs the design is built on

- `GET /v1/clients/{clientId}` (`apps/api/src/routes/clients.ts`): `client.name`, `goal` (`preset` LOSE, GAIN, MAINTAIN or RECOMP; `expectedWeeklyDeltaKg`, signed, negative is loss; `targetWeightKg`), `dietaryProfile`, `plans`.
- `GET /v1/clients/{clientId}/meal-plans` (`listPlans`, `apps/api/src/routes/plans.ts:46-62`): every version newest first (`PlanVersion`, `apps/api/src/schemas.ts:946-976`): `version`, `title` (nullable), `status` (PUBLISHED is the live one, at most one), `targets`, `publishedAt` (kept by a superseded version), `createdAt`, `mealCount` (3, 4 or 5, nullable), `checkIn` (`id`, `scheduledFor`; the check-in whose adjustment made the version).
- `GET /v1/meal-plans/{id}` (`PlanWithItems`): the plan and its items: `day` (1 to 7), `mealIndex`, `mealSlot` (breakfast, lunch, dinner, snack), `mealName`, `foodId`, `foodName`, `portionGrams`, macros, `macrosSource` (`food_db` or `coach_override`), `prepNotes`, `position`.
- `GET /v1/meal-plans/{id}/drift` (`PlanDrift`): per day 1 to 7 its totals, `fiberG`, `empty`, `inBand`; `daysInBand`; `kcalTolerancePct` and `macroTolerancePct` (the tenant's, `manifest.aiConfig`, default 5); `allergenCheck` (`solvedWith`, `checkedAgainst`, `conflicts` with `itemId`, `foodName`, `day`, `mealIndex`, `allergen`).
- `GET /v1/meal-plans/{id}/diff` (`PlanDiff`): against the live version: per day, slot and food, `kind` (portion, added, removed), `fromGrams`, `toGrams`, `kcalDelta`.
- `POST /v1/clients/{clientId}/meal-plans/generate` (`plans.ts:134-187`): body `mealCount` (3, 4 or 5, default 3) and `override.reason` (5 to 500 characters). Errors: 403 `BLOCKED_REQUIRES_OVERRIDE` (with the gate's reasons), 429 `QUOTA_EXCEEDED`, 422 for other failures (`SOLVER_FAILED`, `NO_ACTIVE_GOAL`, `CLIENT_PROFILE_INCOMPLETE`).
- `PATCH /v1/meal-plans/{id}` ops (`schemas.ts:300-337`): `set-portion` (grams 1 to 3000), `swap`, `remove`, `add` (day, meal index, slot, food, grams), `override-macros`, `apply-day-to-week`, `set-title` (at most 50 characters).
- `POST /v1/meal-plans/{id}/days/{day}/meals/{mealIndex}/regenerate`; `POST /v1/meal-plans/{id}/publish` (`reviewed: true`, `acknowledgeDrift`, `shown`; 409 `PLAN_CHANGED` when `shown` is not what the plan holds; 422 `ALLERGEN_CONFLICT`, `DRIFT_ACK_REQUIRED`, `PLAN_EMPTY`, `REVIEW_REQUIRED`, `PLAN_NOT_PUBLISHABLE`); `DELETE /v1/meal-plans/{id}` (a draft only, else 422 `PLAN_NOT_DISCARDABLE`); `GET /v1/meal-plans/{id}/diet-plan.pdf`.
- Meal shares: `MEAL_TEMPLATES` (`packages/core/src/nutrition/solver.ts`): 3 meals .28, .47, .25; 4 meals breakfast .25, lunch .35, snack .12, dinner .28; 5 meals .24, .08, .32, .08, .28. The file's shares are the same.
- Check-ins (`adherenceRating` 1 to 5, nullable), vitals (`recordedOn`, `weightKg`) and `GET /v1/clients/{clientId}/progress` (check-ins, vitals and plan publishes on one time axis).

## 3. Layout

### 3.1 Phone, designed at 390x844

The client page's pane (client page 3.1): `position: absolute; inset: calc(safe-t + 8px) 16px calc(safe-b + 92px)`, radius 28, near glass `g2`, clipping; inside it the scroller (`overflow: hidden auto`, no scroll bar, `overscroll-behavior: contain`, padding `0 12px 12px`). Text sits a further 12 in (`.in`), so text is 24 in from the pane's edges and wells 12 in.

Measured at 390x844, live plan (scroll height 1765 in v3; 2522 with the direction A rows and their six-food demo options, O401):

| Part              | x   | y   | Width | Height | Notes                                                                                                                     |
| ----------------- | --- | --- | ----- | ------ | ------------------------------------------------------------------------------------------------------------------------- |
| Pane              | 16  | 8   | 358   | 744    |                                                                                                                           |
| Strip             | 16  | 8   | 358   | 44     | back button 24, 8, 44 × 44; More (drafts only) 322, 8, 44 × 44                                                            |
| Name in the strip | 72  | 20  | 103.4 | 20     | "Demo client 8"; "Meal plan" at 183.4, 62.2 wide                                                                          |
| Head row          | 40  | 60  | 310   | 32     | h1 "Version 3" 120.7 × 32; chip 168.7, 64, 53.1 × 24; caption 273.6, 66, right-aligned                                    |
| Energy            | 40  | 108 | 310   | 48     | "1,890" 145.2 wide                                                                                                        |
| Macro bar         | 40  | 172 | 310   | 8      |                                                                                                                           |
| Key               | 40  | 190 | 310   | 44     | two lines                                                                                                                 |
| Actions           | 40  | 250 | 310   | 46     | "Start a new draft" 256 × 46; PDF 304, 250, 46 × 46                                                                       |
| Meals             | 28  | 316 | 334   | 1726   | direction A (O401, measured in its file): Breakfast 463 tall, Lunch 431, Snack 411, Dinner 385; 12 apart                  |
| Meal title line   | 40  | 316 | 310   | 24     | its well 6 below: 28, 346, 334 × 129                                                                                      |
| Option            | 44  | 350 | 302   | 212    | direction A: a card for each option, here six foods; first line 28 tall, letter disc 44, 362, 28 × 28; foods from 84, 398 |
| Side column       | 28  | 987 | 334   | 774    | 20 below the meals; wells 166, 166, 282, 136 tall, 8 apart                                                                |
| Dock              | 16  | 768 | 358   | 64     | shared 9.3; the file draws four items (14.3)                                                                              |

Draft from a check-in (`both`, scroll height 2075): the head row wraps (caption 189.8, 100, 160.2 wide, on a second line), so the head is 60 tall; the line under the key 40, 278, 310 × 96 (four lines); actions at y 390; meals from 456; each "Add an option" row 44 tall; "Add a snack" 40, 1328, 310 × 28; side from 1376.

Needs review: the safety line at 40, 60, 310 × 40 (two lines), the head row at 108.

### 3.2 Desktop, designed at 1440x1000

The file draws only the sidebar shell (designer's v2 note): the sidebar 16, 16, 216 × 968 and the brand 42, 44 as shared 9.33; the pane from x 248 to 16 from the window's right, from y 16 to 16 from its bottom (`.stage{inset: 0 16px 0 248px}`, `.pane{inset: 16px 0}`). Inside the pane the scroller's padding is `0 12px 24px` and text is 20 in from the wells (`--in: 20px`).

From 1024 the meals stack in one column (`display: flex; flex-direction: column`, gap 20) and a meal's options sit side by side in its well (`grid-template-columns: repeat({n}, minmax(0,1fr))`, n the number of options), with a 1 px `rule` line between them and 20 padding on each side of it ([direction A](rows-v1/direction-a.html), O401; it replaced v3's two-up meal grid). From 1280 the page is two columns: the main column `minmax(0,1fr)` and a 360 side column, column gap 24, `align-items: start`; the head and the meals in column 1; the side in column 2, rows 1 to 3, 16 below the top; a note (`.full`) spans both. **v4 (O412): no side column at any width; see 3.8. Superseded by v5 (O415, approved O416): a side column from 1024, 300 wide, 360 from 1280; see 17.2.**

Measured at 1440x1000, live plan (v3: no scroll, content 968 tall; direction A: content 1332 tall, so the page scrolls, O401):

| Part              | x    | y   | Width | Height | Notes                                                                         |
| ----------------- | ---- | --- | ----- | ------ | ----------------------------------------------------------------------------- |
| Pane              | 248  | 16  | 1176  | 968    |                                                                               |
| Strip             | 248  | 16  | 1176  | 56     | back 264, 22, 44 × 44; More 1364, 22 (drafts)                                 |
| Name in the strip | 312  | 32  | 116.3 | 24     | 18/24; "Meal plan" 436.3, 34                                                  |
| Head row          | 280  | 80  | 728   | 40     | h1 155.2 × 40; chip 443.2, 88; caption right-aligned at 931.6, 90             |
| Energy            | 280  | 136 | 728   | 56     | "1,890" 169.3 wide                                                            |
| Macro bar         | 280  | 208 | 728   | 8      |                                                                               |
| Key               | 280  | 226 | 728   | 20     | one line                                                                      |
| Actions           | 280  | 262 | 728   | 56     | "Start a new draft" 280 × 56; PDF 568, 262, 56 × 56                           |
| Meals             | 260  | 338 | 768   | 986    | direction A: one column, Breakfast 251 tall, the others 225, 20 apart         |
| Option            | 276  | 373 | 348   | 212    | direction A: Breakfast's A and B side by side, 368 apart; foods from 316, 421 |
| Side column       | 1052 | 88  | 360   | 778    | wells 174, 174, 282, 124 tall, 8 apart                                        |

Draft from a check-in: the line under the key 280, 262, 468.2 × 72 (44 characters wide); actions at 350; meals from 426; "Add a snack" 280, 924.

**Where the column sits in the sidebar shell.** The file's content edge, x 248, is shared 9.33's. The file does not draw 9.33's page header (the 48/52 title over a 16/24 line from y 24): the Plan's heading is inside its glass pane, in a 56 px pinned strip and a 36/40 h1, and the pane starts at y 16, as the client page's opened card does. Build it as drawn. Whether a later pass puts a shell page header above the pane is not specified in the prototype (open point 1). The file lets the pane fill to 16 from the right at every width; its largest width under the wide-window rule (O283) is not specified (open point 2).

### 3.3 Compact desktop, 1024 to 1279 (measured at 1100x760)

Pane 248, 16, 836 × 728; head 772 wide; meals in one column, 812 wide, a meal's options side by side (O401); the side column below the meals at full width (812 wide; wells 174, 174, 222, 124; its y and the content height, 714 and 1440, are v3's and grow with the direction A rows); the scroller scrolls. Everything else as 3.2.

### 3.8 Layout v4: one column at every width (O412, superseded by v5)

**Superseded before approval by section 17 (O415).** Kept as the record of what v4 drew.

Source: [`../../screens/plan-v4.html`](../../screens/plan-v4.html), its CSS block marked "V4"; measured on 2026-12-18 in installed Chrome (Playwright), fonts loaded, `#rm=1`. Everything not named here is 3.1 to 3.7 and direction A unchanged.

- **No side column at any width.** The 1280 grid of 3.2 is removed (`.pg{display:block}` from 1280). The page is one column: the head, the meals, then the details wells (5.6). The head and the meals take the pane's full inner width.
- **The details wells, from 1024:** a grid under the meals, `grid-template-columns: repeat(auto-fit, minmax(min(100%, 300px), 1fr))`, gap 8, `align-items: start`, 24 below the meals (20 on the phone, as before). Two wells sit side by side when both fit (every desktop width the file has); one well alone spans the row. Under 1024 they stack, as 3.1 already drew.
- **A well 640 or wider** (a container query on the well, `container-type: inline-size`) lays its key-value rows out as three equal columns, column gap 32, the label (`ink-2`) over the value (500, left-aligned), gap 2, no rule lines, so no row stretches across the pane. Narrower, the rows are 5.6's.
- **The pane** keeps O346 item 2: from 1024 it fills to 16 from the window's right, capped at 1176 wide (`inset: 16px max(0px, calc(100% - 1176px)) 16px 0` inside the stage); the rest of a wider window is sky (O283). This cap is the build's (`PLAN_PANE.maxWidth`), drawn here for the first time; whether it stays now that the page is one column is open point 31.
- **The shell** is the one on `main` (shared 9.3, 9.33): five items with Inbox; from 1024 the brand and the compact toggle (28 × 28 at 184, 42; at 34, 42 when compact, the chevron turned 180°). Compact: the sidebar 64 wide and the content from x 96; only those two widths are from the code, the rest of the compact look is a stand-in. The stage starts at the content start, so the pane moves with it.

Measured, live plan (version 3, so both wells show):

| Size, state            | Part             | x   | y    | Width   | Height   | Notes                                                      |
| ---------------------- | ---------------- | --- | ---- | ------- | -------- | ---------------------------------------------------------- |
| 390x844                | Pane             | 16  | 8    | 358     | 744      | unchanged from 3.1                                         |
| 390x844                | Meals            | 28  | 364  | 334     | 1726     |                                                            |
| 390x844                | Wells            | 28  | 2110 | 334     | 456      | Kept out 166, Versions 282, 8 apart; content 2570 tall     |
| 1100x760               | Pane             | 248 | 16   | 836     | 728      |                                                            |
| 1100x760               | Head row, energy | 280 | 108  | 772     | 40, 56   | the head is the inner width                                |
| 1100x760               | Meals            | 260 | 366  | 812     | 986      |                                                            |
| 1100x760               | Wells            | 260 | 1376 | 402+402 | 174, 282 | side by side, 8 apart; content 1666 tall                   |
| 1440x1000              | Pane             | 248 | 16   | 1176    | 968      |                                                            |
| 1440x1000              | Head row         | 280 | 108  | 1112    | 40       | energy 164, macro bar 236 (1112 × 8), key 254, actions 290 |
| 1440x1000              | Meals            | 260 | 366  | 1152    | 986      | a meal's two options 576 each                              |
| 1440x1000              | Wells            | 260 | 1368 | 572+572 | 174, 222 | Kept out 260, Versions 840; content 1598 tall              |
| 1440x1000, first draft | Kept out (alone) | 260 | 1632 | 1152    | 122      | three columns, each row 352 × 58                           |
| 1440x1000, compact     | Pane             | 96  | 16   | 1176    | 968      | sky from 1272 to 1440 (the cap)                            |
| 1920x1080              | Pane             | 248 | 16   | 1176    | 1048     | sky from 1424                                              |

No sideways scroll at 390, 1100, 1440 or 1920. Motion: nothing new. The arrival (7.1) still lifts the head, the meals and the wells as three blocks, in that order; the compact toggle is the shared one (9.33) and moves the pane with no transition in the file (shared, as shipped).

### 3.4 768 to 1023

The phone layout inside a 520 wide app column centred in the window (`.app{max-width: 520px}`; computed: pane 488 wide). The dock as the phone's (shared 9.3).

### 3.5 Under 360 px

`max-width: 359px`: the h1 24/28, the energy figure 40/40. Measured at 320x700: pane 16, 8, 288 × 600; h1 103.5 × 28; option row 232 wide; nothing scrolls sideways.

### 3.6 The sky, the veil and the light behind the glass

The shared sky (shared 3) with the `veil` over the whole window at every width (the file has no desktop veil gradient; Tools' is different, Tools doc 3.6). The light behind the glass (shared 2.4, `need`) follows the state, its opacity over 500 ms `linear`: `clear` for live, no plan, no goal, loading; `draft` for a draft, generating and the locked trial; `flag` for needs review; `overdue` for the safety gate, failed and error.

### 3.7 z-order

Back to front: sky (0); the app (1): the pane, with the strip at z 6 inside the scroller, the sweep (8) and the stamp (9) inside the pane; the dock or sidebar (20), the brand (21); the scrim (50); the sheet and the menu (51); the dialog's scrim (60); the dialog (61). The glass tuner (60) and the proto controls (80) are not the design.

## 4. Scrolling

One scroller, the pane's. The strip is sticky at the top (z 6); it bleeds over the scroller's padding (`margin: 0 -12px`). When `scrollTop` is greater than 56 (a fixed threshold; measured: 56 rests, 57 pins) the pane takes the stuck look of shared 9.22 on the strip alone: `bar` fill, `blur(22px) saturate(1.6)` at the base glass values (scaled by the tuner), `box-shadow: 0 1px 0 edge, 0 16px 24px -20px lift-sh`. There is no sections row. The side column scrolls with the page (no sticky part). A sheet's body scrolls inside the sheet (shared 9.6). Nothing scrolls sideways at any measured width.

## 5. Parts

### 5.1 The strip

Shared 9.22's strip, 44 tall (56 from 1024, padding `0 24px`), with the back button (shared 9.21, `left` icon, margin `0 4px 0 -8px`) and, on a draft only, the More button (9.21, `dots`, margin-right −8). **The state slot differs from 9.22:** v3 shows the peek at all times and never the state: the client's name (16/20 display 650 `−.01em`, 18/24 from 1024, one line with an ellipsis; measured at 390x844 with a long name: 215.8 wide, cut) then "Meal plan" (14/20 `ink-2`, not shrinking), gap 8. The state words (9.22's `kind`) are not shown; the state is the chip in the head (designer's v2 note: "Live" was shown twice). No crossfade happens when the bar pins.

### 5.2 The safety line

When the dietary profile holds a severe allergy: under the strip, 8 below, text-inset, flex, gap 6, 14/20 weight 500 `flag`, a 16 px `alert` (stroke 2.2, 2 down): "Severe allergy: {allergen}. Kept out of every plan." Hidden while loading and on error. (Client page 5.2's safety line.)

### 5.3 The head

All text-inset (40 on the phone, 280 at 1440).

1. Head row (`.pl-h`): flex, wrap, items centred, gap 8, `min-height: 32px`, 8 below the strip: the h1, the plan's name or "Version {n}" (28/32 display 650 `−.02em`; 36/40 from 1024; 24/28 under 360; wraps anywhere); the chip; the caption (14/20 `ink-2`, `margin-left: auto`, right-aligned).
2. Chip (raised chip, shared 4 and client page 5.6): live "Live" with a filled dot; needs review "Needs review" in `flag`; every draft "Draft" with a hollow dot (`inset 0 0 0 1.5px currentColor`).
3. Caption: live "since {6 Aug}"; draft from a check-in "from the {30 Jul} check-in"; needs review "live since {6 Aug}"; a draft started from a version "from version {n}"; a new draft "made today". With a plan name the caption starts "version {n}, ".
4. Energy (`.metric`), 16 below: "{1,890}" (48/48 display 650 `−.03em`, normal figures (O200); 56/56 from 1024; 40/40 under 360), "kcal" (20/24 display 650), "a day" (14/20 `ink-2`); baseline-aligned, gap `0 8px`, wraps.
5. The macro bar, 16 below, and its key, 10 below: the client page's (shared 9.27): parts by energy share (4, 4 and 9 kcal per gram) at 85, 45 and 20%; key "**{p} g** protein", "**{c} g** carbs", "**{f} g** fat", "**{fi} g** fibre". Named "Share of the day's energy: protein {p} percent, carbohydrate {c} percent, fat {f} percent".
6. A line, 16 below, at most 44 characters wide, 16/24 `ink-2`, `text-wrap: pretty`:
   - a draft: "The client cannot see this version until you publish.";
   - a draft from a check-in: "{120} kcal a day less than version {n−1}. The same meals with {5} portions resized and {1} food removed, marked below. Version {n−1} stays live until you publish." (the sentence for more energy is not drawn, open point 3);
   - needs review, in `over` weight 500 with a 16 px `alert` (stroke 2.2, 4 down), gap 8: "The dietary profile changed: {peanut} was added as a severe allergy. The plan is blocked until you review it.";
   - after a refused publish, while another version shows: that version's own sentence, then "Version {42} wasn't published. It is still saved as a draft." (O580); announced; gone once the coach opens that draft or publishes something, or when the draft no longer exists;
   - live: no line.
   - v5 (O415, approved O416): no caption; the dates move as 17.3 says.
7. Actions (`.pl-a`), 16 below, flex, gap 8; buttons 46 tall, radius 14, 15 px (56, 16, 16 px from 1024, each at most 280 wide):
   - live: a quiet button "Start a new draft" (`flex: 1`) and a quiet square icon button "Download the plan as a PDF" (`dl` icon, 46 × 46; 56 × 56 from 1024);
   - a draft: the primary "Review and publish" with the `right` arrow (`flex: 1`), and the "Tune with AI" icon button, which waits on ADR-0024 (11);
   - needs review: the primary "Review plan".
   - v5 (O415, approved O416): a live plan has no action row; the PDF moves to More (17.3, 17.4).

### 5.4 A meal

A section named by the meal ("Breakfast", "Lunch", "Snack", "Dinner"), 12 below the one before (from 1024 the meals' column sets it: gap 20). Main column 20 below the head (`.r-main`, column, gap 8).

- Title line (`.m-h`), text-inset: flex, baseline, gap 8, `min-height: 24px`, 6 above the well: the meal's name (18/24 display 650 `−.01em`; 20 px from 1024) and, at the right, "about {N} kcal" (13/20 `ink-2`, tabular; the meal's share of the day's energy from the engine). **v5 (O417): the name stands alone; "about {N} kcal" moves into the option's first line as its target (17.6).** On a draft, a snack's title line adds a text button "Remove" with a 14 px `x` (13/20 500, 12 to the left, `min-height: 24px`; see 14.3 on its touch size).
- Its options in one list well (`.well.flat`, padding `4px 16px`), one card per option, a 1 px `rule` line between them. From 1024 the options sit side by side (`repeat({n}, minmax(0,1fr))`), the line between them vertical, each with 20 at its end and the next 20 after the line; the well is the meal's full width (3.2, O401).
- On a draft with fewer than three options, a last row "Add an option" (text button with a 14 px `plus`, in a 44 px row).
- v5 (O415, approved O416): the options become tabs (17.6), and "Add option {B|C}" sits in the option bar (17.7).
- On a draft with fewer than two snacks, under the meals, text-inset, 12 below: "Add a snack" (text button, 14 px `plus`).

### 5.5 The option

Direction A of the rows-v1 mocks ([`rows-v1/direction-a.html`](rows-v1/direction-a.html), the owner's pick: O401). v5 (O415, approved O416) shows one option at a time with no letter disc; its first line and foods are this section's (17.6). It replaces v3's one-line row, whose foods joined by " · " grew into a dense block once real plans held 4 to 6 foods each.

A button, full width, a column with gap 8, padding `12px 0 14px`, left-aligned, radius 10, 14/20. Measured at 390x844 with six foods: 302 × 212.

- First line (`.oh`), flex, items centred, gap 12, `min-height: 28px`:
  - Letter disc: 28 round, `thumb` fill, `inset 0 1px 0 edge-lo, inset 0 0 0 1px edge`, "A", "B" or "C" (13 px display 650, line height 1), hidden from assistive technology. After a change to that option it turns `lens` with `on-lens` text (7.6).
  - Energy: "{632}" 15 px 650 tabular, then " kcal" 13 px 400 `ink-2`. **v5 (O417): "{612} of about {640} kcal"**, the option's figure against its meal's target: "{612}" 15 px 650 tabular, then " of about {640} kcal" 13/20 400 `ink-2` (17.6). The meal's title no longer carries the target.
  - At the far end, the mark (12/16 500, a 12 px icon at stroke 2.4, gap 4, no wrap): `check` "in range" (`ink-2`); out of range `alert` "{+7}%" in `over` (signed, rounded, "+" for over and "−" for under as the file prints it, see 14.3); allergen `alert` "allergy" in `flag`; calories in range but a macro off: `alert` "macros off" in `over` with no percentage, and "Macros out of range" in the sheet's total (O404; open point 30); an option the API has no range figure for (a plan without a generation) shows no mark, its name says "not checked against its range" and its sheet total reads "Not checked" (ADR-0001: no invented figure). An option is in range within the tenant's tolerance (`kcalTolerancePct`, 5 in the file) of its meal's share, with each macro within `macroTolerancePct` of the meal's macro target from the engine (`mealTargets`: the equal share of the day's macros, except a snack, which has its own make-up; ADR-0026).
- Foods (`.fg`), 40 in from the card's start (under the energy): a two-column grid `max-content minmax(0,1fr)`, gap `6px 12px`, one food per line. The amount in its own column, `ink-2`, tabular, right-aligned, no wrap ("{60} g"; "{1} cup" after part 4); the food's name, weight 500, first letter capital, `text-wrap: pretty`.
- Under the foods, only when an option holds an allergen of the client: "Contains {peanut}. Replace it before you publish." (13/18, `flag` 500), 40 in.
- Hover (pointer devices): the food names underline (3 px offset, `rule` colour).
- In a draft that has a live version, its changes sit on the food (shared 9.55), from `GET /v1/meal-plans/{id}/diff`: a changed amount on the change plate (padding `0 6px`, radius 7, `draft` at 16% with a 1 px `draft` 30% ring, `ink` text; it stays one line tall at the top of its row when the name wraps, `align-self: start`, which the file never draws) and "was {40 g}" after the name (12/16 500 `ink-2`, 6 before it); a new food's amount on the plate and "new" in `draft`; a removed food struck through (both columns, `ink-2`, 1.5 px line) after the others. The option's name for assistive technology ends "{3} changes from version {2}". A draft is not shown until this read has answered, so the marks never appear under the coach.
- Opens the option sheet (5.8).

### 5.6 The side column (v4: the details wells under the meals)

`aside` named "Details", column, gap 8, 20 below the meals on the phone (16 below the top in the 1280 grid). v5 (O415, approved O416): on the right from 1024, and the version rows carry their dates (17.5). v4 (O412, proposed): the same `aside` and wells, always under the meals; from 1024 a grid of wells side by side when two fit, and a well 640 or wider shows its rows as three columns (3.8). Wells use shared 9.27's recipe (padding `12px 16px`, 16 from 1024; a list well `4px 16px`).

1. **Kept out of this plan** (`food` icon; action "Edit" opens the dietary profile flow): key-value rows (`.kv`: `min-height: 36px`, padding `8px 0`, 14/20, a `rule` line above every row but the first; name `ink-2`, value 500 right-aligned): "Allergies" "None recorded" (or "Severe allergy" "{Peanut}"); "Rules" "{Halal}"; "Checked" "Before and after fitting" (needs review: "Failed on {1} option").
2. **Rules for this client**: waits on ADR-0024 (11).
3. **Versions and how they went** (`trend` icon; a list well, heading padded 8 at the top), shown when more than one version exists: one row per version, newest first. In a draft from a check-in the draft comes first, disabled: "Version {4}" with the Draft chip and "Not published yet". Each other row (`.vr`): a button, full width, a two-column grid `minmax(0,1fr) auto`, column gap 12, padding `10px 0`, `min-height: 60px`, radius 10, 14/20: "Version {n}" (500, with the Live chip on the live one, gap 8) over the result line (`ink-2`) "{5} weeks · {−0.6} kg a week, goal {−0.5} · adherence {4.0} of 5"; a 16 px `right` icon in `ink-2` at the right, spanning both lines. Hover: the name underlines. Opens the version panel (5.11).
4. **What the client says about the meals**: waits on ADR-0024 (11).

**Signed figures** (the file's `sg`): a true minus (U+2212) or "+", then one decimal, or two when the value is under 0.3 and not whole ("+0.25", "+0.02"); zero is "0.0" with no sign. The goal's figure is the goal's `expectedWeeklyDeltaKg` ("goal −0.5", "goal +0.25", "goal 0.0"). The file's demo goals: weight loss −0.5, weight gain +0.25, maintenance 0.0, recomposition 0.0 (open point 4).

### 5.7 The menu (drafts only)

v5 (O415, approved O416): every loaded plan has More; a live plan's menu holds "Start a new draft" and "Download as PDF" (17.4).

Shared 9.25, three rows: "Rename the plan" (`edit`); "New meals for the whole draft" with the small line "Keeps the targets and the rules" (`swap`; the row grows to 68 on desktop); "Discard this draft" in `flag` (`x`). Needs review: no "New meals for the whole draft" (O650), and "Discard this draft" is disabled (`ink-2`, no pointer) with "Only a draft can be discarded". On desktop it drops from the More button: top at the button's bottom plus 4, right edge at the button's right edge (measured 1128, 70, 280 × 172 at 1440x1000, rows 264 × 44). On the phone, the sheet's place (measured 8, 676, 374 × 160, rows 358 × 48). A draft next to a live plan has a fourth row, "Download as PDF" with "The version the client follows", above "Discard this draft" (O849, 17.4). A replaced plan has no menu and no More button (O811).

### 5.8 The option sheet

Shared 9.6's sheet. On desktop it is 372 wide, as shared 9.6 says (O581: "Keep 372"); the file draws 400, so its measured widths below don't apply. Padding 32, full height, its buttons pinned to the bottom (`.row2.end{margin-top: auto; padding-top: 24px}`).

- Title "{Breakfast}, option {A}" (24/28 display 650). Hint (14/20 `ink-2`): "This meal should come to about {640} kcal, give or take {5}%." On a live plan it adds " A live plan cannot be edited. Start a new draft to change it."
- Body (scrolls), one row per food (`.it li`): a two-column grid, gap `4px 12px`, padding `10px 0`, a `rule` line above every row but the first. Name (15/20 500, first letter capital, wrapping to a second line when it is long, `text-wrap: pretty`, no ellipsis; O401) and its energy, right-aligned, 14/20 500 tabular, "{144} kcal".
  - On a draft, the second line: the amount stepper (shared 9.52; named "Amount of {food}", "Less {food}", "More {food}"; the amount "{1} cup", "{50} g", "{2}") and, at the right, two text buttons 16 apart: `swap` "Swap" ("Replace" when the food holds the client's allergen) and an `x` named "Remove {food}" (only while the option has more than one food; no confirm).
  - On a live plan the amount as text, 14/20 `ink-2`, in place of the stepper.
  - At the food's largest amount, a line across both columns, 12/16 500 `over`: "Most for one meal: {2 cup}." An allergen line in `flag`: "Contains {peanut}, a severe allergy for this client."
- Total (`.tot`), 12 below, a `rule` line on top with 12 padding: at the left 13/20 `ink-2` with a 12 px icon, `check` "In range", or `alert` "Over by {7}%" / "Under by {7}%" in `over` 500; at the right "{683} kcal" (24/28 display 650, normal figures, O200).
- Links, 12 below, wrapping, gap `8px 20px`: "Add a food" (`plus`) and "New meal for this option" (`swap`). "Add a food" and "Swap" open their own flows, which are not designed (open point 5).
- Buttons: on a draft with more than one option, "Remove option" (the danger button, shared 9.54; it opens the confirm, 5.12) and the primary "Done"; on a live plan a quiet "Done". Focus starts on "Done". "Remove option", "Add a food", "New meal for this option" and the page's "Add option" wait while the page still draws the options from before a change (the range check is being read again), so they never act on another option, and they look it: 45% opacity. A "Remove option" question, a food search, a food's "Try again" or an Undo that was already open then sends nothing and says "This plan was changed somewhere else, so it was loaded again."

Measured at 390x844 (Lunch A on a draft): sheet 8, 172, 374 × 664; food rows 88 or 89 tall; stepper 32, 318, 229.2 × 44 (its buttons 44 × 44, the amount 76 wide); total 32, 651, 326 × 41; buttons 159 × 56 each at y 756. At 1440x1000: sheet 1016, 24, 400 × 952; stepper 239.2 wide; buttons 164 × 56 at y 888.

**v6 (section 18).** The sheet's changes (amount, Swap, the `x`, "Add a food", "Remove option" after its confirm) are no longer saved one by one: they wait for the page's "Save". Under the total, while changes wait: "Not saved yet. Press Done, then Save." (18.3). "New meal for this option" saves the waiting changes first (18.4). "Done" closes the sheet and saves nothing.

### 5.9 Review and publish

The sheet. Title "Review and publish"; hint "Version {n} for {name}. It replaces the version the client has now." (when a version is live) or "Version {n} for {name}. It becomes the plan the client follows."

- With an allergen in any option: only the needs-review line (5.3 item 6 recipe, top margin 0): "{1} option contains {peanut}. Replace it first; a plan with an allergen cannot be published." (the plural is not drawn, open point 6), and no publish button.
- Else key-value rows: "Options in range" "{7} of {8}"; "Allergy check" "Passed, before and after fitting"; for a draft from a check-in "Changes from version {n−1}" "{5} portions resized, {1} food removed". Then check rows (shared 9.53): when any option is out of range, "Publish with {1} option outside the range" (plural "options") with "required"; always "I reviewed this plan" with "required".
- Buttons: quiet "Keep editing"; primary "Publish version {n}", `aria-disabled` until every shown box is ticked (pressing it then announces "Tick the boxes to publish."). Focus starts on the first box.

Measured at 390x844 (first draft): sheet 8, 503, 374 × 333; check row 32, 688, 326 × 44.

### 5.10 Rename

The sheet. Title "Plan name"; hint "Shown to you in the version list and to the client on the PDF."; label "Name" (13/16 500 `ink-2`, 6 above), the field (`.fld`: 52 tall, padding `0 16px`, radius 16, `field` fill, `inset 0 0 0 1px rule`, 16/24; focus `inset 0 0 0 2px focus`), at most 50 characters, placeholder "Version {n}"; help "Up to 50 characters. Leave it empty to use "Version {n}"." (12/16 `ink-2`, 6 above). Buttons "Cancel" and the primary "Save name" (submits; Enter submits). The field look is the file's; shared 9.6 says later forms use the field well of 9.11 (open point 7).

### 5.11 The version panel

The sheet, opened from a version row.

- Title "Version {n}" with the Live chip on the live version. Hint "{2 Jul} to {6 Aug}, {5} weeks at {2,010} kcal a day." (the live version: "to today").
- "Weight, kg" (`.sh-h`: 12/16 500 `ink-2`; 20 above, 0 for the first), then the plot, 8 below, 140 tall: an SVG `viewBox="0 0 100 100"` stretched to the box (`preserveAspectRatio="none"`, strokes not scaled): the goal's pace as a dashed line (`ink-2`, 1.25, dash 4 5) from the first weight along the goal's weekly change for the version's weeks; the client's weights as a line (`ink`, 1.75, round caps and joins) with an 8 px `ink` dot on each. The y range is the lowest and highest of the weights and the goal line's end, each widened by 0.3 kg; points are evenly spaced. Named "Weight went from {84.9} to {83.4} kilograms in {5} weeks, {−0.3} a week. The goal, {weight loss}, expects {−0.5} a week."
- Legend, 10 below, 12/16 500 `ink-2`, gap `4px 16px`: an 18 px solid line "{84.9} to {83.4} kg"; a dashed one "the goal's pace".
- Key-value rows, 12 below: "Goal" "{Weight loss|Weight gain|Maintenance|Recomposition}"; "Change a week" "{−0.3} kg, goal {−0.5}"; "Check-ins done" "{5} of {5}".
- "Adherence at each check-in, out of 5", then bars 8 below: a row 44 tall, gap 6, one column per check-in, each a bar (`ink` at 55%, radius 4, `rating × 6` px tall) over its figure (11/14 500 `ink-2`, 4 below). Named "Adherence by check-in: {3, 2, 4, 3, 3} out of 5".
- "What the client ate": key-value rows, one per meal, the options as "{A}: {foods}" one per line.
- Buttons: quiet "Close"; on a version that is not live, the primary "Use this plan again" (focus starts on it). Under the buttons (12/16 `ink-2`, 10 above): "Makes a new draft with these meals, refitted to today's targets and checked against today's dietary profile. Nothing reaches the client until you publish." While a draft is open the button is disabled and the line reads "Publish or discard the open draft first."

Measured at 390x844 (version 2): sheet 8, 24, 374 × 812; plot 32, 140, 326 × 140; bars 32, 472, 326 × 44 (each 60.4 wide); buttons 141.8 and 176.2 × 56 at y 698. At 1440x1000: sheet 1016, 24, 400 × 952.

### 5.11.1 Weight progress in the version rows and the panel (O507, O516, O521)

Approved 2026-12-23 from [`../early-progress/prototype.html`](../early-progress/prototype.html). It replaces the result line of 5.6 item 3 and the "Change a week" row and the plot of 5.11. The words are the check-in's (check-in doc 5.14.3): the same sentence builders, so the two screens cannot differ. Plan shows no verdict.

- **The version row's line**, by step: "{1} week · not enough weigh-ins yet · adherence {4.0} of 5"; "{1} week · {0.8 kg down in 7 days} · adherence …"; "{2} weeks · losing about {0.5} kg a week, early estimate · …"; "{5} weeks · losing about {0.3} kg a week, planned {0.50} · …". Too early to tell: "…, too early to tell". Rapid loss: the line starts "rapid weight loss · ". Holding: "holding steady" with no "planned". The other way: when the weight goes against the plan, the planned figure says its direction, "gaining about {0.3} kg a week, planned {0.50} down" (or "up"); the same way, it does not (O648, "Yes, add it (Recommended)"). A weekly pace the server worked out, because none was stored with the plan (`goal.estimated`), is "planned about {0.45}" (O665, "Add "about" (Recommended)"). The row's dates are the result's own `from` and `to`, in the gym's days; before the result is read they come from the publish times. When the last weigh-in is more than 22 days before the version's end (today for the live one), its date comes before the adherence: "last weigh-in {5 Nov}" (O676, "Yes, add the date (Recommended)").
- **The panel's rows**, in order: "Goal" "{Weight loss}"; "Warning" "Rapid weight loss" in `flag` (only when flagged); "Change" "{1.1 kg down in 14 days}" (or "Not enough weigh-ins yet", O647); "Pace" "Losing about {0.5} kg a week" (or "Shows from 3 weigh-ins over 13 days"); "Range" "Between {0.1} and {0.9}. Early estimate" (the last two words at step 2 only); when too early to tell, a row with no name: "Too early to tell from no change. Weighing in more often makes it clear sooner." (O647); "Planned" "{0.50} kg a week down", "About {0.45} kg a week down" for a pace the server worked out (O665), or "Hold weight"; "Check-ins done".
- **The plot is the shared chart** (shared 9.18, O521), not the file's own `.vplot`: 140 tall, the y axis with ticks and grid, the x axis with a tick per weigh-in and thinned dates, the area, baseline, line and end dot, and the planned pace as the chart's dashed line. The legend under it stays ("{84.9} to {83.8} kg", "the goal's pace"). Named "Weight over the last {n} weigh-ins, {first date} to {last date}: {x} to {y} kilograms, against the planned pace".
- **Data.** The results route sends the engine's reading of each version's own weigh-ins: `progress` (the change and the pace), `enoughData` (false: the pace is an early estimate), `tooEarlyToTell` and `rapidLoss`. For the panel's plot and bars it also sends what it read: `weighIns` (date and weight, in the outlet's days) and `ratings` (one per check-in with a rating), both oldest first.
- **The short lines** (O647, "Use the new lines (Recommended)"): "Not enough weigh-ins yet" where nothing can be compared yet, and "Too early to tell from no change. Weighing in more often makes it clear sooner." They replace "Shows from the second weigh-in", "Shows from a weigh-in on another day", "Shows from the next weigh-in", "weigh-ins on one day only" and "Usually 5 or 6 weekly weigh-ins". A version reads all of its own weigh-ins, so "no recent weigh-ins to compare" never comes up.
- **Built** without "Use this plan again" and its two lines: no route makes a draft from an old version yet, so the only button is "Close", and the focus starts on it. A row opens its panel once how the version went is read; until then, and if that read fails, it is plain text. The foods are read when the panel opens: three blocks (9.8) while they load, and the page's own failure line with "Try again" if they don't arrive. With fewer than two weigh-ins the chart's own note stands in for the plot, and the legend is left out; when every weigh-in is on one day the plot and its heading are left out; without a rating the bars are left out. With more than 12 ratings the bars are the newest 12, under "Adherence at the last 12 check-ins, out of 5" (O677, "The newest 12 (Recommended)"). A screen reader hears "Loading foods." and then "Foods loaded."

### 5.11.2 A draft that breaks a food rule (approved O529)

In the allergen pattern (5.5, 5.9, 5.10), for a draft that already holds a food which breaks the client's food rule (O501). Drawn in the same prototype ("Plan: a draft that breaks a food rule"). The words were agreed with the Plan builder and mirror the dietary form's.

| Place                                   | Allergen today                                                                               | Food rule                                                                                                                                                                                                         |
| --------------------------------------- | -------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The option row's mark                   | the `alert` icon and "allergy"; read "contains an allergen"                                  | the `alert` icon and "food rule"; read "breaks a food rule"                                                                                                                                                       |
| The line under the option on the page   | "Contains peanut. Replace it before you publish."                                            | "Chicken breast isn’t marked as vegan. Replace it before you publish."                                                                                                                                            |
| Under the food in the option sheet      | "Contains peanut, a severe allergy for this client."                                         | "Chicken breast isn’t marked as vegan."                                                                                                                                                                           |
| Review and publish, Publish not offered | "{1} option contains peanut. Replace it first; a plan with an allergen cannot be published." | "{1} option breaks a food rule. Chicken breast isn’t marked as vegan. Replace it first; a plan that breaks a food rule cannot be published." ("{2} options break …", "Replace them first" by the number of foods) |
| "Kept out of this plan", Checked        | "Failed on {1} option"                                                                       | the same                                                                                                                                                                                                          |

- One sentence per rule, foods grouped: "Egg and Milk aren’t marked as vegan. Beef mince has beef."; five or more: "A, B, C, and 2 more aren’t marked as vegan."; a food in two options is named once. Rules: halal, vegetarian, vegan ("isn’t marked as halal/vegetarian/vegan"), no beef, no pork, no alcohol ("has …").
- An option with an allergen and a broken rule: the allergen comes first (the mark says "allergy"; the review sheet shows the allergen line, then the food rule line). Not drawn.

### 5.12 The confirm dialog

Shared 9.54, for anything that removes:

| Trigger              | Title                        | Line                                                                                                                                             | Buttons (back, then act)       |
| -------------------- | ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------ |
| Remove option        | "Remove {Lunch} option {A}?" | "{Lunch} will have {1} option left. You can add one again later." (plural "options"; the last sentence only when fewer than three are left)      | "Keep option", "Remove option" |
| A snack's "Remove"   | "Remove this snack?"         | "Its options go, and the other meals are refitted to cover its calories."                                                                        | "Keep snack", "Remove snack"   |
| "Discard this draft" | "Discard draft version {n}?" | With a live version: "Version {n−1} stays live. The draft's changes are lost." Without: "The client has no plan until you generate a new draft." | "Keep draft", "Discard draft"  |

Measured: 16, 325, 358 × 194 at 390x844; 540, 403, 360 × 194 at 1440x1000; buttons 48 tall.

### 5.13 The dock and the sidebar

Shared 9.3 and 9.33, Clients current. The file draws four items without Inbox; the build uses the shared five (14.3). The v4 file draws the shared five, the brand and the compact toggle (3.8).

### 5.14 Icons

Every icon is 24-unit, `fill: none`, `stroke: currentColor`, round caps and joins, stroke 1.75 at 20 px unless a part says otherwise. Shapes that match section 8 of the shared doc are used from there by name: `flag`, `check`, `up`, `today`, `users`, `tools`, `user`, `alert`, `doc`, `note`, `food`. The file's own shapes:

| Name     | Path data                                                                                                                                                                          | Note                                            |
| -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| `right`  | `M4.500 12h15M13.500 6l6 6-6 6`                                                                                                                                                    |                                                 |
| `left`   | `M14.500 5.500L8 12l6.500 6.500`                                                                                                                                                   |                                                 |
| `dots`   | `M5.500 12h.01M12 12h.01M18.500 12h.01` at stroke 3                                                                                                                                |                                                 |
| `plus`   | `M12 5.500v13M5.500 12h13`                                                                                                                                                         | section 8: `M12 5v14M5 12h14`                   |
| `minus`  | `M5.500 12h13`                                                                                                                                                                     | new                                             |
| `x`      | `M6.500 6.500l11 11M17.500 6.500l-11 11`                                                                                                                                           | Tools' shape (shared open point 50)             |
| `edit`   | `M4.500 19.500l1-4L16 5a2.100 2.100 0 013 3L8.500 18.500zM14.500 6.500l3 3`                                                                                                        | new                                             |
| `dl`     | `M12 4.500v11M7 11l5 5 5-5M5 19.500h14`                                                                                                                                            | new                                             |
| `target` | `<circle cx="12" cy="12" r="8.500"/><circle cx="12" cy="12" r="4"/>` and `M12 12h.01` at stroke 2.6                                                                                | section 8's inner circle is 4.5 (open point 50) |
| `path`   | `M4 18c3 0 4-3 6-6s3-6 6-6h4M16.500 3l3.500 3-3.500 3`                                                                                                                             | the client page's                               |
| `swap`   | `M4.500 8.500h14M15 5l3.500 3.500L15 12M19.500 15.500h-14M9 12l-3.500 3.500L9 19`                                                                                                  | new                                             |
| `list`   | `M9.500 7h10M9.500 12h10M9.500 17h10M5 7h.010M5 12h.010M5 17h.010`                                                                                                                 | phase 2 well only                               |
| `trend`  | `M4 19.500h16.500M5 15l4.500-5 3.500 3 6-7.500M15 5.500h4v4`                                                                                                                       | new (the designer's "trend line")               |
| `spark`  | `M11 4.500l1.700 4.800 4.800 1.700-4.800 1.700L11 17.500l-1.700-4.800L4.500 11l4.800-1.700zM18.500 15l.800 2.200 2.200.800-2.200.800-.800 2.200-.800-2.200-2.200-.800 2.200-.800z` | phase 2 only                                    |
| `lock`   | `M6.500 10.500h11a1 1 0 011 1v7a1 1 0 01-1 1h-11a1 1 0 01-1-1v-7a1 1 0 011-1zM8.500 10.500V8a3.500 3.500 0 017 0v2.500`                                                            | phase 2 only; section 8's differs               |

Where the file and section 8 differ (`plus`, `x`, `target`), which shape wins is open point 8.

## 6. States

| State                             | What shows                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Live                              | 5.3 (chip Live, "since {date}", no line, "Start a new draft" and PDF), meals read-only (no Add rows, no snack Remove), side: Kept out, Versions (with more than one version), no More button                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| First draft                       | Chip Draft, "made today", "The client cannot see this version until you publish.", "Review and publish"; More button; "Add an option" rows and "Add a snack"; side without Versions (version 1)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Draft beside the live plan        | (from a check-in) chip Draft, "from the {date} check-in", the change sentence, changes in the rows, Versions with the draft first and disabled                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Draft with an option out of range | the row's mark "{+N}%" in `over`; the review sheet adds the out-of-range box                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| Needs review                      | safety line; chip Needs review; caption "live since {date}"; the `over` line; "Review plan"; the allergen option's sub-line and "allergy" mark; Kept out "Severe allergy" / "Failed on {1} option"; editable as a draft; discard disabled                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| A meal with no food               | (O840; plans emptied before the server refused it; not a snack, which has its own card: section 19) a draft: the meal's name and "Add option A", nothing else; no "Undo" on that first option, because a meal keeps one. A live or older version: the name and "No foods yet." (13/20 400 `ink-2`). It counts as an option out of range, so publishing asks about it                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| No plan                           | in-flow empty note (shared 9.27; the h1 at 22/28): `doc` disc, "No meal plan yet", "A draft is built from the goal and the dietary profile, with options for each meal.", then "Plan name" (label 13/16, 20 above, at most 320 wide), the field (5.10's look, 50 characters, placeholder "Version 1"), help "Optional. Three meals and a snack to start.", `btn2` "Generate draft plan". Measured 28, 52, 334 × 414 (390x844); 260, 72, 1152 × 414 (1440x1000)                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| No goal                           | `target` disc, "A plan starts with a goal", "Targets and plans are worked out from it.", `btn2` "Set goal" (opens the goal flow)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| Safety gate                       | `alert` disc, "This client needs your override", "A plan is not built by itself for a client with a medical restriction. Your reason is kept in the audit log and a physician note is added to the plan." (the last clause is not true of the code, 10.3), "Reason" with "required", a text area (min 88 tall, padding `12px 16px`, radius 16, `field`, `rule` edge, at most 360 wide, placeholder "Cleared by a physician letter dated…"), its error line (13/16 500 `flag`, `role="alert"`, 16 kept), `btn2` "Override and generate". Under 5 characters: "Give a reason of at least 5 characters, so the audit log is useful." and focus to the text area                                                                                                                                                                                                                                                                         |
| Generating                        | the stage line (shared 9.56) in the head's place: "Checking restrictions", "Fitting portions", "Naming meals"; then the main skeleton; the pane `aria-busy`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Generation failed                 | `alert` disc, "Couldn't fit these targets", "The allowed foods cannot reach {1,890} kcal with {150} g of protein inside the portion limits. Try again for a different mix, or change the goal.", `btn2` "Try again", text button "Edit the goal" 16 below                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| AI trial used up                  | waits on ADR-0024 (11)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Loading                           | skeleton (shared 9.8). Head, drawn in the loaded head's own wrappers so the plan arriving moves nothing (O410): name 40% × 32 (40 from 1024) and the status 72 × 24 in the title row (8 below the strip); the day's energy 56% × 48 (56 from 1024), 16 below; the macro bar, full × 8, 16 below; the key, 80% × 20 (two lines on a phone, 4 apart), 10 below; the line under it, full × 48 on a phone and 24 from 1024, 16 below. The head is 246 tall at 390 and 214 at 1440, as a draft plan's head is. A live plan has the PDF button in the line's place and is 244 at 390 and 246 at 1440, and a client with a severe allergy has the safety line above the head (40 at 390): both known, stated exceptions, since neither can be known while loading. Then three times a 34% × 24 block (text-inset, 6 below) and a full 128 tall block, radius 16, 12 below. Pane `aria-busy`. Measured head 246 and 214 (390x844, 1440x1000) |
| Error                             | `alert` disc, "Couldn't load this plan", "The connection dropped before the plan arrived. Nothing was changed.", `btn2` "Try again"                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Long name                         | cut with an ellipsis in the strip (5.1); a long plan name wraps in the h1 (50 characters at most)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |

Offline, and a refresh that still fails with the plan on screen: the status toast (shared 9.62; owner, 2026-12-25, O769); an old part, such as "Versions and how they went", shows its own time. Not drawn: a refused generate for a missing height or activity level (`CLIENT_PROFILE_INCOMPLETE`) or the generation quota (`QUOTA_EXCEEDED`) (open point 10); a failed save of an edit or a failed publish (`DRIFT_ACK_REQUIRED` when the server's drift disagrees, network) (open point 11); large numbers (a five-digit energy fits the 48 px figure by measurement only to 4 digits at 320, not checked, open point 12).

## 7. Motion, moment by moment

At `k = 1`. Default curve where none is given: shared 10.2. The values are in shared 10.16.

### 7.1 Arrival

On opening the screen and each time a new page is placed (after generating, "Start a new draft", "Use this plan again", a discard, a retry): the page's top-level blocks (the head, the meals, the side column; or the note) each from opacity 0 and `translateY(14px)` to rest over 440 ms `cubic-bezier(.16,1,.3,1)`, the nth block delayed `n × 45` ms (0, 45, 90), filled backwards. The light behind the glass crossfades over 500 ms `linear` when the state's colour changes. An interruption (a new arrival) restarts the animation from the start. This differs from the client page's rise (shared 10.11: 12 px on the layout spring); both are written and neither is chosen (shared open point 57).

### 7.2 Scroll and the bar

At `scrollTop` 57 the strip fills with `bar` and takes its shadow over 240 ms; the blur is a cut; under 57 it clears the same way. No crossfade (5.1).

### 7.3 Sheets, the menu and the dialog

Sheets and the menu as shared 9.6 and 9.25. The dialog as shared 9.54. The menu's scrim on desktop is untinted.

### 7.4 An amount step

The amount changes at once; the food's energy and the option's total count from the shown value to the new one over 150 ms with `1 − (1 − x)³` (shared 10.16; a count tween, not 10.4's roll); the status and the cap line swap at once; the meal list behind updates at once.

### 7.5 A change to the plan's shape

Adding or removing a snack, an option or a food, renaming, and accepting an edit re-place the meals at once (a cut; nothing slides or folds in the file). Whether the build adds motion here is not specified in the prototype (open point 13).

### 7.6 A changed option

After a swap, a new meal for an option or an added option, that option's row bumps (shared 10.16: to 1.06 at 35% over 420 ms) and its letter disc turns `lens`; the disc stays `lens` until the page is placed again.

### 7.7 Publish

The sheet leaves (180 ms). Then, on the whole pane: the stamp (72 px `lens` disc with `shadow`, centred, a 34 px check at stroke 2.4) to opacity 1 over 240 ms and from `scale(.3)` to 1 over 300 ms on the card spring curve; its check draws (`stroke-dashoffset` 30 → 0) over 240 ms `out` after 60 ms; the sweep (a band 55% of the pane wide, `linear-gradient(100deg, transparent, edge-hi 48%, transparent)`) jumps to opacity .9 and crosses from `translateX(-110%)` to `290%` over 520 ms `cubic-bezier(.4,0,.2,1)`; the scroller's content fades to .35 over 240 ms. At 1,100 ms the page is placed as live (no arrival), the stamp eases back out over its own transitions and the content returns to 1 over 240 ms. Announced "Version {n} published." plus " Version {n−1} replaced." when one was live. The file starts the stamp at once, not after the server answers; the build plays it on the server's success (open point 14).

### 7.8 Generating

The stage line's words roll every 900 ms (shared 9.56); at 2,700 ms the draft arrives (7.1). The steps are timed in the file; the API sends no progress (open point 15).

### 7.9 Check rows

Shared 9.53: the box fills over 140 ms; the check draws over 240 ms `out`.

### 7.10 Reduced motion

Per shared 10.6, and the file's `.rm` rules: no arrival, rise, bump, roll, stamp scale or sweep; transitions keep only opacity, background colour, colour and visibility, over 120 ms; the stamp's and the check box's checks are drawn at once; the counts jump to the new value; a press dims to .8 with no scale; the skeleton and the stage dot do not breathe. The file honours `prefers-reduced-motion` only for the arrival and the thread; the build follows shared 10.6 for every moment.

### 7.11 Haptics

None in the file. On native, publishing plays the system "success" pattern (the done moment, shared 10.7; S06 spec). Nothing else.

### 7.12 Slow motion

The file's 5x switch multiplies every duration (`--k`); it is a review tool.

## 8. Interactions and keys

### 8.1 Pointer and touch

- Press on every `data-press` control (shared 9.2).
- An option row opens its sheet; a version row opens its panel; the draft's version row does nothing.
- The scrim closes a sheet or the menu; the dialog's scrim keeps the item (same as "Keep …").
- No gestures in the file: no swipe, drag or long press. Whether a drag down closes the phone sheet is shared open point 26.

### 8.2 Keyboard

- Tab order: back, More (drafts), the head's actions, each option (meal by meal, options in order, then "Add an option"), "Add a snack", the side's "Edit", the version rows, the dock (from 1024 the sidebar comes first, shared 9.33). A wider order (the side column first on desktop) is not specified.
- Escape closes, in order: the dialog, the menu (focus returns to More), the sheet. With nothing open it does nothing in the file, though the back button carries `aria-keyshortcuts="Escape"` (open point 16).
- In a sheet, Tab and Shift+Tab cycle inside it; focus moves in 60 ms after it opens (to its marked control, else its first control) and returns to the opener on close.
- In the dialog, Tab and Shift+Tab cycle its two buttons; focus starts on the back button ("Keep …").
- The menu: focus moves to its first row in 60 ms; arrow keys are not implemented in the file (open point 17).
- In the rename sheet and the plan name field, Enter submits.

### 8.3 The page address

The route is the S06 spec's, `/clients/{clientId}/plan`. Which version is open, and whether a sheet is in the address, are not specified in the prototype (open point 18). The file's `#s=…` hash is a review tool.

## 9. Accessibility

### 9.1 Names

| Element          | Role and name                                                                                                                                                                                                                                                                                          |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Pane             | `article` "Meal plan"; `aria-busy` while loading or generating                                                                                                                                                                                                                                         |
| Back             | button "Back to the client", `aria-keyshortcuts="Escape"`                                                                                                                                                                                                                                              |
| More             | button "More actions", `aria-haspopup="menu"`, `aria-expanded`; no button when the menu has no row (O811)                                                                                                                                                                                              |
| Heading          | the one `h1`: the plan's name or "Version {n}"; on a note, the note's title                                                                                                                                                                                                                            |
| Macro bar        | `img` "Share of the day's energy: protein {p} percent, carbohydrate {c} percent, fat {f} percent"                                                                                                                                                                                                      |
| PDF              | button "Download the plan as a PDF"                                                                                                                                                                                                                                                                    |
| Meal             | `section` named by the meal                                                                                                                                                                                                                                                                            |
| Option           | button "{Lunch}, option {A}: {180 g chicken breast, 1 cup basmati rice, …}. {683} kilocalories, {in range \| out of range \| not checked against its range \| contains an allergen}" (v5, O417: "{683} of about {640} kilocalories, …"), then on a draft with changes ". {3} changes from version {2}" |
| Option changes   | on a draft with changes, the option button's `aria-describedby` names a hidden text that lists them: "{Eggs}, was {120 g}. {Paratha}, new. {Toast}, removed."                                                                                                                                          |
| Removed food     | struck text (its removal is in the option's changes text)                                                                                                                                                                                                                                              |
| Snack Remove     | button "Remove this snack"                                                                                                                                                                                                                                                                             |
| Side             | `aside` "Details"                                                                                                                                                                                                                                                                                      |
| Disabled version | button, `aria-disabled="true"`                                                                                                                                                                                                                                                                         |
| Stepper          | `group` "Amount of {food}"; buttons "Less {food}", "More {food}", `aria-disabled` at the limits; the amount an `output`                                                                                                                                                                                |
| Food remove      | button "Remove {food}"                                                                                                                                                                                                                                                                                 |
| Sheet            | `dialog`, `aria-modal`, labelled by its title                                                                                                                                                                                                                                                          |
| Menu             | `menu` "More actions"; rows `menuitem`; the disabled row `aria-disabled`                                                                                                                                                                                                                               |
| Dialog           | `alertdialog`, `aria-modal`, labelled by its title, described by its line                                                                                                                                                                                                                              |
| Plot             | `img` with the sentence of 5.11                                                                                                                                                                                                                                                                        |
| Adherence bars   | `img` "Adherence by check-in: {…} out of 5"                                                                                                                                                                                                                                                            |
| Publish          | button "Publish version {n}", `aria-disabled` until ready                                                                                                                                                                                                                                              |
| Stage line       | `role="status"`                                                                                                                                                                                                                                                                                        |
| Gate reason      | text area labelled "Reason required", described by its error line (`role="alert"`)                                                                                                                                                                                                                     |

### 9.2 Announcements (polite)

One live region. "{chai} {0.5 cup}. Option total {641} kilocalories, in range|out of range."; "Option added."; "{Lunch} option {A} removed."; "Food swapped."; "The plan now has {1} snack|{2} snacks. Portions were refitted."; "Snack removed. Portions were refitted."; "Version {n} published.[ Version {n−1} replaced.]"; "Draft version {n} started from version {m}."; "Draft version {n} made from version {m}. Review it to publish."; "The draft is ready to review."; "Plan named {name}." / "Plan name cleared."; "Tick the boxes to publish." The file's second sentence after a swap ("A swap list ranked by fit opens here in the product.") is a prototype note; do not build it.

### 9.3 Focus order

8.2. The focus ring is shared 12's: 2 px `focus`, offset −3 px; option and version rows offset 2; the round buttons −6; text buttons 3; primary buttons `on-lens` at −4; the check box's ring sits on the box at offset 2.

### 9.4 Contrast

Ink and secondary ink on the pane and sheets: shared 12, at the shipping glass values (4.2). Not measured for this file: text on a sheet over the page's dark buttons, which the designer saw show through at the owner's glass values (designer's v1 note, open point 19); `over` and `flag` marks at 12 px on the list well; the change plate's text on its `draft` tint.

### 9.5 Other

- Touch targets: option and version rows 60 (64); stepper buttons 44; text buttons 28 with an 8 px overhang (44); a snack's "Remove" only 24 plus 8 (40; 14.3); check rows 44; menu rows 48 (44).
- Right to left, system text size: not specified in the prototype (open point 20).
- Tabular figures on every amount and energy.

## 10. Data mapping and API changes

### 10.1 What the APIs already give

| Element                                                                      | Source                                                                                                                                   |
| ---------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Name in the strip                                                            | `client.name` (`GET /v1/clients/{clientId}`)                                                                                             |
| Safety line, Kept out rows                                                   | `dietaryProfile` (severe allergies, religious rules)                                                                                     |
| "Checked" row, allergen marks, "Failed on {n} option"                        | drift `allergenCheck` (`solvedWith`, `checkedAgainst`, `conflicts`)                                                                      |
| Heading, chip, caption                                                       | `title`, `version`, `status`, `publishedAt`, `createdAt`, `checkIn.scheduledFor` (`PlanVersion`)                                         |
| Energy, macro bar, key                                                       | `targets` (`kcal`, `proteinG`, `carbsG`, `fatG`, `fiberG`)                                                                               |
| Needs-review line                                                            | `status` NEEDS_REVIEW and drift `conflicts[].allergen`                                                                                   |
| Change sentence and marks                                                    | `GET /v1/meal-plans/{id}/diff` (`kind`, `fromGrams`, `toGrams`, `kcalDelta`); the two versions' `targets.kcal`                           |
| Meals and their order                                                        | `MEAL_TEMPLATES` slots for the plan's `mealCount`; items' `mealIndex`, `mealSlot`                                                        |
| "about {N} kcal" (v5, O417: in the option's line, "{612} of about {N} kcal") | the meal's share × `targets.kcal`, from the engine: drift `options[].aboutKcal` (null without a generation: the line reads "{612} kcal") |
| Foods and grams                                                              | items' `foodName`, `portionGrams`                                                                                                        |
| Most for one meal                                                            | the food's `max_units` (`foods`)                                                                                                         |
| Amount steps, swap, remove, add a food, rename                               | `PATCH` ops `set-portion`, `swap`, `remove`, `add`, `set-title`                                                                          |
| New meal for this option                                                     | the regenerate-meal route                                                                                                                |
| Review: allergy, publish, boxes                                              | drift, `POST …/publish` (`reviewed`, `acknowledgeDrift`)                                                                                 |
| Discard                                                                      | `DELETE /v1/meal-plans/{id}`                                                                                                             |
| PDF                                                                          | `GET …/diet-plan.pdf`; its content and layout are in [`pdf/design.md`](pdf/design.md) (O841, O845)                                       |
| Safety gate                                                                  | 403 `BLOCKED_REQUIRES_OVERRIDE`; `override.reason` (5 to 500)                                                                            |
| Failed                                                                       | 422 `SOLVER_FAILED`                                                                                                                      |
| Version rows: list, dates, live                                              | `listPlans` (`version`, `title`, `status`, `publishedAt`)                                                                                |
| Goal name and the goal's pace                                                | `goal.preset`, `goal.expectedWeeklyDeltaKg`                                                                                              |
| Version panel: weights, check-ins, adherence, foods                          | `GET /v1/clients/{clientId}/progress` (vitals, check-ins with `adherenceRating`, publishes); the version's items                         |

### 10.2 Owed work (API or engine, no database change)

From the requirements (designer's notes; requirements P1.x), none needing a migration and none depending on ADR-0024:

1. **Options per meal** (P1.4): option n of a meal is stored in the item's `day` (the workaround the PDF already reads); drift, publish, diff and the regenerate route stop assuming seven days; the drift answers per option against its meal's share, so each row's total, "in range" and percentage come from the API. New ops: add an option (solver fills it) and remove an option.
2. **Household units** (P1.3): the API returns each food's serving units (`food_serving_units`, the first is its own) and the amount in that unit; `set-portion` accepts it or the app converts with the unit's grams. The step per unit is a rule in the API, not stored (O490): `unit` on each food and plan item carries the name, its grams, the step and the most for one meal, and a plan item's `amount` is its portion in that unit. `set-portion` stays in grams: the amount times the unit's grams, to one decimal place. A whole or half amount reads back as itself, although its stored grams are rounded (half a 7.1 g date is stored as 3.5 g and reads 0.5). A portion typed in grams reads to two places, so the app sends an amount only when the coach changes it.
3. **Same meals, resized** (P1.6, P1.7, P1.14): one route that makes a new draft from a version's items refitted to today's targets and re-checked against today's dietary profile, swapping a food only when resizing cannot reach the target. It serves "Start a new draft", "Use this plan again" and the draft from a check-in. Engine work in `packages/core` (a CODEOWNERS path: the owner reviews). The draft's source version ("from version {n}") can ride in `plan_generations.inputs` (JSON, no migration).
4. **Snacks** (P1.12, P1.15): a draft starts at four meals (the generate body's `mealCount` fixed at 4); ops to add or remove a snack that change the draft's template and refit the other meals (engine work).
5. **Plan name before generation** (P1.11): `title` in the generate body (or `set-title` right after).
6. **Version results** (P1.8, P1.13, P1.16): per version, weeks live (`publishedAt` to the next version's), the weekly change of weight in that window, check-ins done and their adherence, worked out in the engine or the API, not on the device (the Tools ruling's rule, O318); `GET /v1/clients/{clientId}/meal-plans/results`, one row per published version, newest first (O496). `goal` is the goal the version was made from, with its weekly change; `goal.estimated` is true when that change was not stored with the version and is worked out; `weeklyChangeKg` is null with under 4 weigh-ins or under 20 days (O507) between the first and the last, and the screen then says "Not enough weigh-ins yet". No verdict: the two figures stand side by side. A weigh-in on the day of a change counts for both versions; a check-in on that day belongs to the version it reports on, and one done before its day counts on the day it was done. Check-ins are counted against one a week.
7. **New meals for the whole draft** (built, O497): `POST /v1/meal-plans/{id}/regenerate` with `{ generationId, shown?, override? }`, where `generationId` is the one of the plan on screen and `shown` holds every food and amount on it when the question was asked. When the draft holds anything else, nothing is replaced: 409 `PLAN_CHANGED`. While the coach's own edit is still being saved, or the page has not drawn the newest answer yet, only "Replace meals" is off and reads "Checking…", as in the review sheet; "Keep this draft" works. When the page can't be read again after that edit, the question shows the page's own failure line in place of "Checking…", and "Replace meals" stays off until a read works. After the coach's own edit, `shown` holds the foods drawn since, also when the question was opened before they were drawn. It replaces the meals of the same draft in one step: the targets, the name and the number of meals stay, the client's rules are read as they are now, and each meal gets two options again. A failure keeps the old meals. A repeat answers with the meals the first one made. 409 `PLAN_CHANGED` when the draft was edited or replaced while the new meals were being made. 409 `FOOD_RULES_CHANGED` when the client's food rules were saved meanwhile; a new plan, a check-in's new plan and the one-meal route answer it too (O520, O530). The edit and one-meal routes answer it too when all the meals were replaced, or the food or option they name was changed or removed, while that request was running. They know which foods the screen shows only when it sends them: Add a food, Remove option and New meal take an optional `shown`, the option's foods by item id and food, and answer 409 `PLAN_CHANGED` when the option holds others. This page sends it. While another food change of the same option is being saved, "Remove option" is off, as "Add a food" and "New meal for this option" are. 422 `PLAN_NOT_EDITABLE` for anything but a draft, 429 `QUOTA_EXCEEDED`, and 403 `BLOCKED_REQUIRES_OVERRIDE` when the client needs a reason, as a new plan does. The screen asks first: "Replace all the meals? Your changes to this draft will be lost. The targets and the rules stay." with "Keep this draft" and "Replace meals". "Replace meals" closes the question and the page shows the generating look (7.8) until the new meals and their checks are read; then every meal opens on option A and the page says "The draft is ready to review." After the safety gate the focus goes to the page's title, once the plan is drawn. A failure brings the old meals back with its line in the head. After a lost answer the draft is read again, and new meals found there count as made. When the client needs a reason, the safety gate's note asks for it, with "Keep this draft" under its button. Three choices kept by the owner (O650, "Keep all three (Recommended)"): when the solver finds no meals, the line leaves out "or change the goal", because the draft keeps its own targets; at the monthly limit it is the server's own sentence, as for a new plan; and only a draft has the row, not a plan that needs review, as the server replaces nothing else.

### 10.3 Where the file and the code disagree

- The safety gate's line says "a physician note is added to the plan"; the code logs the override reason with the generation and adds no note (`packages/modules/src/nutrition/plans.ts:138-151`). Open point 24.
- The file shows no seven-day week; the shipped editor is built on days 1 to 7. Options per meal replace it (10.2 item 1).
- The client page's Plan section (client page 5.9) still says "A 7-day draft is built from the goal and the dietary profile." This file says "A draft is built from the goal and the dietary profile, with options for each meal." Open point 25.

## 11. What was left out, and why

**Waits on ADR-0024** (proposed, pull request 385; only the owner accepts it; the ADR itself says no code may rely on it). Drawn in the file with "phase 2" marks or as part of them; not buildable from this doc:

- The "Tune with AI" icon button on a draft (`spark`, 46 × 46, beside "Review and publish"), its lock badge (a 20 px `lens` disc at −4, −4 with an 11 px `lock`) and dimmed icon when the trial is used up.
- The "Tune with AI" sheet: the hint, the thread (the coach's words on `lens`, radius `18px 18px 6px 18px`; the reply as plain text; the typing dots), the suggestion chip, the composer (a text area 48 to 120 tall and a 48 px send button), the trial line ("Trial: 14 of 20 requests left this month."), the proposal cards (before → after rows with an energy change, Reject and Accept, the sweep and stamp on Accept) and "Save as a rule for this client?".
- The used-up panel ("Your trial of AI tuning is used up." and "See the paid plan").
- The "Rules for this client" well, and "the rules" in the menu's line "Keeps the targets and the rules" where it means the client's saved rules.
- "What the client says about the meals" (a note linked to a meal needs a schema change, P2.8).
- The coach kitchen (not drawn here; a separate screen).

Until the owner rules, the draft's action row has no AI button; what takes its place is not specified (open point 26).

**Needs its own design:** the swap list ("Swap" and "Replace") and "Add a food" open stand-ins (open point 5). The PDF has its own drawing and doc, [`pdf/design.md`](pdf/design.md) (O845).

**Not drawn, not designed:** "Override macros" (the shipped item card's audited override; the file has no place for it) and "Apply this day to all days" (no days) (open point 27).

## 12. His words, and the rulings this design records

- O315 (2026-12-09): approved; "on the meal planner screen i think client name shouldnt be that highlighted at the top. it can go in the header" (the name in the strip, the plan as the heading, 5.1, 5.3); "the planner and overall coaching is not only for weight loss, there can be weight gain, recomposition, maintenance and other types (they are in the code already). so the UI shouldnt be specific to weight loss" (signed results against the goal's own pace, 5.6, 5.11); "rest looks good to me. approved from my side"; and "New draft to review (Recommended)" for "Use this plan again" (5.11: a new draft, never published directly).
- His review of v1 (requirements note section 8, recorded by the designer): the sidebar with words and a larger page header (3.2); the AI button in place of the download button on a draft (11); no duplicate actions in the menu (5.7); "Remove option" a danger button with a confirm (5.8, 5.12); a check-in draft's changes in the rows (5.5); the plan name before generation (6, No plan); versions that open a panel with an icon that says so (5.6, 5.11); status shown once (5.1); three meals and a snack, snacks added and removed in the planner (5.4); a lock on the AI button (11).
- O412 (2026-12-18), proposed layout v4 (3.8): on the client page he said there were "too many columns on the page" and "Rest of the screen takes whatever width is available. That makes the overall screen a bit like the information a bit easy to consume"; asked whether Plan keeps its 360 px side column from 1280, "Drop Plan's side column too". The mock waits for his approval.
- O415 (2026-12-19), v5 (section 17, approved as O416), after his review of v4: "this button needs to change to View Plan"; the PDF "is taking a full row width ... can be added to the 3-dot or more button in the header"; "at least on the desktop, I would keep these columns on the right for kept out of this plan and versions"; "What if there is no A and B? ... I think previously there was tabs. I think that is more reasonable, but in that case we need to be able to show, add or remove multiple slots ... it can be auto-generated or the user can input the option manually as well"; "this since 6 August, the date and the label ... can be ... adjusted into the right column somewhere, or maybe just completely taken out". Asked who designs it: "Opus revises v4".
- O416 (2026-12-19): v5 approved: "Looks good overall just the meal tabs should be compact" (17.6: shared 9.23's section control, 44 px to touch; made lighter by O417); "Yes, in part 5 (Recommended)" for "Fit the amounts" (17.7, 17.13); "Keep two (Recommended)" for a new draft's options (O346 stands); "Accept all (Recommended)" for open points 34 to 47.
- O417 (2026-12-19): on the two kcal labels, "option a. the meal option tabs need to be compact": the option's line reads "{612} of about {640} kcal" with its mark and the meal's name stands alone (5.4, 5.5, 17.6); the control is the range control, sitting with the option (17.6). On Add option: "Draft-only, as drawn (Recommended)".
- O265: the glass values the file opens on. O281 to O283: the sidebar shell (3.2). O318: numbers are worked out in the engine (10.2 item 6).

## 13. Acceptance

The built screen matches the file at 390x844, 1100x760 and 1440x1000, light and dark, in the states of section 6 (except those waiting on ADR-0024), with the motion of section 7 and the reduced-motion rules, the keys of 8.2 and the names of 9.1; every number on it comes from the API and the engine; nothing in section 11's first list is built. The owner approves the built screen's screenshots beside the file before it merges (O149). Since v5 is approved (O416), the layout, the option tabs, the head and the More menu match [`plan-v5.html`](../../screens/plan-v5.html) at 390x844, 1100x760 and 1440x1000, light and dark, compact sidebar included (17); the add and remove flows (17.7, 17.8) are accepted with part 5.

## 14. Notes on the file

### 14.1 Where the designer's notes and the file disagree

- The v2 note sizes the desktop name 48/52; v3 moved the name to the strip (18/24) and the heading is the plan at 36/40. The file wins.
- The v1 note lists four desktop shells behind a switch; v3 draws only the sidebar shell and has no switch.

### 14.2 Behaviours of the file to know before building

- The `kind` layer of the strip is emptied on every render; only the light behind the glass follows the state.
- Publishing waits a fixed 1,100 ms before the page turns live.
- "What the client ate" names its meals from the four-meal template whatever the version's meal count.
- Discard decides between "stays live" and "no plan" by version number; the build decides by whether a live version exists.
- The menu opens for needs review with discard disabled, though needs review is not a draft.

### 14.3 Prototype defects not to copy

- The dock and the sidebar draw four items without Inbox; shared 9.3 and 9.33 have five (O258).
- A snack's "Remove" is 24 tall with an 8 px overhang (40 to touch); give it 44.
- The out-of-range mark prints "+7%" for over and "-7%" with a hyphen for under; use a true minus, as the signed figures do.
- The number tween and the reduced-motion rules read only the file's switch, not the system setting.
- The live state's safety line says "Severe allergy: peanut" while its "Kept out" well says "Allergies: None recorded" (demo data in the v3, direction A and v4 files). Both read the same dietary profile in the build.

## 15. React Native equivalents, in one place

The pane and its sticky strip: shared 9.22's (`ScrollView` with a sticky header, the stuck look from the scroll offset on the UI thread). Sheets, menu: shared 9.6, 9.25. The dialog: a `Modal` with the card spring (shared 9.54). The arrival: `withTiming(440)` on the `out` curve with `withDelay(n × 45)`. Counts: `withTiming(150)` on the cubic ease-out. The bump: `withSequence` of two timings (35% / 65% of 420 ms). The stamp and sweep: shared 9.24's. The plot: `react-native-svg` paths with `vectorEffect="nonScalingStroke"`. Haptics: 7.11. Which native parts differ is not specified in the prototype beyond these (open point 28).

## 16. Open points

1. A shell page header above the pane on desktop (3.2): the file draws none.
2. The pane's largest width under the wide-window rule (O283; shared open point 47).
3. The draft-from-a-check-in sentence when the new targets are higher ("{N} kcal a day more than version {n−1}" is a proposed default).
4. Closed (O496): no "on pace" label for any goal; the version shows its weekly change beside the goal's own figure.
5. The swap list and "Add a food": their own design (the file opens stand-ins).
6. The review sheet's allergen line for more than one option (plural not drawn).
7. The rename field and the plan name field: the file's bordered field, or the field well of shared 9.11 (O200).
8. Icon shapes where the file and shared section 8 differ: `plus`, `x`, `target`, `lock` (5.14).
9. Offline: ruled 2026-12-25 (O769): the status toast (shared 9.62).
10. A refused generate for a missing height or activity level, and the generation quota: not drawn.
11. A failed edit save or a failed publish (network, or the server's drift check): not drawn.
12. Large numbers (a five-digit energy, a long food list) at 320 px: not checked.
13. Motion when the plan's shape changes (snack, option, food added or removed): the file cuts.
14. Publish's stamp: on the server's success (proposed), with a waiting look if slow (not drawn).
15. The generating stage line: the API sends no progress; timed steps, one line, or a wait without steps.
16. Escape with nothing open: back to the client (as the button's key hint says) or nothing (as the file does).
17. Arrow keys in the menu (`role="menu"`).
18. Which version is open and whether a sheet is in the page address.
19. Closed (O549): top glass keeps its full strength, so sheet text over the page's dark buttons reads above 4.5 (shared 12).
20. Right to left and system text size.
21. Closed (O490): one step per household unit, a rule in the API. Cup 0.25; tbsp, tsp, slice, bowl and glass 0.5; every other unit 1; grams 10.
22. Closed (O496): a past version's results use the goal it was made from.
23. Closed (O497): "New meals for the whole draft" replaces the meals of the open draft, after asking.
24. The safety gate's "a physician note is added to the plan": drop the clause or add the note.
25. The client page's Plan section still says "A 7-day draft"; align it with this screen.
26. The draft's action row before ADR-0024 is ruled: the primary alone, or a placeholder.
27. "Override macros" and the day tools of the shipped editor: dropped, or placed somewhere. **Closed for "Override macros" (O803, "Drop it on the web (Recommended)"): it is not on the web; values already saved stay.**
28. Native differences beyond section 15.
29. Every part waiting on ADR-0024 (section 11): the AI button and lock, the tuning sheet and its cards, the trial line and used-up panel, client rules, meal feedback.
30. Naming the macro that is off: an option whose calories are in range but a macro is not shows "macros off" in part 2, with no percentage (O404). Part 3 designs the words, such as "Protein 8% low", and where they sit in the row and the sheet.
31. v4: the pane's 1176 cap (O346 item 2) now that the page is one column: keep it (proposed, the file draws it; very wide windows show sky, O283), or let the pane fill to 16 from the right at every width (the client page v3 mock offers the same choice for its 900 cap).
32. v4: where the "Kept out of this plan" well sits: under the meals as on the phone (proposed, the file draws it), or between the head and the meals so the allergies show before the food.
33. v4: the two wells from 1024: side by side when two fit (proposed, as client page v3's Plan wells), or always one under the other at full width. Moot under v5 (17.2): the wells are in the side column. Point 32 is moot too (the wells are beside the meals); point 31 stands.
34. v5, **ruled O416 (the recommended answer)**: a meal's options as tabs (proposed, his lean; 17.6), or direction A's cards side by side, which already handled one to three options but needs the width the side column now takes. The tabs are compact (O416, O417): shared 9.18's range control, sitting with the option, 17.6.
35. v5, **ruled O416 (the recommended answer)**: the side column from 1024 at 300 px (proposed), or from 1280 only with v4's wells under the meals from 1024 to 1279.
36. v5, **ruled O416 (the recommended answer)**: the head's dates: the live date in the live version row and a draft's source in its line (proposed), a small line under the h1, or dropped.
37. v5, **ruled O416 (the recommended answer)**: the PDF on the live plan only (proposed: it is what the client follows), or on every version, with a draft's PDF marked "Draft" (PDF work, P1.5). O849 (2026-12-29) adds the live plan's PDF to a draft's menu.
38. v5, **ruled O416 (the recommended answer)**: the add choice sheet (proposed), or one tap builds with the planner and "Build it yourself" is a second button in the bar.
39. v5, **ruled O416 (the recommended answer)**: a hand-built option saved food by food, every number from the server (proposed), or composed first and saved once, which needs a preview route (device maths is ruled out by ADR-0001 and this doc's rule that the engine sends every number).
40. v5, **ruled O416 (the recommended answer)**: a picked food's starting amount: its first serving unit, else 100 g, capped at `max_units` (proposed), or the coach types the amount before it is added.
41. v5, **ruled O416 (the recommended answer)**: "Fit the amounts to about {N} kcal": build the new refit op (proposed, an engine task in `packages/core` with part 5), or leave it out and step amounts by hand. Built in part 5 (O416), engine work in `packages/core`, a protected path.
42. v5, **ruled O416 (the recommended answer)**: Undo after a planner add: a line until the next edit, no timeout (proposed), or no Undo (remove through the option sheet and its confirm).
43. v5, **ruled O416 (the recommended answer)**: a new draft's options per meal: two, the coach adds a third (O346, proposed to keep), or one, as his words imagined ("if there is by default only one option").
44. v5, **ruled O416 (the recommended answer)**: the meals on desktop: one column (proposed, O401), or two meals side by side in column 1 from 1280 (direction B's grid), which fills the width a tab leaves.
45. v5, **ruled O416 (the recommended answer)**: the option shown on arrival: A for every meal (proposed), or the last one viewed, remembered.
46. v5, **ruled O416 (the recommended answer)**: the skeleton's head (O410): keep the draft's height (proposed; a live plan's meals move up on arrival, as the action row is gone), or match the live head and let drafts move down.
47. v5, **ruled O416 (the recommended answer)**: the live option sheet's hint before part 8: name "Edit in the classic editor" (proposed), or say nothing about how to change it.

**Added 2026-12-23 (5.11.1, 5.11.2):**

60. **Closed:** the results route sends the engine's `progress` per version.
61. **Closed by O529:** the food rule words (5.11.2) are approved; the search says "Not marked vegan" and "Has beef", not "Not vegan" or "Contains beef".

## 17. Plan v5: option tabs, the PDF in More, the side column on desktop (O415, approved O416)

Source: [`../../screens/plan-v5.html`](../../screens/plan-v5.html), its CSS and script blocks marked "V5", built from [`plan-v4.html`](../../screens/plan-v4.html) with [direction B](rows-v1/direction-b.html)'s segmented control as the start of the tabs. Measured on 2026-12-19 in installed Chrome (Playwright), fonts loaded, `#rm=1`. **State: approved 2026-12-19 (O416): "Looks good overall just the meal tabs should be compact"; "Accept all (Recommended)" for open points 34 to 47; "Yes, in part 5 (Recommended)" for "Fit the amounts"; "Keep two (Recommended)" for a new draft's options (O346 stands).** v4 (3.8) was never approved and is superseded by this section; where 3.8 and this section disagree, this section wins. Everything not named here is 3 to 16 and direction A unchanged.

Legend as at the top: "measured", "read from the file", "computed". Values first drawn as proposed defaults were accepted by O416 ("Accept all (Recommended)", open points 34 to 47) and are the design.

What he asked (O415): the client page's button reads "View plan"; the PDF leaves the full-width row for the header's More menu; on desktop the meals stay on the left and "Kept out of this plan" and "Versions and how they went" go on the right; meals with different numbers of options (Breakfast A and B, Lunch only A); adding an option by the planner or by hand, designed end to end; no full-width rows on the phone; "since 6 Aug" out of the head.

### 17.1 The client page's button

The client page's Plan section action on a live plan reads **"View plan"** (was "Open plan") and opens this screen; its More menu row reads "View plan" too. Drafts keep "Review draft" and needs review keeps "Review plan". This is the client page's change, made in its own rework (PR 538 and the built client page), not in this pull request: `screens/client-page-v3.html` (the Plan section action and the menu row), `client-page/design.md` 5.9 and its menu, `packages/app/src/features/client-page/client-page-plan.ts:109`, `client-page-view.ts:390` and their tests (`client-page-sections.test.ts:251`, `client-page-view.test.ts:251`). The old hub's menu (`client-detail/client-hub-more-menu.tsx:121`) and the mobile test that presses "Open plan" (`apps/mobile/src/__tests__/single-press-owner.test.tsx:228-233`) follow when those screens are touched.

### 17.2 Layout

- **Under 1024** (phone 3.1, 768 to 1023 as 3.4, under 360 as 3.5): one column, the head, the meals, then the two wells, as v3 and v4 drew. No full-width row except "Review and publish" on a draft (the screen's one primary, shared 9.2).
- **From 1024**: two columns, `grid-template-columns: minmax(0,1fr) 300px`, column gap 24, `align-items: start`. The head and the meals in column 1; the details `aside` in column 2, rows 1 to 3, 16 below the top (the strip's bottom), its wells stretched to the column's width, 8 apart. A note (no plan, no goal, gate, failed, error) spans both (`.full`). **From 1280** the side column is 360 wide (v3's). From 1024 rather than 1280 (open point 35, ruled O416).
- The meals in column 1 are one column at every width (O401), 20 apart; the pane keeps O346's 1176 cap (open point 31 stands, unchanged).
- The side column scrolls with the page, as v3 (no sticky part).

Measured, live plan (version 3) unless named:

| Size, state            | Part                   | x        | y        | Width    | Height    | Notes                                                                                          |
| ---------------------- | ---------------------- | -------- | -------- | -------- | --------- | ---------------------------------------------------------------------------------------------- |
| 390x844                | Head row               | 40       | 60       | 310      | 32        | h1 120.7 × 32, chip 168.7, 64                                                                  |
| 390x844                | Meals                  | 28       | 254      | 334      | 1072      | the key ends at 234; no action row on a live plan                                              |
| 390x844                | Option row (Breakfast) | 44       | 288      | 302      | 44        | control 44, 298, 92.9 × 28; a segment 44.8 × 24 (44 × 44 to touch)                             |
| 390x844                | Option (Breakfast A)   | 44       | 332      | 302      | 206       | six foods; "640 of about 636 kcal"                                                             |
| 390x844                | Wells                  | 28       | 1346     | 334      | 456       | Kept out 166, Versions 282; content 1806 tall (v4: 2570)                                       |
| 390x844, first draft   | Actions                | 40       | 314      | 310      | 46        | "Review and publish"; meals from 380; option row 48 tall; "Add option C" 152.9, 418, 99.8 × 44 |
| 320x700, first draft   | Option row             | 44       | 406      | 232      | 48        | "Add option C" fits beside the control (152.9, 410)                                            |
| 800x900                | Pane                   | 156      | 8        | 488      | 800       | 3.4's column; wells under the meals, 464 wide                                                  |
| 1024x760               | Head row; meals        | 280; 260 | 80; 290  | 372; 412 | 40        | the key wraps to two lines                                                                     |
| 1024x760               | Side                   | 696      | 88       | 300      | 464       | Kept out 174, Versions 282                                                                     |
| 1100x760               | Meals; side            | 260; 772 | 266; 88  | 488; 300 | 1096; 464 | content 1370 tall                                                                              |
| 1440x1000              | Head row               | 280      | 80       | 728      | 40        | energy 136, macro bar, key 226                                                                 |
| 1440x1000              | Meals                  | 260      | 266      | 768      | 1096      | Breakfast 288, Lunch (one option) 224, Dinner 262                                              |
| 1440x1000              | Option row; option     | 276      | 300; 344 | 736      | 44; 206   | control 92.9 × 28                                                                              |
| 1440x1000              | Side                   | 1052     | 88       | 360      | 464       | Kept out 174, Versions 282; content 1370 tall                                                  |
| 1440x1000, first draft | Actions                | 280      | 302      | 728      | 56        | the button at most 280 wide (5.3); meals from 378                                              |

No sideways scroll at 320, 390, 800, 1024, 1100 or 1440.

### 17.3 The head (replaces 5.3 items 1, 3 and 7 where they differ)

- Head row: the h1 and the chip only. **No caption** ("since 6 Aug", "live since", "made today", "from version n", "from the {date} check-in" all leave the head). With a plan name, the row adds "version {n}" (14/20 `ink-2`, as the caption's recipe) so the number stays visible.
- Where the dates go (ruled O416, open point 36): the live date opens the live row of "Versions" ("Since 6 Aug · 5 weeks · …", 17.5); a draft from a check-in starts its line "From the {30 Jul} check-in: {120} kcal a day less than version {n−1}. …"; a draft started from a version starts its line "Started from version {n}. The client cannot see this version until you publish." (built with the same {n} as 17.5, `diff.live.version`; a draft with no live version to compare with keeps the line without the first sentence); a first draft's "made today" is dropped (its line already says the client cannot see it).
- Actions: **a live plan has no action row** (the PDF is in More, 17.4; "Start a new draft" is in More too). A draft keeps "Review and publish", needs review keeps "Review plan" (5.3 item 7's recipe).

### 17.4 The More menu (replaces 5.7's "drafts only")

The More button (5.1) shows on **every loaded plan**: live, draft and needs review. Shared 9.25, positions as 5.7 (measured at 1440x1000 on a live plan: 1128, 70, 280 × 128, rows 264 × 64; at 390x844: 8, 724, 374 × 112, rows 358 × 48).

| State               | Rows                                                                                                                                                                                                                                                               |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Live                | "Start a new draft" (`edit`, small line "The same meals, refitted to today's targets"; waits on part 8, "same meals, resized", and stays hidden until then per O346); "Download as PDF" (`dl`, small line "The version the client follows"; `GET …/diet-plan.pdf`) |
| Draft, needs review | 5.7's rows. A draft next to a live plan also has the live row "Download as PDF", for the live plan, between "New meals for the whole draft" and "Discard this draft" (O849). Needs review: no PDF (O416, open point 37)                                            |

The classic editor is gone from the web (O802), so no row opens it. "Download as PDF" is on a live plan and on a draft next to one, and always downloads the live plan; from a draft it saves nothing first (O849). If that plan stopped being live meanwhile, no file is saved, the menu closes, the page reads again and says "This plan was changed somewhere else, so it was loaded again." With unsaved changes the page does not read again: the changes stay and the row says "Couldn't prepare the PDF. Try again." While the PDF loads the row shows the shipped busy state; a failed download shows the shipped error line under the row. A plan with no row (replaced, or none) has no More button (O811).

### 17.5 The side column (replaces 5.6's placement)

The same `aside` "Details" and wells as 5.6. On the right from 1024 (17.2); under the meals below it. "Versions and how they went" shows whenever a version has been published (in the file: version 2 and later); each row's result line starts with its dates: the live row "Since {6 Aug} · {5} weeks · …", the others "{2 Jul} to {6 Aug} · {5} weeks · …". An open draft is the first row, disabled: a draft from a check-in "From the {30 Jul} check-in, not published yet"; a draft from a version "From version {n}, not published yet" (built: the {n} is the live version the draft's diff compares with, `diff.live.version`, because the API does not say which version a draft was started from; a draft that is not the one shown, or has no live version to compare with, says "Not published yet"). The v4 container query (three-column rows) does not apply: the column is never 640 wide.

### 17.6 A meal's options: tabs (replaces 5.4's list well and 5.5's side-by-side cards)

Ruled (O415, O416, O417, open point 34): **one option at a time, chosen with a compact control that sits with the option**, sized to its letters, with no rule line and no full-width bar. It is shared 9.18's range control (the `field` track): in code `GdSegmented` with `variant="range"` (`packages/ui` `GD_SEGMENTED.range`: padding 2, track radius 12, thumb and buttons 10, `min-height` 24, 12 px labels, a 10 px overhang above and below to 44 to touch), `buttonPadX={18}` (so each button is at least 44 wide) and `gap={4}` (the letter and its alert) and `buttonMinWidth={44}`. The shared control gains two optional inputs that no other caller sets: an item's `alert` (`over` or `flag`, a 12 px `alert` after the label; shared 9.1) and `buttonMinWidth` (a least button width). O416's section control (34 tall) was still too heavy against the meal ("the meal option tabs need to be compact", O417). Direction A's side-by-side cards were the alternative and are not used.

The meal's title line is the name alone (and a draft snack's "Remove"); no figure (O417). The meal's well (`.well.flat`, padding `4px 16px`) holds, in order:

1. **The option row** (`.sw5`): flex, wrap, items centred, gap `0 16px`, `min-height: 44px`, padding-top 4, no rule line; the option's first line follows 6 below.
   - With **two or three options**: the compact control (above), named "{Breakfast} options". Track padding 2, radius 12 (28 tall). One segment per option, `flex: none`, `min-height: 24px`, `min-width: 44px`, padding `0 18px`, radius 10, gap 4, with a transparent 10 px overhang above and below (44 × 44 to touch: WCAG 2.5.8 and shared 12's 44 px rule): the letter (12 px display 650, line height 1) and, when the option is out of range or holds an allergen, a 12 px `alert` (stroke 2.4) in `over` or `flag`. Named "Option {A}, {in range | out of range | contains an allergen}". Pressed state `aria-pressed`. The thumb is shared 9.1's.
   - **When the letters are wider than the card** (2026-12-24, B19: an older plan can hold up to seven options, A to G): the control scrolls sideways inside the card. Its scroller runs edge to edge (`margin: -10px -16px; padding: 10px 16px`, which keeps the 44 px touch size), shows no scrollbar, and fades 40 px at an edge only while more letters lie past it. The chosen letter is brought fully into view, 56 px from the edge (smooth; at once under reduced motion). When every letter fits, nothing scrolls or fades. A new plan still stops at three options.
   - On a **draft** with fewer than three options: a text button "Add option {B|C}" with a 14 px `plus`, 44 tall, after the control (17.7). Named "Add option {B} to {Lunch}". It fits beside the control at 320 (measured).
   - With **one option**, on a live plan: no row at all. On a draft: the row holds only "Add option B". Add option is on drafts only, as drawn (O417, "Draft-only, as drawn (Recommended)").
2. **The chosen option** (`.op5`): a button, full width, padding `12px 0 14px`, radius 10, left-aligned, opening the option sheet (5.8). First line (`min-height: 28px`, gap 12, 8 above the foods): the figure against the target, "{612} of about {640} kcal" (O417: "{612}" 15 px 650 tabular, " of about {640} kcal" 13/20 400 `ink-2`; the target is drift `aboutKcal`; without one, "{612} kcal"), and at the far end 5.5's mark ("in range", "{+7}%", "allergy", "macros off", or none). Then 5.5's foods grid, change marks and allergen line, with no 40 px indent (there is no letter disc). Its name: "{Lunch}, option {A}: {foods}. {612} of about {640} kilocalories, {in range…}". Hover underlines the food names.

Which option shows when the page opens: A for every meal (ruled O416, open point 45); the choice is kept while the page is open, not saved. After an option is added it becomes the chosen one; after the chosen option is removed, the one now in its place (or the last) is chosen.

Every option's problems stay visible while hidden: the segment's `alert` carries them, so a hidden out-of-range or allergen option is never missed (and the review sheet, 5.9, still counts every option).

### 17.7 Adding an option (draft only; part 5)

**Entry:** "Add option {B|C}" in the meal's option bar. It opens a sheet (shared 9.6), "Add option {C} to {Lunch}", hint "{Lunch} should come to about {890} kcal, give or take {5}%. Either way the option is checked against the client's allergies and rules." Two large rows (`.pick5`: 76 tall at least, padding `14px 16px`, radius 20, `field` fill, `inset 0 0 0 1px rule`; a 40 px disc in the thumb recipe with the icon; the title 15/20 650; the line 13/18 `ink-2`; a 16 px `right` in `ink-2`), 8 apart, then "Cancel" (quiet). Measured: 1048, 164, 336 × 86 at 1440x1000; 32, 534, 326 × 86 at 390x844. Focus starts on the first row.

1. "Let the planner build it" (`swap`): "A new mix of allowed foods, fitted to the meal. Takes a few seconds."
2. "Build it yourself" (`edit`): "Search foods and set the amounts. The planner works out the energy and checks the range."

This choice sheet, not one tap straight to the planner (open point 38, ruled O416).

**A. The planner builds it** (`PATCH /v1/meal-plans/{id}` with the one op `add-option {mealIndex}`; exists today: the solver fills it through the regenerate-meal path with the same candidate pool, tolerance and allergen post-check, and the model only names it, failing closed to `fallbackNarrative`; ADR-0001 holds).

| Step                         | What shows                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Pressed                      | The sheet closes. The bar gains the new segment, pressed, disabled, its letter with a breathing 8 px dot (`currentColor`, shared `breathe` at 600 ms); "Add option" hides. The option's place shows the stage line (shared 9.56's look, 14/20): "Building option {C}: allowed foods, fitted to about {890} kcal", then four skeleton lines (20 tall, 8 apart, 62%, 48%, 70%, 40% wide, 16 in). Focus moves to the stage line (no ring, as on a heading), because the button that had it is gone; that reads the line, so it is no live region and nothing else is announced. |
| Answered                     | The new option shows, chosen, with 7.6's bump. Under the bar: "Option {C} added by the planner." (13/20 `ink-2`, a 14 px `check`) and a text button "Undo" (44 tall). Focus moves to the new segment. Announced "Option {C} added to {Lunch}, {882} kilocalories, in range."                                                                                                                                                                                                                                                                                                 |
| Undo                         | `remove-option {mealIndex, option}` with no confirm (it was just made). The line goes; the option before it is chosen; focus to "Add option". Announced "Option {C} removed. {Lunch} has {2} options." The Undo line stays until the next edit or until the page is left; it does not time out (ruled O416, open point 42).                                                                                                                                                                                                                                                  |
| Failed: `SOLVER_FAILED`      | The new segment goes. In the well, under the bar, an alert block (`role="alert"`, a 16 px `alert` in `flag`, 14/20): "**Couldn't build option {C}**" / "The allowed foods can't reach about {890} kcal for {lunch} inside the portion limits. Nothing was added." with "Try again" (`swap`) and "Build it yourself" (`edit`), text buttons 44 tall, 20 apart. "Add option" hides while it shows.                                                                                                                                                                             |
| Failed: network or timeout   | The same block, second line "Couldn't reach the server. Nothing was added." (ruled O416)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| Refused: `OPTION_LIMIT`      | Cannot happen from the UI (the add hides at three); if the server says so, the page reloads the plan.                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Refused: `PLAN_NOT_EDITABLE` | The plan was published or discarded elsewhere: the page reloads it (ruled O416). Focus moves to the chosen option                                                                                                                                                                                                                                                                                                                                                                                                                                                            |

**B. The coach builds it** (exists today: `GET /v1/foods?q=` for search, which returns `per100g`, `allergenTags` and serving units; one `PATCH` `add {day: next option, mealIndex, mealSlot, foodId, portionGrams}` per food; the server refuses an allergen food with `ALLERGEN_CONFLICT` and a skipped option number with `OPTION_GAP`; every energy and the range come back from `GET …/drift`, which answers per option). No number on this sheet is worked out on the device.

- The sheet: title "{Lunch}, option {C}" with a "New" draft chip; hint "Add foods and set the amounts. {Lunch} should come to about {890} kcal, give or take {5}%."; under it, pinned above the scrolling body, "Add a food" (5.10's label) and the search field (5.10's field, `type="search"`, placeholder "Search foods, such as rice"; measured 32, 320, 326 × 52 at 390x844). Focus starts in the field.
- Results (as the coach types; at most 6 shown, the API sends up to 100): one row each (`.res5`: 52 tall at least, padding `8px 4px`, radius 10, a `rule` line between): the food's name (14/20 500) and at the right "{130} kcal per 100 g" (13 px `ink-2`, tabular; the catalog's figure). A food that holds one of the client's allergens (the drift's `checkedAgainst` codes against `allergenTags`) is disabled, its name `ink-2`, with "Contains {peanut}, a severe allergy for this client" (12/16 500 `flag`); pressing it only announces that. No match: "No food in the catalog matches "{xyz}"." (14/20 `ink-2`).
- With no food yet: "No foods yet. Option {C} is saved with the first food you add; the client sees nothing until you publish." and one button, "Cancel". Nothing is created until the first food.
- Picking a food adds it at a starting amount: its first serving unit, else 100 g, never over its `max_units` (ruled O416, open point 40). It saves at once (the `add` op); the query clears and focus returns to the field. Announced "{Chicken breast}, {100 g}, added to option {C}. Saved." The page behind shows the new option, chosen, as soon as the first food is saved.
- Below the results: "In option {C}" (`.sh-h`), then 5.8's food rows (name, energy from the server, stepper, Swap, the `x` while the option has more than one food), each change saved as it is made (`set-portion`, `swap`, `remove`); then 5.8's total ("In range" or "Under by {57}%", the energy).
- When the total is out of range: "Fit the amounts to about {890} kcal" (`swap`, text button, 44 tall). `PATCH` op `{ op: "fit-amounts", mealIndex, option, shown? }` (built, O504): it keeps the foods and sets their amounts, in half units, so the calories come within the tolerance of the meal's share and the macros as close as they can; an option whose macros are still off keeps its mark. 422 `FIT_FAILED`, whose detail gives the reason: no amounts reach the share (`reason=TARGET_OUT_OF_REACH` or `NO_AMOUNTS_IN_RANGE`), the same food twice (`DUPLICATE_FOOD`), more than eight foods (`TOO_MANY_FOODS`) or a search that ended without an answer (`SEARCH_LIMIT`); 422 `OPTION_NOT_FOUND`, 409 `PLAN_CHANGED`. Ruled (O416, "Yes, in part 5 (Recommended)"): built in part 5 as engine work in `packages/core`, a protected path (CODEOWNERS: the owner reviews it), with its `PATCH` op in `apps/api`. The link shows while the calories are out of range; with only the macros off it is gone, as the op promises calories (O504). It waits while an amount is being saved. Announced "Amounts fitted. Option total {890} kilocalories, in range." and focus goes to "Done". A refusal shows under it in the place of a failed new meal (17.7 A), with "Try again": "These foods can't reach about {890} kcal for {lunch} inside the portion limits. Nothing was changed." (O649, "These foods (Recommended)": the coach picked them). The other reasons have their own line (O664, "Use the three (Recommended)"): the same food twice, "{Rice} is in this option twice. Remove one, then fit the amounts. Nothing was changed."; more than eight foods, "This option has more than 8 foods. Remove some, then fit the amounts. Nothing was changed."; the search ran out, "Couldn't find amounts for these foods in time. Change an amount yourself or swap a food. Nothing was changed." The line goes away when another edit of the option starts. A failed new meal keeps "The allowed foods can't reach …".
- A food whose save failed: its row stays, its energy "– kcal", the amount as text, and "Not saved: the connection dropped." (12/16 500 `flag`, a 12 px `alert`, `role="alert"`) with "Try again". The total stays the server's last answer and does not count it.
- Buttons: "Remove option" (the danger button; 17.8's confirm) and "Done" (primary). Closing by the scrim or Escape is the same as "Done": what is saved stays. An out-of-range option is allowed on the draft; the review sheet (5.9) asks for the out-of-range box before publish.

**v6 (section 18).** In B, "It saves at once", "each change saved as it is made", "Option {C} is saved with the first food you add", the announced "Saved." and the row "A food whose save failed" no longer hold. With one "Save" the foods of a hand-built option wait like every other change, the empty state reads "Option {C} is added when you press Save; the client sees nothing until you publish.", and a failed save is one message in the bar (18.2). In A, the planner's request is still sent at once, after the waiting changes are saved (18.4); "Fit the amounts" the same.

### 17.8 Removing an option (draft only)

From the option sheet's "Remove option" (5.8; shown only while the meal has more than one option, the server refuses the last with `LAST_OPTION`). The confirm (5.12) says what moves: "Remove {Dinner} option {B}?" / "{Dinner} will have {2} options left. Option {C} becomes {B}. You can add one again later." (two later options: "Options {B} and {C} become {A} and {B}."; more, in an older plan with up to seven: "Options {D}, {E} and {F} become {C}, {D} and {E}."; the last option: no middle sentence; three or more left: no "You can add one again later.", because Add option hides). Buttons "Keep option" and "Remove option". `remove-option {mealIndex, option}`; the server moves the later ones up. After it the sheet closes, the option now in that place is chosen, and "{Dinner} option {B} removed." is announced.

### 17.9 A live plan

Read only. The tabs still switch options. No "Add option", no snack "Remove", no "Add a snack". The option sheet's hint ends "A live plan cannot be edited. To change it, start a new draft from the More menu."

### 17.10 States added or changed (section 6)

| State                       | What shows                                                                                                                                                                                               |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Live                        | 17.3 (no caption, no action row), More with "Start a new draft" (part 8) and "Download as PDF", tabs, wells on the right from 1024                                                                       |
| Any draft                   | 17.3, More with 5.7's rows, "Add option {B                                                                                                                                                               | C}" in every bar with fewer than three options |
| A meal with 1, 2, 3 options | 17.6 (the file: Lunch one, Breakfast and Snack two, Dinner three)                                                                                                                                        |
| Adding by the planner       | 17.7 A: building, answered with Undo, failed                                                                                                                                                             |
| Adding by hand              | 17.7 B: empty, results, an allergen result, foods added, out of range with "Fit the amounts" (new API), a failed save                                                                                    |
| Removing an option          | 17.8                                                                                                                                                                                                     |
| Loading                     | 6's skeleton; nothing in the side column. A live plan's loaded head is now shorter than the skeleton's head (no action row), so the meals move up on arrival at a live plan (O410's rule; open point 46) |

The demo files' safety line shown with no allergy recorded (14.3) is fixed in the v5 file.

### 17.11 Motion

| Moment                | Trigger             | What moves                                                                                                                                             | Duration, curve            | Reduced motion            |
| --------------------- | ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------- | ------------------------- |
| Switch option         | a segment           | the thumb (shared 9.1: 390 ms, control spring); the new option slides in 12 px from the side it lies on (right for a later letter) with opacity 0 to 1 | 240 ms `out` (direction B) | the thumb jumps, no slide |
| Building              | the planner add     | the segment's dot and the stage line's dot breathe; skeleton lines breathe                                                                             | shared 9.56, 9.8           | still                     |
| Option added          | the server's answer | 7.6's bump on the new option                                                                                                                           | 420 ms                     | none                      |
| Undo, remove, failed  | —                   | a cut (7.5; open point 13 stands)                                                                                                                      | —                          | —                         |
| Sheets, menu, confirm | —                   | 7.3                                                                                                                                                    | —                          | 7.10                      |

Interrupted: a second switch while the slide runs restarts it from the new option. No haptics (7.11 unchanged).

### 17.12 Keys and names

- Tab order inside a meal: the segments (each a button), "Add option", the chosen option, then the next meal. Arrow keys in the control: as shared 9.1 (the file uses Tab only; open point 17 covers the menu, this control follows whatever shared 9.1 rules).
- Announcements added to 9.2: "{Lunch}, option {B}" on a switch; the add, undo, failure (the alert block itself), food added, "Saved.", amounts fitted, option removed lines above.
- Touch targets: segments 44.8 × 24 drawn, 44 × 44 to touch (the 10 px overhang); "Add option", "Undo", "Try again", "Build it yourself", "Fit the amounts" 44 tall; result rows 52; choice rows 76.

### 17.13 Data and API

| Element                                         | Source                                                                                                                            | Exists today                                                            |
| ----------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Options per meal, 1 to 3, up to 7 in old plans  | items' `day` as the option number (schemas.ts 331)                                                                                | yes                                                                     |
| A segment's alert, the option's mark            | drift `options[]` (`inRange`, `offPct`), `allergens.conflicts`                                                                    | yes                                                                     |
| Add by the planner                              | `PATCH` op `add-option {mealIndex}` (alone in its request); errors `OPTION_LIMIT`, `SOLVER_FAILED`, `PLAN_NOT_EDITABLE`           | yes                                                                     |
| Remove, Undo                                    | `PATCH` op `remove-option {mealIndex, option}`; `LAST_OPTION`, `OPTION_NOT_FOUND`                                                 | yes                                                                     |
| Food search                                     | `GET /v1/foods?q=` (`name`, `per100g`, `allergenTags`, units; at most 100); with `clientId=`, `brokenRule` (O501)                 | yes                                                                     |
| Add a food by hand                              | `PATCH` op `add {day, mealIndex, mealSlot, foodId, portionGrams}`; `ALLERGEN_CONFLICT`, `FOOD_RULE_CONFLICT` (O501), `OPTION_GAP` | yes                                                                     |
| The client's allergen codes for the result rows | drift `allergens.checkedAgainst`                                                                                                  | yes                                                                     |
| Fit the amounts                                 | an op that refits an option's portions to its meal's share                                                                        | built: the `fit-amounts` op of `PATCH /v1/meal-plans/{id}` (O416, O504) |
| PDF in More                                     | `GET …/diet-plan.pdf`                                                                                                             | yes                                                                     |
| Version row dates                               | `listPlans` (`publishedAt`; the next version's `publishedAt` as the end)                                                          | yes                                                                     |

### 17.14 What PR 440 (part 2) changes to match, after his approval

PR 440 is the read-only part; the add and remove flows (17.7, 17.8) and the menu (17.4's draft rows) are part 5.

- `plan-deck-web-css.ts`: the 1280 grid (lines 196 to 201) moves to 1024 with a 300 px side column, and 360 from 1280; the meal well's side-by-side option grid (`.ops`, `--n`) goes; add the option bar, the segment's alert colours and the slide (17.6, 17.11). Do not apply v4's well grid. `PLAN_PANE.start` should follow `useGdContentStart()` (the v4 finding, still true).
- `plan-deck-meal.tsx`, `plan-deck-option-row.tsx`: the option row (`GdSegmented` with `variant="range"`, `buttonPadX={18}`, `gap={4}`, `buttonMinWidth={44}`, 17.6; the shared control's optional item `alert` and `buttonMinWidth`, shared 9.1), the option's "{612} of about {640} kcal" line, and the meal title without its figure and one chosen option per meal; no bar for a meal with one option; tests for one, two and three options.
- `plan-deck-head.tsx`, `plan-deck-view.ts`: drop the caption and the live PDF button and its error line; keep the plan-name "version {n}" text.
- `plan-deck-more-sheet.tsx`, `plan-deck-strip.tsx`, `plan-deck-screen.tsx`: More on a live plan too, with "Download as PDF" (busy and error states move here from the head).
- `plan-deck-side.tsx`: the version rows' dates (17.5); the doc comment.
- `plan-deck-loading.tsx`, `plan-deck-skeleton.tsx`: per open point 46.
- Screenshots beside `plan-v5.html` at 390, 1100 and 1440, light and dark (O149).

**Truth check.** Every measured value in this section was read from `plan-v5.html` in installed Chrome on 2026-12-19. The API claims were read on `design/plan-v4` at d84eb55c: `apps/api/src/schemas.ts` 323 to 391 (the ops), `apps/api/src/routes/plans.ts` (foods, the PATCH errors, regenerate), `packages/modules/src/nutrition/plans.ts` (`addOption`, `patchPlan`) and `plan-ops.ts` (`applyAdd`, `remove-option`). The demo numbers in the file are summed in its script, never the engine's.

## 18. Plan v6: one "Save" for the whole plan (2026-12-25)

Source: [`../../screens/plan-v6.html`](../../screens/plan-v6.html), which is `plan-v5.html` with one style block and one script block marked "V6" at the end, and without the web font link (it makes no outside request, so system fonts stand in for Onest and Schibsted Grotesk; sizes and spacing are v5's). Measured on 2026-12-25 in headless Chromium (Playwright), `#rm=1`, at 390x844 and 1440x1000. **State: decided by the owner on 2026-12-25 and built, with 18.9 and 18.10: O783 ("One "Save" for the whole plan"), O785 ("The bar, as drawn (Recommended)"), O787 ("Save first, and say so (Recommended)"), O788 ("Say so and load it again (Recommended)"), O789 ("Browser asks, then lost (Recommended)"), O791 ("Ask the server, as today (Recommended)"), O792 ("Stop at 50 and say so (Recommended)").** Everything not named here is sections 3 to 17 unchanged. The contract for builders is [`docs/specs/plan-one-save.md`](../../../specs/plan-one-save.md).

The file's proto panel has a group "v6: one Save": "Change two amounts", "The next save fails", "The next save: changed somewhere else", "Add a food the server refuses". Review addresses: `#v6=dirty`, `saving`, `saved`, `fail`, `refuse` (with `&show=1`), `moved` (with `&dlg=1`), `leave`, `review`, `discard`; `&theme=dark`. The file also adds one rule so the proto panel starts closed; that is a control, not design.

**The file and the build differ here (O827, "Dimmed, as built (Recommended)"):** while a save runs, the file keeps "Save and review" and "+ Add option" at full strength. They can't be used then, so the build shows them dimmed.

### 18.1 What waits and what does not

A draft's changes (an amount, a swap, an added or removed food, a removed option, an option built by hand) are kept by the page and sent together when the coach presses "Save". The plan name keeps its own sheet and save (5.10). The planner's actions ("Let the planner build it", "Fit the amounts", "New meal for this option", "New meals for the whole draft") are requests of their own (18.4). Every energy, total and "in range" on screen still comes from the server: after each change the page asks the server to check the waiting changes without storing them (O791; spec 2.1). The file sums them in its script, as v5 does.

### 18.2 The save bar

A bar at the bottom of the plan, in the pane's scroller after the page's content, shown only while changes wait, while a save runs, and for 4 s after a save (O785). With nothing to save there is no bar. It floats over the meals (`position: sticky`), so the page does not move when it comes or goes.

- Box: top glass `g3` over solid `base` (shared 9.59's "a toast that stays", so the rows behind never show through the words), the light edge of `.glass`, radius 26, padding 8, `z-index: 7`, `margin-top: 12px`. Phone: `bottom: 12px` (the pane already ends above the dock), a column, gap 8. From 1024: `bottom: 24px`, one row, text at the left and buttons at the right, gap 16.
- Text (`.b6t`): 14/20 500 `ink`, `text-wrap: pretty`, padding `4px 8px 0` (from 1024 `0 12px`); a second line 13/18 400 `ink-2`. A failure: the first line in `flag` after a 16 px `alert` (stroke 2.2, 8 before the words); the second line stays `ink-2`.
- Buttons (`.b6a`, gap 8): the way back, quiet (`field`, `inset 0 0 0 1px rule`, `flex: none`, padding `0 20px`), and the main one (`.a-go`, the lens fill, 650), which takes the rest on a phone and is 240 wide from 1024. 48 tall on a phone, 56 from 1024, radius 18, 15 px. A waiting button: `aria-disabled`, opacity .4.
- Measured, changes waiting: 28, 614, 334 × 114 at 390x844 (text 318 × 42; "Discard changes" 156.9 × 48; "Save" 153.1 × 48 at 200.9, 672); 260, 864, 1152 × 72 at 1440x1000 ("Discard changes" 156.9 × 56 at 999.1, 872; "Save" 240 × 56 at 1164, 872). Saving: 334 × 96 at 390. Saved: 334 × 68 at 390 (padding `10px 12px 14px`); 1152 × 56 at 1440 (padding `18px 12px`). A refused food, three lines of words at 390: 334 × 172.

| State                   | Words                                                                                                                                                             | Buttons                                              |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| Changes wait            | "{2} unsaved changes" ("1 unsaved change") / "Saved together when you press Save."                                                                                | "Discard changes", "Save"                            |
| Saving                  | a 6 px dot, then "Saving {2} changes…"                                                                                                                            | "Discard changes" (waiting), "Saving…" (`aria-busy`) |
| Saved                   | a 16 px `check`, "Saved. The client sees nothing until you publish."; leaves after 4 s (shared 9.59's time for a toast without a button)                          | none                                                 |
| Not saved, no answer    | "Not saved: couldn't reach the server." / "Your {2} changes are still here."                                                                                      | "Discard changes", "Try again"                       |
| Not saved, refused food | "Not saved: {Peanut butter} in {Breakfast}, option {B} contains {peanut}, a severe allergy for this client." / "Nothing was saved. Swap or remove it, then save." | "Discard changes", "Show the food"                   |
| Changed somewhere else  | "This plan was changed somewhere else." / "Your {2} changes can't be saved on top of it."                                                                         | "Load the plan again"                                |

A food rule in place of an allergy: the server's title for the rule in place of "contains {peanut}, a severe allergy for this client" (not drawn).

**Motion.** Taken from the bar of the meal instructions page as built (`meal-instructions-web-css.ts`), which rises with its page and never leaves.

| Moment           | Values                                                                                                                                                                                                                                                                                   |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| In               | That bar's rise: from opacity 0 and `translateY(12px)`, 492 ms, on the layout spring (stiffness 260, damping 28, mass 1) as `linear()`, with the fallback `cubic-bezier(.3, 1.3, .55, 1)`. No delay (that bar's 40 ms belongs to its page's arrival). The file draws the fallback curve. |
| Out              | Not built on that bar. Shared 9.54's leave: 180 ms, `cubic-bezier(.5, 0, .9, .4)`, to opacity 0 and `translateY(12px)`; no presses while it goes; then hidden.                                                                                                                           |
| Saving           | That page's dot: 6 px, `currentColor`, breathing to opacity .35 over 600 ms, `ease-in-out`, back and forth.                                                                                                                                                                              |
| Saved, not saved | The words and buttons change in place; nothing moves.                                                                                                                                                                                                                                    |
| Reduced motion   | No animation: the bar shows and leaves at once and the dot stands still (`.rm` and `prefers-reduced-motion: reduce`).                                                                                                                                                                    |

### 18.3 The option sheet

5.8 and 17.7 B, with these changes. Under the total, while changes wait, a line 13/20 400 `ink-2`, 8 below: "Not saved yet. Press Done, then Save." "Done" closes the sheet and saves nothing. The hand-built option's empty state reads "No foods yet. Option {C} is added when you press Save; the client sees nothing until you publish." A food the save refused carries, across both columns, 12/16 500 `flag`: "Refused: contains {peanut}, a severe allergy for this client."; "Show the food" (18.2) chooses that option, opens its sheet and scrolls that row to the middle of the sheet, above the buttons.

While a check is out (18.1), the changed food's energy and the option's total wait at 45% opacity with `aria-busy`. "Swap" on a food that was added and is not saved yet waits the same way until the check has answered for that food, because the new food gets the amount for the same energy and that energy comes from the check (O794; spec 2.4). A check that got no answer: the food's energy reads "– kcal", the total keeps the server's last answer, and under the row, in 17.7 B's failed-row recipe (12/16 500 `flag`, a 12 px `alert`, `role="alert"`): "Not checked: couldn't reach the server." with "Try again". Drawn for the meal card in 18.9.

### 18.4 The head's button, and the planner's actions (O787)

While changes wait, "Review and publish" reads "Save and review" (the same button, 5.3). One press saves and, when the save worked, opens the review sheet (5.9); when it failed the sheet does not open and the bar says why. A planner action pressed while changes wait does the same: the waiting changes are saved first, the bar shows "Saving {2} changes…" then "Saved.", then the action starts; a failed save stops it. The "Add option" sheet's first row adds to its line: "Your {2} unsaved changes are saved first." What the planner makes is saved by its own request and is never counted as a waiting change; its "Undo" (17.7 A) is unchanged.

### 18.5 Leaving

With changes waiting, Back, the dock and the sidebar open the forms' leave sheet (shared 9.6; the check-in screen's is the model): "Discard your changes?" / "{2} unsaved changes to this draft have not been saved. The draft itself stays as it was last saved." Buttons "Keep editing" (focus) and "Discard changes", both quiet. After a save that failed: "Leave with unsaved changes?" / "The save didn't work. Your {2} unsaved changes are kept until you sign out or reload, and "Open plan" brings you back to them." with "Keep editing" and "Leave"; the changes stay in the app's memory and the page comes back with them (shared 9.61, O746, O749). A reload or a closed tab: the browser's own question, then the waiting changes are lost (O789). Measured at 390x844: the sheet 8, 636, 374 × 200.

### 18.6 Dialogs

Shared 9.54's dialog.

- "Discard changes" in the bar: "Discard {2} unsaved changes?" / "The draft goes back to how it was last saved. The draft itself stays." Buttons "Keep changes" and "Discard changes". Afterwards "Changes discarded. The draft is as it was last saved." is announced. "Discard this draft" in the More menu (5.7, 5.12) is unchanged and deletes the draft; the two never share a word: "changes" here, "draft" there.
- The plan was changed somewhere else (O788): "This plan was changed somewhere else" / "Your {2} unsaved changes can't be saved on top of it. Loading the plan again drops them." Buttons "Look first" (the way back: the dialog closes and the bar holds only "Load the plan again", so the coach can read the changes before they go) and "Load the plan again". After loading, "This plan was changed somewhere else, so it was loaded again." is announced, the sentence of 5.8 (O781).
- "Review and publish" stays visible behind an open sheet at every width, as the file draws it (it used to fade below 1024).
- "Remove option" keeps 17.8's confirm; the removal then waits for "Save".

Measured: the discard dialog 358 × 194 at 390x844 and 360 × 194 at 1440x1000; the "changed somewhere else" dialog 358 × 222 and 360 × 222.

### 18.7 Focus, keys and the screen reader

- The bar is a `region` named "Unsaved changes"; its words are a `status` (polite). It is said when the bar appears, when a save starts, and when it is saved or not saved. A change of the count while the bar is open is not said again: the amount's own announcement (7.4, 9.2) stands. In the file the words are plain text and a hidden `status` beside them speaks at those moments only.
- The bar's appearing moves no focus. In reading order it comes after the page's content.
- "Save" pressed: focus stays on the button while it reads "Saving…". Saved: when focus was in the bar, it moves to "Review and publish" before the bar leaves. Not saved: focus stays on the main button, now "Try again", "Show the food" or "Load the plan again" (shared 9.61's rule for a sheet).
- The focus ring on a dark button ("Save", "Review and publish") is `on-lens`, as on the other screens.
- A control of the page that is reached with Tab scrolls clear of the bar (WCAG 2.2, 2.4.11): it stops 12 above the bar on a phone and 24 from 1024, whatever the bar's height is. The page measures the bar, whose words can take several lines.
- "Show the food": focus goes to that food's "Swap", once the sheet has opened and the row can be seen.
- The leave sheet starts on "Keep editing"; the dialogs on their way back; Escape or the scrim takes the way back (shared 9.6, 9.54).
- Buttons are 48 tall on a phone and 56 from 1024. No key of its own for "Save".
- Contrast, worked out from the file's own colour values on the bar's solid fill: the failure line (`flag`) 11.46:1 in the dark theme (9.79:1 at the lighter top edge) and 6.41:1 in the light; the second line (`ink-2`) 9.92:1 or more in the dark and 8.54:1 or more in the light.

### 18.8 Not drawn, and open

- Not drawn: a food rule's refusal; two refused foods in one save (shown one after the other); the bar between 391 and 1439 wide. Where the main button would not hold its words (320 wide, "Show the food"), it goes to a row of its own under "Discard changes".
- The count in the file's bar is a demo count: after an option is removed it also counts the options behind it. The build counts its own list (spec 2.4).
- The phone app is not designed here (15): it needs its own leave question on the back gesture and its own bar above the tab bar.

### 18.9 The states v7 draws (O795 to O799)

Source: [`../../mocks/S06/plan-v7.html`](../../mocks/S06/plan-v7.html), review addresses `#o=1a`, `1b`, `2` (with `&show=1`), `3`, `4`, `5a`, `5b`, `6`, `6s`. The bar's box, motion and buttons are 18.2's.

| State                                       | Words                                                                                                                                                                              | Buttons                            |
| ------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| The plan may no longer be read (O795)       | in the "Couldn't load this plan" note: "Your {2} unsaved changes were not saved."; the changes leave the page and the app's memory, and there is no bar                            | the note's own                     |
| Not saved, any other refusal (O795)         | "Not saved: something went wrong." / "Your {2} changes are still here. Change one and save again, or discard them."; as soon as something changes, the bar is "Changes wait" again | "Discard changes"                  |
| A later check refuses a waiting food (O796) | "{Peanut butter} in {Breakfast}, option {B} contains {peanut}, a severe allergy for this client." / "Swap or remove it, then save."                                                | "Discard changes", "Show the food" |
| 50 changes wait (O792, O799)                | "50 changes are waiting." / "Save them before you change more."                                                                                                                    | "Discard changes", "Save"          |

- **"Discard this draft" with changes waiting (O795):** the question of 5.12 gets one more sentence, "Your {2} unsaved changes go with it." Nothing is saved first and there is no second question.
- **A later refusal (O796):** the food stays, its option carries the `flag` alert mark, and its row in the sheet reads "Contains {peanut}, a severe allergy for this client."
- **The meal card (O798).** Before the check has answered: the foods as the coach changed them; the option's figure and mark are the server's last answer at 45% with `aria-busy`. An option the last check has no figure for is drawn the same way as one built by hand, until the check answers: for example an option whose save had no answer but had arrived. An option built by hand: "– of about {890} kcal" at 45%, no mark, no alert on its tab. A swapped food that is not saved reads "–" for its amount. A check without an answer: nothing is dimmed, and under each changed option stands "Not checked: couldn't reach the server." with "Try again" on its own line, one check for the whole list; "Save" still works.
- **At 50 (O799).** The − and + of the steppers, "Swap" and the `x` of foods that are not in the list, "Add a food", "Remove option" and "Build it yourself" stand at 45% with `aria-disabled`; a press says "50 changes are waiting. Save them before you change more." aloud. In the option sheet that sentence replaces "Not saved yet. Press Done, then Save." Foods already in the list keep working.
- **One difference from the file:** it draws the mark "in range" in amber in picture 5; the page keeps its own colour.

### 18.10 After changes are discarded while a save had no answer, and a swapped food at 50 (O816 to O819)

Source: [`../../mocks/S06/plan-v7-late-states.html`](../../mocks/S06/plan-v7-late-states.html), review addresses `#l=1a`, `1a-off`, `2a`, `3b`, `4a`, `50s`, `50f`; the other addresses are the options not chosen.

| State                                 | Words                                                                                                                                                                                                                                                 | Buttons                   |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------- |
| Reading the plan again (O816)         | a 6 px dot, "Reading the plan again…" / "Your last save had no answer. The page checks whether it arrived."; without a connection the second line is "No connection. The page reads the plan when it is back."                                        | none                      |
| The read failed (O816)                | "The plan couldn't be read again." / "Your discarded changes may have been saved after all."                                                                                                                                                          | "Try again"               |
| The discarded save had arrived (O817) | "Your {2} discarded changes had already been saved." / "They are in the plan now. Change them back if you don't want them."; for one: "Your discarded change had already been saved." / "It is in the plan now. Change it back if you don't want it." | "Close"                   |
| Changed after the failed read (O818)  | "{4} unsaved changes" / "{2} of them undo the changes you discarded. Those had been saved."                                                                                                                                                           | "Discard changes", "Save" |

- While the plan is read the meals stand at 45% and take no press, and "Review and publish" waits. The file still draws that button as usable; the approval came with this correction.
- After a failed read, "Review and publish" and the planner's actions read the plan first and start only when that worked and the plan is as it was (as 18.4 saves first). When it fails again the bar keeps its words. The head's own line about a failed read is not shown beside the bar's.
- When the plan that was read differs, but not by the coach's own save, the words of "Changed somewhere else" (18.2, 18.6) stand.
- **A swapped food at 50 (O819).** A saved food that was swapped is one change; a new amount would be a second. The − and + of its stepper stand at 45%, with "Save first, then change this amount." under it in the row line of 5.8. Its "Swap" and `x` still work. "Fit the amounts", "New meal for this option" and "Let the planner build it" are not dimmed at 50: they save first (18.4).
- **A food with a new amount at 50 (O826).** Its swap would be one more change. Its "Swap" is dimmed, with "Save first, then swap this food." under it, in the same place and style as O819's line. Its stepper and `x` still work.

**Truth check.** The measured boxes and the motion values were read from `plan-v6.html` in headless Chromium on 2026-12-25 at 390x844 and 1440x1000, light and dark, with 0 script errors and 0 outside requests, and every flow of this section was clicked through at both sizes with and without reduced motion. The meal instructions bar's values were read from `packages/app/src/features/meal-instructions-deck/meal-instructions-web-css.ts` and `packages/ui/src/glass-deck/gd-motion.ts` on `main` at f2d5a954. Not checked: Safari and Firefox, a real phone, the motion frame by frame, contrast on a real screen.

### 18.11 A new draft from the live plan (O814, O831, O832)

A live plan's More menu starts with "Start a new draft" ("The same meals, refitted to today's targets"). The draft keeps the plan's name, meals and foods; the server resizes only the options that no longer fit.

- While it is made the menu is closed and the page waits, as for every new draft; its waiting line stops at "Fitting portions" (O834).
- A failure brings the live plan back with one line under the head and "Try again". With no answer from the server: "The draft may not have been made: no answer came back." (O834). A request that never left (offline) says "The draft wasn't made: couldn't reach the server."
- When it arrives the page says "Draft version 4 started from version 3." The line above the main button counts what needs the coach: "2 options could not be refitted and are marked out of range. 2 options hold a food this client may no longer eat." It goes at the next change or when the page is left.
- A client who already has a draft gets that draft opened, with "This client already has a draft, so it was opened. No new draft was made."
- A client under 16, pregnant or with a medical restriction: the full-page reason note, "Override and start the draft", and "Keep the live plan", which brings the live plan back with focus on More (O834).
- A refused request is said with the page's existing words. When the plan is no longer live, the page reads it again and says that it was changed somewhere else.
- When the draft's daily calories differ from the live plan's: "Live plan, version 3: 2,544 kcal a day" under the number (O831, [drawing](new-draft-calories/prototype.html), option A). A draft made by a check-in keeps its own sentence only (O832).

## 19. Plan v8: snacks (2026-12-29)

Source: [`../../mocks/S06/plan-v8-snacks-new-draft.html`](../../mocks/S06/plan-v8-snacks-new-draft.html), which is `plan-v6.html` with one style block and one script block marked "S8". **State: approved by the owner on 2026-12-29 (O804 to O815), and built on the web.** Review addresses: `#st=r1`, `r2`, `w-a`, `empty`, `line`, `f-a`, `f-a2`, `reason`, `rm`, `rm-busy`, `rm-fail`; `&hold=1` stops the waiting ones. The addresses that end in `-b` are the choices the owner did not pick. The file also draws "Start a new draft"; this section covers snacks and the reason only.

### 19.1 When it is there

"Add a snack" stands 12 px under the meals of a draft with three or four meals; "Remove" stands at the far end of a snack's title line on a draft. A live plan has neither, and nor has a draft whose number of meals is not stored. Both are planner actions: changes that wait are saved first (18.4), and a save that fails stops them. While a save, a check of the plan or a build runs, "Add a snack" and "Remove" are dimmed (O827). While a snack is added or removed, an open option takes no change.

### 19.2 Names (O806, O813)

One snack is "Snack". Of two, the one before lunch is "Morning snack" and the one after it "Afternoon snack". The snack that was there moves to the morning, and the page says so aloud. The versions sheet uses the same names.

### 19.3 Words

| State                                    | Words                                                                                                                                                                                                                                     | Buttons                                              |
| ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| Being made (O812)                        | a card named "Snack" before the last meal: "Building a snack: allowed foods, fitted to about {204} kcal", three bars; the other meals wait at 45%                                                                                         | none                                                 |
| Not added                                | in the same card: "Couldn't add the snack" / "Couldn't reach the server. Nothing was added.", "The client's food rules changed while the plan was being made. Try again." or "Something went wrong. Nothing was added."                   | "Try again"                                          |
| No clear answer (O815)                   | "The snack may not have been added" / "No answer came back. Try again to make sure." or "Something went wrong on the server. Try again to make sure."                                                                                     | "Try again"                                          |
| Nothing fits (O808)                      | "This snack is empty" / "The planner found no foods that fit about {204} kcal. Add them yourself."                                                                                                                                        | "Add a food"                                         |
| Options that could not be resized (O804) | in the head, above the main button: "{3} options could not be refitted. They kept their amounts and are marked out of range."                                                                                                             | none                                                 |
| Remove                                   | "Remove this snack?", "Remove the morning snack?" or "Remove the afternoon snack?" / "Its options go, and the other meals are refitted to cover its calories."                                                                            | "Keep snack", "Remove snack" ("Removing…")           |
| Not removed                              | in the question: "The snack wasn't removed: couldn't reach the server.", "The snack wasn't removed. Try again." or "The snack may not have been removed. Try again to make sure."                                                         | the same two                                         |
| A reason is needed (O810, O825)          | "This client needs your override" / "A snack is not added by itself for a client with a medical restriction. Your reason is kept in the audit log."; for an option "An option is not added…", for one new meal "A new meal is not built…" | "Cancel", "Override and add" or "Override and build" |

The words of the second and third failure of an add, and of the last two of a removal, are not in the file; they follow the first ones. The line in the head stays until the plan changes again or the page is left. The marks on the options come from the plan's own range check, so they stay for as long as they are true.

### 19.4 The reason

It is asked in a sheet (shared 9.6), each time, and never kept for the next action. "Try again" after a failure sends the reason that was just given. For one new meal the option's sheet closes first and comes back after the answer, also after "Cancel".

### 19.5 Focus and motion

- "Add a snack" pressed: focus goes to the card's line. Added: to the new snack's chosen option, or its "Add a food". Not added: to "Try again". "Cancel" in the reason sheet and a removed snack: to "Add a snack", which comes into view when the keyboard was used.
- "Remove" is 28 tall with its 8 px overhang, so 44 to touch.
- The card, the empty snack and the head's line arrive as the page's blocks do (7.1): from opacity 0 and 14 px lower, 440 ms. Reduced motion shows them at once.

### 19.6 Not drawn, and open

- There is no undo after a removal, because the page asks first (O811).
- An empty snack counts as an option out of range, so publishing asks about it.
