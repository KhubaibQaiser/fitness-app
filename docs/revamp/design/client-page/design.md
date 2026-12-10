# Client page (S04, with S05's Journey and History and S06's Plan section): Glass Deck design

**The prototype wins.** [`prototype.html`](prototype.html) in this folder is the approved design, a byte-for-byte copy of v3 (sha256 `70e00f993c0503139ce76f2d28a5090f2416e7f0f7bebe92e15f2a0a8a82d70e`; the same file is [`../../screens/client-page.html`](../../screens/client-page.html)). Where this text and the file disagree, the file wins.
**The proto controls are not the design.** The dashed "proto" pill and its panel (theme, replay the arrival, start on the page, slow motion, reduced motion, long name, reset, the eleven demo clients, loading, error) only exist to judge the prototype. Build none of it. Not the design either: the roster column here is a stand-in for Clients (title, tray and rows only, no search, chips or sort; Clients is [`../clients/design.md`](../clients/design.md)); the stand-in sheet that every flow with its own screen opens ("Stand-in for {name}. This flow is its own screen and gets its own prototype. Nothing is saved.", with Back and Done); the stand-in screens behind the other dock items.

- **State:** approved 2026-12-06 by the owner as the v3 file stands (O206: "Design looks good to me. Push it"). His nine answers to the designer's questions are ruled (O207, section 12); v3 draws them.
- **Built so far (web):** part 1, the frame and Overview with the Clients list beside the page, merged as #410 (`6eff8346`, 2026-12-11; O326 to O330). Journey, Plan and History show the shipped sections inside the pane until the parts left are built (the Journey and Plan sections; History and notes); the light behind the glass, the page's own chart axis, goal line and range, the section change motion, notes and the done moment are not built yet. Values that the build or a later ruling changed say "As built" beside the file's value.
- **Shared parts:** colour (with `veil` and the new `bar`), sky, glass, type, spacing, radii, icons, the segmented control, buttons and press, the dock, the sheet, the empty note, skeletons, the list tray, row and lens, the weigh-in chart (with this page's time axis, goal line, range control and path ahead), the open-client move, the round header button, the pinned bar, the section control inside a pane, the next-steps stack, the menu, the rich text field and note body, the smaller page parts, motion (10.11 for this page), breakpoints and accessibility are in [`../shared/design.md`](../shared/design.md) ("shared" below). This file names them and adds only what is the client page's.
- **How values were found:** read from the file's CSS and JavaScript. "Measured" means read from the file's layout in headless Chromium (Playwright 1.64) at the stated size, after the fonts had loaded (`document.fonts.check('16px Onest')` true), with no safe areas, the page opened on the stated demo client with the proto's "start on the page" (`#c={id}&page=1`). Numbers not marked measured are read from the CSS or script. Anything the file does not give says "not specified in the prototype" and is listed under [Open points](#16-open-points).
- **Superseded:** the look of the S04 spec ([`../../screens/s04-client-hub.md`](../../screens/s04-client-hub.md)) and, for the sections drawn here, of S05 and S06, where they conflict with this file (rulings O182, O184). The specs' routes, owned paths and budgets stay the record. S05's own Progress screen and S06's plan editor and Review & publish are not designed by this file.

## 1. Purpose

The client page answers three questions for the coach, in order and once each: what needs doing for this client, where the client stands against the goal, and what else is known. Everything else is one tap away in Journey, Plan and History, inside the same glass.

The idea, from the designer's notes and kept by the owner: **the card keeps going.** The glass card Clients ends on is the page. Its strip (the state), its name, its one figure, its plot and its well stay, and the page adds three things: a row of four sections, a small stack of next steps where the card had its one sentence, and a pinned bar. A missing goal, plan or signature is a step, not a banner and not a row of "none". A number appears once. Depth is by glass level (wells down, the step plate up), never by more cards. The steps wait behind each other the way Today's stack does, so up to eight possible actions never show as eight buttons.

## 2. The real flow today (code on `main`)

Line references are to `main` at b6d5b22.

### 2.1 The shipped screen

- Routes: web `apps/web/app/(coach)/clients/[clientId]/page.tsx` (Overview), `/journey`, `/meal-plan`, `/history` pages beside it. Tab ids and paths: `packages/app/src/features/client-detail/client-hub-tabs.ts:1-23` (tabs Overview, Journey, "Meal Plan", History; Overview has no segment).
- `ClientDetailScreen` (`packages/app/src/features/client-detail/index.tsx:63-202`) reads `useClientDetail`, `useVitals`, `useClientCheckIns` and `useDownloadCredentialsPdf` (`index.tsx:71-74`). A tab change replaces the route (`index.tsx:75-78`).
- States: a header skeleton and a tab skeleton while the detail is pending (`index.tsx:80-88`); "Could not load this client." with retry on error (`index.tsx:89-95`). History has its own skeleton, "Could not load check-ins." with retry, and "No check-ins logged yet." (`client-hub-history.tsx:18-35`).
- Header (`client-hub-header.tsx:25-116`): avatar, name, phone and email line, a WhatsApp link to `https://wa.me/{digits}` when there is a phone (`:90-98`; digits from `packages/app/src/lib/phone.ts:102`), the more menu, the tabs.
- The current plan is the first NEEDS_REVIEW, else DRAFT, else PUBLISHED plan (`index.tsx:104-107`). A status of attention, on track or new is worked out on the client (`index.tsx:32-48`, `:115-121`); a red flag is a recent check-in whose `engineOutput.type` is `REFER_REVIEW` (`index.tsx:120`).
- Overview (`client-hub-overview.tsx`): three banners (onboarding incomplete, medical note, severe allergies, `:91-113`), four stat pills (current weight, goal progress, BMI, pace, `:118-136`), the weight journey chart and a goal ring with start and target.
- More menu (`client-hub-more-menu.tsx:39-146`): Log check-in, Log vitals, Edit goal, Edit dietary profile, Open plan, Download Client Intake PDF (disabled until signed or while pending), Cancel; a popover on wide screens and a bottom sheet on small ones.
- Notes are not shown anywhere on the shipped page, and the app has no notes hook (`packages/app/src/api/index.ts` lists none).

### 2.2 The APIs the design is built on

- `GET /v1/clients/{clientId}` (`apps/api/src/routes/clients.ts:204-246`; OpenAPI line 2796, typed as an open object): `client`, `goal` (active), `latestWeightKg`, `goalProgressPct`, `dietaryProfile`, `plans` (`id`, `version`, `title`, `status`, `targets`, `publishedAt`), `recentCheckIns` (the last 8, `:225`).
- `GET /v1/clients/{clientId}/vitals` (`apps/api/src/routes/vitals-goals.ts:20-40`, OpenAPI 3390): the history, newest first, each with `recordedOn` and `weightKg`.
- `GET /v1/clients/{clientId}/check-ins` (`apps/api/src/routes/check-ins.ts:85`, OpenAPI 4095): `scheduledFor`, `status` (DUE, COMPLETED, SKIPPED), `adherenceRating`, `engineOutput`, `weightKg` (`packages/contracts/src/types.ts:438-451`).
- `GET /v1/clients/{clientId}/progress` (`apps/api/src/routes/progress.ts:14-36`, OpenAPI 5335): check-ins, vitals and plan publishes on one time axis with the goal (`packages/modules/src/coaching/progress.ts:100-125`).
- Notes: `GET` and `POST /v1/clients/{clientId}/notes` (`clients.ts:305-335`, OpenAPI 3045). `listNotes` returns the newest 100 by `createdAt` (`packages/modules/src/coaching/notes.ts:4-10`); `createNote` stores `body` (`notes.ts:12-24`). The body is 1 to 4000 characters (`apps/api/src/schemas.ts:354`). Table `coach_notes`, `body text NOT NULL` (`packages/db/src/schema/tenancy.ts:179-201`).
- Client fields: `dob`, `phone` (`string | null`), `activityLevel`, `medicalFlags` (`pregnant`, `conditions`, `physicianClearanceRequired`), `intake` (`types.ts:171-188`). `PATCH /v1/clients/{clientId}` (`clients.ts:248-271`) accepts `dob` and `phone` (`schemas.ts:44-45`, `:61-63`). Targets assume age 30 without a date of birth (`DEFAULT_AGE_YEARS`, `packages/modules/src/coaching/goals.ts:16-21`).
- Goal: `preset`, `rate`, `startDate`, `startWeightKg`, `targetWeightKg` (nullable), `expectedWeeklyDeltaKg` (`types.ts:203-209`). The journey rules: milestones at 25, 50 and 75% and ahead / behind at 0.25 kg (`packages/app/src/features/client-journey/client-journey.ts:5`, `:115-125`).
- Dietary profile restrictions by `type`: `ALLERGY_SEVERE`, `ALLERGY_MILD`, `INTOLERANCE`, `DISLIKE`, `RELIGIOUS`, `ETHICAL`, `MEDICAL`, and `PREFERRED`, the one that never excludes (`types.ts:332-351`).
- Activity words: `ACTIVITY_LABEL` (`client-hub-plan.tsx:41-47`): 1.2 Sedentary, 1.375 Light, 1.55 Moderate, 1.725 "Very", 1.9 Athlete.

## 3. Layout

### 3.1 Phone, designed at 390x844

One pane of mid glass (`g2`, shared 4) over the screen: the Clients card's own geometry, `inset: safe-t + 8px, 16px, safe-b + 92px`, radius 28, clipping, a flex column. Inside it one scroller (`overflow: hidden auto`, no scroll bar, `overscroll-behavior: contain`) with padding `0 12px 12px`. Wells and the step plate sit on that 12; text sits 12 further in (`--in: 12px`), so 24 from the pane's edge, as Today's card back does. The dock stays.

```
.card2   position:absolute; inset: (safe-t + 8px) 16px (safe-b + 92px); radius 28; g2
.c-in    the scroller; padding 0 12px 12px
  strip (sticky, 9.22) → name → safety line (if any) → sections row (sticky) → page:
    r-step (Overview only) → r-fig (Overview, and Journey with a goal) → r-main → r-side
```

Measured at 390x844, Demo client 4 (overdue, two steps):

| Part                   | x    | y   | Width | Height | Notes                                                                    |
| ---------------------- | ---- | --- | ----- | ------ | ------------------------------------------------------------------------ |
| Pane                   | 16   | 8   | 358   | 744    | content 922 tall, so it scrolls                                          |
| Strip                  | 16   | 8   | 358   | 44     | shared 9.22                                                              |
| Back button (its seat) | 24   | 8   | 44    | 44     | seat 32, 16, 28 × 28                                                     |
| State slot             | 72   | 8   | 250   | 44     |                                                                          |
| More button            | 322  | 8   | 44    | 44     |                                                                          |
| Name                   | 40   | 56  | 310   | 36     | 4 below the strip; two lines (72) for a long name                        |
| Sections row           | 16   | 100 | 358   | 52     | track 28, 104, 334 × 40; buttons 82 × 34 at x 31, 113, 195, 277          |
| Next steps region      | 28   | 152 | 334   | 168    | padding-top 8; stack 28, 160, 334 × 160                                  |
| Front plate            | 28   | 170 | 334   | 138    | sentence 44, 186, 302 × 48; action 44, 246, 302 × 46                     |
| Plate behind           | 37.2 | 160 | 315.6 | 141.8  | 10 up, 5.5% smaller                                                      |
| Figure: metric         | 40   | 328 | 310   | 68     | 8 below the steps; "83.1" 95.7 × 48; the caption wrapped to its own line |
| Chart caption row      | 40   | 412 | 310   | 20     | 16 below; range control 206.6, 408, 143.4 × 28                           |
| Plot                   | 40   | 440 | 306   | 132    | 4 kept on the right; goal label 40, 422                                  |
| Time labels            | 40   | 578 | 306   | 16     | 6 below the plot                                                         |
| Pace sentence          | 40   | 606 | 310   | 48     | 12 below; two lines                                                      |
| Side: details well     | 28   | 670 | 334   | 152    | 16 below the figure; four rows 302 × 36 from x 44                        |
| Side: last note well   | 28   | 830 | 334   | 88     | 8 below; heading 44, 842; note 44, 866, 302 × 40                         |
| Dock                   | 16   | 768 | 358   | 64     | shared 9.3                                                               |

Demo client 8 (nothing waiting), measured: the calm line 28, 160, 334 × 56, its disc 40, 164; the figure from y 224; the details well from y 542; content 794 tall. Demo client 11 (safety line, two lines): the line 40, 100, 310 × 40, the sections row from y 148, the metric 48 tall (its caption on the figure's line at x 162.5).

### 3.2 Desktop, designed at 1440x1000

**To be re-laid for the sidebar shell (O281).** The client page's desktop layout (3.2 and 3.3) is to be re-laid for the desktop sidebar shell (shared 9.33) under ruling O281, in a later pass; until then the measurements below describe the icon-rail layout.

**As built (pull request 410, merged as `6eff8346`; O326, O327, O329, O330).** The list and the page are re-laid for the sidebar shell, the doc's gaps kept (the pull request's choice 1, approved with it): the Clients column at 248, 356 wide; the doc's 32 gap; the pane at 636, 100, 772 wide at 1440x1000, at most 900 wide (O329, "Keep the 900 px cap"). The pane's top is 100, level with the Clients plate under the shell's 76 px page header, not 88. **The pane fills its area whatever its content** (O329): from beside the list to the right margin (at most 900) and from 100 to 24 above the bottom, 636, 100, 772 × 876 at 1440x1000, for a rich client, a new client, the loading state and the error state alike; long content scrolls inside it. It no longer hugs its content: the `bottom: max(24px, 100% - top - ph)` rule, `ph` and the "hugs its content" row below are the file's, not built. **The stage holds the page or the "No client selected" note** (O327; Clients 5.5), not the Clients card: with no page open the shared empty note (shared 9.7, the people icon, no button) says "No client selected" and "Pick a client from the list to see their details.", centred in the pane's box. One Clients roster stays mounted beside the page (the Clients route and the client page routes share a layout), so its search, chip, order and scroll survive opening a client. The page's own sky is hidden while the roster is mounted. The light behind the glass (3.6) is not built yet.

Three parts, as Clients: the dock on the left edge, the roster column, the stage. **The roster stays visible and usable while a page is open** (owner, O207 item 8): a click on another row changes the client in place (7.4). The pane takes the stage from its left edge: `top: 88px` (`--top`), `left: 0`, `right: max(0px, 100% - 900px)`, and its bottom hugs its content, `bottom: max(24px, 100% - top - ph)`, where `ph` is the content's height plus 12, measured by script (`fit()`) after each change; the bottom moves on the layout spring (`t-lay`, 492 ms). Inside, the text inset is 20 (`--in: 20px`), so text sits 32 from the pane's edge, wells and plates 12.

From 1280 the page is a grid inside the pane: a main column `minmax(0, 1fr)` and a side column of wells 336 wide, gap 24, aligned to the start. The steps, the figure and the main region are in the main column; the side region spans rows 1 to 3 of the side column with an 8 px top margin (so it lines up with the stack's top); on Plan and History the main region also takes an 8 px top margin.

| Section  | Main column                                 | Side column                     |
| -------- | ------------------------------------------- | ------------------------------- |
| Overview | next steps, figure                          | details well, last note well    |
| Journey  | the figure, its plot running on to the goal | "The path" well                 |
| Plan     | the plan                                    | goal well, dietary profile well |
| History  | the check-ins well                          | the notes well                  |

Measured at 1440x1000, Demo client 4:

| Part                 | x    | y   | Width | Height | Notes                                                           |
| -------------------- | ---- | --- | ----- | ------ | --------------------------------------------------------------- |
| Roster column        | 144  | 24  | 356   | 976    | rows 152, 96, 340 × 56 (stand-in: no plate, no sort line)       |
| Pane                 | 532  | 88  | 876   | 700    | hugs its content                                                |
| Strip                | 532  | 88  | 876   | 44     | padding `0 24px`; back 548; state slot 596, 752 wide; More 1348 |
| Name                 | 564  | 136 | 812   | 44     | 40/44                                                           |
| Sections row         | 532  | 192 | 876   | 64     | track 564, 196, 346.6 × 48; buttons 99.4, 90.5, 64.3, 84.4 × 40 |
| Next steps           | 544  | 256 | 492   | 154    | front plate 544, 274, 492 × 124; action 560, 326, 460 × 56      |
| Figure: metric       | 564  | 418 | 452   | 56     | figure 56/56; caption on its line at x 715                      |
| Caption row / range  | 564  | 490 | 452   | 20     | range 872.6, 486, 143.4 × 28                                    |
| Plot                 | 564  | 518 | 448   | 200    | time labels 564, 724                                            |
| Pace sentence        | 564  | 752 | 452   | 24     |                                                                 |
| Side: details well   | 1060 | 264 | 336   | 152    | rows 304 wide from x 1076                                       |
| Side: last note well | 1060 | 424 | 336   | 96     | padding 16                                                      |
| Dock                 | 28   | 352 | 84    | 296    | five items (O261): 28, 316, 84 × 368 (shared 9.3)               |

Pane heights measured by client (1440x1000, Overview): 1 (red flag, two steps) 724; 4 (overdue, two steps) 700; 11 (safety line, nothing waiting) 638; 8 (nothing waiting) 610; 9 (no goal) 654; 5 (one weigh-in) 540; 7 (brand-new) 540; 6 (no weigh-ins) 506. Journey 572 to 586; Plan 616; History is capped at 888 (`bottom: 24px`) and scrolls inside.

### 3.3 Compact desktop, 1024 to 1279 (measured at 1100x760)

`--cw: 400px` (the closed card); roster column `left: 128px; width: 304px`; stage `inset: 0 24px 0 456px`; veil to 460 px, transparent at 700 px; dock 16 from the left; sheet 300 wide; name 32/36 and figure 48/48. **One column inside the pane:** the side wells sit below the main ones (`r-side` margin-top 16). The pane is `100% - 88 - 24` = 648 tall at most and its content scrolls. **As built (pull request 410):** the column at 248, 304 wide, a 24 gap, the pane at 576, 100, 500 × 636 at 1100x760, filling its area as 3.2 says.

| Part          | x   | y   | Width | Height | Notes                                             |
| ------------- | --- | --- | ----- | ------ | ------------------------------------------------- |
| Roster column | 128 | 24  | 304   | 736    | rows 136, 96, 288 × 56                            |
| Pane          | 456 | 88  | 620   | 648    | client 4's content 936 tall, scrolls              |
| Name          | 488 | 136 | 556   | 36     |                                                   |
| Sections row  | 456 | 184 | 620   | 64     | track 488, 188, 346.6 × 48                        |
| Front plate   | 468 | 266 | 596   | 124    | action 484, 318, 564 × 56                         |
| Plot          | 488 | 502 | 552   | 200    |                                                   |
| Details well  | 468 | 776 | 596   | 152    | below the figure                                  |
| Dock          | 16  | 232 | 84    | 296    | five items (O261): 16, 196, 84 × 368 (shared 9.3) |

### 3.4 768 to 1023

The phone layout, centred at 520 wide (shared 11). Not designed separately; not checked. **As built (pull request 410, its choice 6, approved with it):** the phone box, 16 from each side, not a 520 centred column, so the open move hands over with no jump; not checked in that band.

### 3.5 Under 360 px

The section buttons drop to 12 px and padding `0 3px` (shared 9.23): measured 69.5 × 34 each at 340 wide. Nothing else changes. Not checked at 320.

### 3.6 The sky, the veil and the light behind the glass

The shared sky with Clients' veil (Clients doc 3.6). The light behind the glass (`.need`): one radial pool per family, `radial-gradient(closest-side, pcm, transparent)`, the open client's family at `need-a` (the clear family at `need-a × .7`), the others at 0; a change of family crossfades over 500 ms `linear`. Family per state: red flag → flag light; overdue and "plan needs review" → overdue light; due, not signed, no goal, no plan, draft, date of birth → draft light; on track → clear light.

- Phone: the pools are `inset: -14% -34% -24%` of the stage, round; the light shows only while the page is open (opacity 1 over 240 ms).
- Desktop: the pools are `inset: 10% 0 -10%`; the light box is `top + ch` tall while the card rests (Clients doc 5.9) and grows to the stage's full height when the page opens (height on the layout spring).

### 3.7 z-order

Back to front: sky (0); the app (1), inside it the roster column; the stage (8: the light at −1 inside it, the pane, "Open client"); inside the pane's scroller the next-steps region is its own stacking context, under the sections row (5) and the strip (6); a plate that flies to the strip after it is done is raised to 30 inside its region and still passes under the strip; the dock (20); the scrim (50); the sheet and the menu (51). The full-pane error note sits in the pane from 44 px down (`#note`, under the strip).

## 4. Scrolling and pinning

- The strip and the sections row are sticky inside the pane's scroller (shared 9.22). The name scrolls beneath them.
- The bar pins when `scrollTop > name bottom - 48` (computed 36 at 390x844 and 1100x760 with a one-line name, 44 at 1440x1000). Then: the `bar` fill and the mid blur, the sections row's shadow, and the strip shows the name and the short state in place of the state (shared 9.22). Measured pinned at 390x844: strip 16, 8, 358 × 44; sections row 16, 52, 358 × 52; the peek's name 72, 20, 103.4 × 20 and short state 183.4, 20.
- Changing section while scrolled past the name sets `scrollTop` back to `name bottom - 44`, so the bar stays pinned and the new section starts right under it.
- Opening a client or another client starts at the top. On the phone the content clears the dock because the pane ends `safe-b + 92px` up.

## 5. Parts

### 5.1 The strip

The pinned bar's strip (shared 9.22) with the round back button (`left` chevron, named "Back to clients", `aria-keyshortcuts="Escape"`, `title="Escape"`) and the More button (`dots`, "More actions", `aria-haspopup="menu"`, `aria-expanded`). The state slot says the client's state once: the icon and words of the first step (5.4), or `check` "On track" when nothing waits. Pinned, it shows the name and the short state (5.4 table).

### 5.2 The name and the safety line

- **Name**: 4 below the strip, 32/36 display 650 `−.025em` (40/44 at 1280 and up; 32/36 from 1024 to 1279), at most two lines then an ellipsis (`-webkit-line-clamp: 2`, `overflow-wrap: anywhere`), the full name in `title`. The pane is named by the client's name.
- **Safety line** (`.care`), only with a severe allergy or a medical flag: 8 below the name, flex, items at the start, gap 6, 14/20 weight 500 `flag`, a 16 px `alert` icon (stroke 2.2) 2 px down. Words: "Severe allergy: {A}, {B}" then each medical flag, joined by ". " and ended with "." (demo: "Severe allergy: Peanuts, Shellfish. Physician clearance required. Asthma."). It replaces the shipped page's medical and allergy banners.

### 5.3 The sections

The section control inside a pane (shared 9.23) in the pinned sections row: **Overview**, **Journey**, **Plan**, **History** (the shipped "Meal Plan" tab is "Plan" here). Named "Sections of this client"; each `aria-pressed`, with `aria-keyshortcuts` 1 to 4. A change announces "{Section}." and moves as 7.5. What each holds is the table in 3.2; on the phone the side region follows the main one.

### 5.4 The next steps (Overview only)

The next-steps stack (shared 9.24). The steps are derived from what is true of the client, in this fixed order (owner: no Skip, O207 item 6); a step that is done drops out and the next steps forward. At most four plates exist; the first is the strip's state.

| #   | When                                          | Family  | Icon     | Strip words             | Short state     | Sentence                                                                                        | Action                |
| --- | --------------------------------------------- | ------- | -------- | ----------------------- | --------------- | ----------------------------------------------------------------------------------------------- | --------------------- |
| 1   | A recent check-in's verdict is `REFER_REVIEW` | flag    | `flag`   | "Red flag"              | "Red flag"      | "Rapid weight loss at the {date} check-in: **{X.X} kg in 7 days**. Nobody has reviewed it yet." | "Review check-in"     |
| 2   | The earliest due check-in is past             | overdue | `clock`  | "Check-in overdue"      | "Overdue {N} d" | "The check-in was due {date}. That is **{N} day(s)** ago."                                      | "Start check-in"      |
| 2   | … or is today                                 | draft   | `clock`  | "Check-in due"          | "Due today"     | "A check-in is due today."                                                                      | "Start check-in"      |
| 3   | The current plan is NEEDS_REVIEW              | overdue | `alert`  | "Plan needs review"     | "Plan blocked"  | "The dietary profile changed, so plan version {n} is blocked until you review it."              | "Review plan"         |
| 4   | The intake is not signed                      | draft   | `edit`   | "Intake not signed"     | "Not signed"    | "The intake is not signed. Plans, check-ins and the intake PDF wait on it."                     | "Collect signature"   |
| 5   | No active goal                                | draft   | `target` | "No goal"               | "No goal"       | "No goal yet. Targets and plans are worked out from it."                                        | "Set goal"            |
| 6   | A goal and no plan                            | draft   | `doc`    | "No plan"               | "No plan"       | "No meal plan yet. A 7-day draft is built from the goal and the dietary profile."               | "Generate draft plan" |
| 7   | The current plan is DRAFT                     | draft   | `doc`    | "Draft plan"            | "Draft v{n}"    | "Plan version {n} is ready. The client cannot see it until you publish."                        | "Review draft"        |
| 8   | A goal and no date of birth                   | draft   | `user`   | "Date of birth missing" | "No birth date" | "Targets assume age 30 until a date of birth is added."                                         | "Add date of birth"   |
| -   | Nothing above                                 | clear   | `check`  | "On track"              | "On track"      | no plate: the calm line, "Nothing is waiting" and "Next check-in {date}"                        | none                  |

Dates in a sentence read "today", "yesterday", "tomorrow" or "Sat 21 Nov" (with the year when not this year). Each action opens the flow that is its own screen (check-in review, check-in form, plan editor, signature, goal form, client details; as built, pull request 410's choice 4: "Collect signature" and "Add date of birth" have no screen yet, so their plates show with the action disabled); in the file they open the stand-in sheet, whose Done completes the step (7.7). A setup-only client's state reads the setup step ("Date of birth missing", "No plan"), as drawn (O207 item 7). The red flag step does not clear by any interim rule (O207 item 4, 10.2). On a calm client the details well drops its "Next check-in" row because the calm line says it (the owner's edit on v1).

Red flags that are not about weight take Today's words and figures for them (Today doc 12.2, O200); this file draws only the weight loss.

### 5.5 The figure (Overview; Journey with a goal)

Where the client stands. The metric, then the shared weigh-in chart with this page's time axis, goal line, range control, time labels and pace sentence (shared 9.18, "On the client page"). Region `.r-fig`, 8 below the steps (on Journey, 8 below the sections row), text-inset.

- **Metric** (Clients doc 5.5's figure row): the latest weight to one decimal (48/48, 56/56 at 1280 and up), "kg", and the caption: "first weigh-in, {date}" with one weigh-in; with a goal "{−/+}{X.X} kg since the goal began" or "no change since the goal began"; without a goal "latest weigh-in, {date}". The figure rolls downward when it changes (shared 10.4). No weigh-in: no metric.
- **As built (pull request 410, its choice 3):** the shared chart with its axes (O313) at the page's heights, its caption the shared 12/16; the page's own time axis, goal line, range control and time labels are a later pull request.
- **Chart**: Overview plot 132 (200 at 1024 and up), Journey 176 (264). Caption "Last N weigh-ins" / "Since the goal began" / "All weigh-ins" / Journey "The path to the goal". Range Recent, Goal, All (Goal only with a goal; hidden under 3 weigh-ins and on Journey). The goal line on Overview only when the target is near the data (O207 item 9: kept as drawn); always on Journey. Journey adds the planned path, the path from here, the quarter marks, the goal dot and the legend.
- **Few weigh-ins**: one weigh-in or none on Overview, and none on Journey, draw the shared no-data plot (72 tall, caption "Weigh-ins", "One weigh-in so far" with its dot, or "No weigh-ins yet"). Journey with one weigh-in draws the chart with the planned path only. With none, a quiet button "Log weigh-in" (`scale` icon, 46 tall, shared 9.27) 12 below the plot opens the weigh-in flow; measured 40, 438, 161.3 × 46 (390x844).
- **Pace sentence**, only with a goal and a weigh-in: weekly pace 0: "Right on the **{X} kg** goal." or "Holding **{a} kg** over|under the {X} kg goal."; target reached: "The **{X} kg** goal is reached."; one weigh-in: "**{a} kg** to the goal of {X} kg."; otherwise "**{a} kg** to go. " then "On pace for **{date}**." (within 0.25 kg of the planned weight) or "**{d} kg** ahead of the planned pace." or "**{d} kg** behind the planned pace." (O328, "'ahead of' / 'behind'"; the file had "ahead" with no "of"). The projected date is today plus `|remaining / weekly|` weeks; the planned weight is `start + weekly × weeks since start`, held at the target.

### 5.6 The details well (Overview side)

Clients doc 5.7's well (`flat`, padding `4px 16px`, rows 36, 14/20, 1 px `rule` between), named "Details", with only what is known: a missing goal or plan is already a step, so it is not said again as "none".

| Row           | When                                     | Value                                                                                                             |
| ------------- | ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Goal          | a goal                                   | "Lose weight", "Gain weight", "Maintain" or "Recomposition", then ", {X} kg a week" when the weekly pace is not 0 |
| Last check-in | a completed check-in                     | its date                                                                                                          |
| Adherence     | it has a rating                          | the rating in words (Clients doc 5.7)                                                                             |
| Next check-in | a date, and at least one step is waiting | its date                                                                                                          |
| Plan          | a plan                                   | "Version {n}" and the raised chip: "Published" (filled dot), "Draft" or "Needs review" (hollow dot)               |

No row at all: no well.

**As built (O330, pull request 410): more at a glance.** The owner asked for "the starting date, starting weight and measurements, adherence rating (accumulative overall) and any other info that you believe should be there to see at a glance"; his picks: all four groups, and the adherence average over the current goal only. The well above (the file's five rows) is replaced by these rows, in order, each only when its data exists:

| Run          | Row             | When                                                                   | Value                                                                                                                                                                                                                                                                                   |
| ------------ | --------------- | ---------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Goal         | Goal            | a goal                                                                 | as the table above                                                                                                                                                                                                                                                                      |
| Goal         | Started on      | a goal                                                                 | the goal's start date                                                                                                                                                                                                                                                                   |
| Goal         | Starting weight | a goal                                                                 | the goal's start weight, in the coach's unit                                                                                                                                                                                                                                            |
| Goal         | Current weight  | a latest weight                                                        | in the coach's unit                                                                                                                                                                                                                                                                     |
| Goal         | Target          | a goal with a target weight                                            | "80 kg", or "80 kg by Mon 1 Mar 2027" with a target date                                                                                                                                                                                                                                |
| Measurements | (label row)     | any measurement                                                        | "Measurements" with "Start → latest" at its right, 12/16 `ink-2`                                                                                                                                                                                                                        |
| Measurements | one per field   | recorded at least once since the goal's start (every reading, no goal) | waist, hip, chest, arm, left and right arm, thigh, left and right thigh, body fat, muscle mass: the first such reading against the latest, "38.6 → 37.5 in −1.1", in the coach's units, the change worked out on the shown one-decimal values; one reading is shown once with no change |
| Check-ins    | Adherence       | a goal                                                                 | the mean of the 1 to 5 ratings over the current goal's completed check-ins, in the Clients words for the rounded mean and one decimal: "Mostly on plan, 4.1 of 5"; "No check-ins yet" with none                                                                                         |
| Check-ins    | Check-ins       | a goal with at least one check-in due so far                           | "7 of 8 done": completed of the goal's check-ins dated today or earlier, or completed                                                                                                                                                                                                   |
| Check-ins    | Last check-in   | a completed check-in                                                   | its date                                                                                                                                                                                                                                                                                |
| Check-ins    | Next check-in   | a date, and at least one step is waiting                               | its date                                                                                                                                                                                                                                                                                |
| Profile      | Age             | a date of birth that is a real calendar date, on or before today       | full years on the outlet's day; a malformed or future date has no row (no invented age)                                                                                                                                                                                                 |
| Profile      | Height          | a height                                                               | in the coach's unit                                                                                                                                                                                                                                                                     |
| Profile      | Sex             | always                                                                 | the client's sex                                                                                                                                                                                                                                                                        |
| Profile      | Activity        | an activity level                                                      | the Tools words: Sedentary, Light, Moderate, Very, Athlete                                                                                                                                                                                                                              |
| Profile      | Client since    | always                                                                 | month and year of the client's creation, "Dec 2026"                                                                                                                                                                                                                                     |
| Profile      | Plan            | a plan                                                                 | as the table above                                                                                                                                                                                                                                                                      |

The well is the same well (label left, value right, rows 36, 14/20, one `rule` between rows). The rows come in three runs (the goal and weights; the measurements; then check-ins, profile and plan); a run after the first starts with a rule. Each run is a `dl` of `dt` and `dd` pairs; the measurements run is labelled by its label row, and a change is read as "38.6 to 37.5 in, down 1.1". The latest-rating "Adherence" row is gone (the mean replaces it). Measurements come from the client's vitals list (`GET /v1/clients/{clientId}/vitals`), which the page already fetches; the page waits for it before it leaves the skeleton, and a failed vitals request shows the page's error state (6, state 2). Measured at 1440x1000, the seed client: well 1060, 304, 336 × 654, 17 rows; a new client: two rows (Sex, Client since), 80 tall.

### 5.7 The last note (Overview side)

A well (padding `12px 16px`, 16 at 1024 and up) headed with the `note` icon and "Last note, {date in a sentence}", then the newest note's body (shared 9.26, the note body, margin-top 0). No notes: no well. Measured 334 × 88 for a two-line note (390x844).

### 5.8 Journey

- **With a goal:** the figure (5.5) in its Journey form, then the side well "The path" (`path` icon), a dated rail (shared 9.27) of, in order: "{date}" **Goal began** at {start}, then "{N} check-in(s) since" with ", {M} skipped" when any; **Today** "**{weight}**" then "On|Ahead of|Behind the planned {X} kg path", or "The first weigh-in. The path ahead is the plan" with one weigh-in, or "Right on|Holding near the {X} kg goal" with a weekly pace of 0 (the today point is the lens dot); then, hollow: the due or overdue check-in ("**Check-in due|overdue**") or the next one ("**Next check-in**"); each quarter not yet reached, "About {date}" **A quarter of the way** / **Halfway** / **Three quarters** at {weight}; and "About {date}" **Goal** at {target} with "Estimated. Progress can move this." (the quarters and the goal only with a weekly pace and the goal not reached). Journey does not list every check-in (O207 item 3: History does).
- **Without a goal:** the in-flow empty note (shared 9.27): `path` disc, "The journey starts with a goal", "Set a target weight and a pace to see the path ahead.", `btn2` "Set goal" (opens the goal flow as a step). Measured 28, 168, 334 × 272 (390x844).

### 5.9 Plan

**Main, with a plan** (all text-inset):

1. Head (`.pl-h`): flex, items centred, gap 8, `min-height: 24px`: "Version {n}" (20/24 display 650 `−.015em`), the raised chip (as 5.6), and "since {date in a sentence}" at the right (caption 14/20 `ink-2`) when published.
2. The kcal as the metric: "{2,100}" (thousands with a comma), "kcal", "a day"; 16 below.
3. The macro bar (shared 9.27), 16 below: protein, carbohydrate, fat by energy (4, 4 and 9 kcal per gram) at 85, 45 and 20%; named "Share of the day's energy: protein {p} percent, carbohydrate {c} percent, fat {f} percent".
4. Its key, 10 below: "**{p} g** protein", "**{c} g** carbs", "**{f} g** fat", "**{fi} g** fibre" (fibre without a swatch).
5. A line when not published, 16 below, at most 44 characters wide, 16/24 `ink-2`: draft "The client cannot see this version until you publish." plus " Version {n} stays live until then." when a published version exists; needs review, in `over` weight 500 with a 16 px `alert` (stroke 2.2, 4 down), gap 8: "The dietary profile changed. The plan is blocked until you review it."
6. One action, 16 below, flex: published, a quiet button "Open plan" with the `right` arrow; draft, the primary "Review draft"; needs review, the primary "Review plan" (both complete their step through the flow). 46 tall, radius 14, 15 px on the phone, full width; 56, 16, 16 px and at most 280 wide at 1024 and up.

Measured (390x844, client 8): head 40, 168, 310 × 24; macro bar 40, 288, 310 × 8; key 40, 314, two lines; action 40, 382, 310 × 46.

**Main, without a plan:** the in-flow empty note: with a goal, `doc` disc, "No meal plan yet", "A 7-day draft is built from the goal and the dietary profile.", `btn2` "Generate draft plan"; without a goal, `target` disc, "A plan starts with a goal", "Targets and plans are worked out from it.", `btn2` "Set goal".

**Side:** the **Goal** well (with a goal; `target` icon; action "Edit" opens the goal flow): rows Objective (the preset in words), Pace ("{Conservative|Standard|Aggressive}", then ", {X} kg a week" when not 0), Start ("{X.X} kg, {21 Sep}"), Target ("{X.X} kg"), Activity (the activity level in words). The **Dietary profile** well (`food` icon; action "Edit", or "Add" when empty): "No restrictions recorded." when empty; else groups in order, each a label and its chips (shared 9.27): the severe allergy group in `flag` with "Severe allergy, kept out of every plan"; "Restrictions"; "Prefers".

### 5.10 History

- **Main: the check-ins well** (`flat`, named "Check-ins"): a history row per check-in (shared 9.27), newest first, with the owed one first when there is one. Line one: the date and the weight ("83.1 kg", or nothing). Line two: "Overdue by {N} day(s)" or "Due today" (`over`, `clock`), "Skipped", or the verdict in words (HOLD "On track", INSUFFICIENT_DATA "Need more data", ADHERENCE_FOCUS "Adherence focus", PLATEAU_PROTOCOL "Plateau", ADJUST_TARGETS "Targets adjusted", REFER_REVIEW "Needs review" in `flag` with `flag`), then ", {adherence in lower case}" when rated. An owed row opens the check-in form; any other its detail. No check-ins: the in-flow empty note, `clock` disc, "No check-ins yet", and "The first is due {date}." or "The first one starts the record." (with a goal) or "Check-ins begin once a goal is set.", no button.
- **Side: the notes well** (`note` icon, "Notes"): a dated rail of every note, newest first, each the date and the note body (shared 9.26); or "No notes yet."; then the full-width quiet button **"Add note"** (shared 9.27: 44 tall, radius 14, 15 px, a 16 px `plus`, margin `8px 0 4px`), which opens the Add note sheet (5.12) (owner, O207 item 2). Measured (390x844, client 3, no notes): well 28, 768, 334 × 136; "No notes yet." 44, 804, 302 × 32; "Add note" 44, 844, 302 × 44.

### 5.11 The menu

The menu (shared 9.25) from the More button. Rows, in order, each with its icon:

| Row                                                                                                             | Icon     | Opens                                    |
| --------------------------------------------------------------------------------------------------------------- | -------- | ---------------------------------------- |
| Log check-in                                                                                                    | `check`  | the check-in form                        |
| Log weigh-in and vitals                                                                                         | `scale`  | the weigh-in and vitals form             |
| Edit goal (or "Set goal" without a goal)                                                                        | `target` | the goal form                            |
| Edit dietary profile                                                                                            | `food`   | the dietary profile                      |
| Open plan                                                                                                       | `doc`    | the plan editor                          |
| **Add note** (new, O207 item 2)                                                                                 | `note`   | the Add note sheet (5.12)                |
| **Open WhatsApp**, small line "Opens outside GymOS" (new, O207 item 1); only when the client has a phone number | `phone`  | `https://wa.me/{digits}` outside the app |
| Download intake PDF; without a signed intake it cannot run, small line "Ready once the intake is signed"        | `dl`     | the PDF download                         |

Eight rows with a phone, seven without (Demo client 6). **As built (pull request 410, its choice 5):** the "Add note" row waits for the notes pull request, so seven rows with a phone and six without; while the PDF prepares its row says "Preparing Client Intake PDF…", and a PDF that fails says "Couldn't prepare the PDF. Try again." in the page's live region. The shipped menu's Cancel row is not drawn (Escape, the scrim and the phone sheet close it). Measured: phone menu 8, 436, 374 × 400 (eight rows of 358 × 48 from y 444); seven rows 8, 484, 374 × 352; desktop 1104, 134, 280 × 372 (rows 264 × 44, the WhatsApp row 48 with its small line), its right edge 8 in from the More button's right edge, 2 under it.

### 5.12 The Add note sheet

The shared sheet (shared 9.6) as a real form (owner, O207 item 2; the rich text field per O206):

- Title "Add note"; hint "For {name}. It is saved with today's date."
- One required field: the rich text field (shared 9.26) labelled "Note" with the red asterisk.
- Buttons "Cancel" (quiet) and "Save note" (primary).
- Focus goes into the text area 60 ms after opening; the live region says "Add note."
- Empty save: the error edge, "Write the note before saving." under the box (`role="alert"`), focus back in the area; typing clears it.
- Save: the sheet closes, the note is first in the list dated "Today" (History's notes well and Overview's last note well), the live region says "Note saved." Focus returns to what opened the sheet (the "Add note" button, or the More button for the menu row).

Measured at 390x844: sheet 8, 432, 374 × 404; title 32, 456, 326 × 28; hint 32, 488, 20; label 32, 528; box 32, 550, 326 × 160; error line 32, 716; buttons 32, 756, 159 × 56 and 199, 756. With a long note the area stops at 240 and the sheet grows to 8, 304, 374 × 532. At 1440x1000: sheet 1044, 24, 372 × 952; box 1076, 170, 308 × 160; buttons at y 888, 150 wide. At 1100x760: sheet 776, 24, 300 × 712; buttons 114 wide.

### 5.13 The dock

The shared dock (shared 9.3), Clients selected.

### 5.14 Desktop: the card at rest

**As built (O327, pull request 410): not built.** Before a page opens on desktop the stage holds "No client selected" (3.2); there is no card and no "Open client". The file: before a page opens on desktop, the stage holds the Clients card (Clients doc 5.5 to 5.9) with "Open client" under it; the card's sentence is the first step's sentence (plain, no bold) or "Nothing is waiting.", and its well is 5.6's. This is where the page begins: on open the same glass grows into the page (7.2).

## 6. States

The file's proto panel lists thirteen (eleven demo clients, loading, error). Its script draws twenty-one more. All thirty-four:

| #   | State                             | What shows                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| --- | --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Loading                           | The strip with only the back button (live) at the left; the page's own blocks breathing (shared 9.8), on the page's grid: name 52% × 36; sections 40 tall, radius 17; step 120, radius 20; figure 44% × 44, then 150, then 70% × 16; side 156, radius 16. Measured on the phone: 40, 56, 161.2 × 36; 32, 108, 326 × 40; 28, 164, 334 × 120; 40, 296, 136.4 × 44; 40, 360, 310 × 150; 40, 526, 217 × 16; 28, 558, 334 × 156. No light behind the glass. The file's load lasts 700 ms. No spinner. As built (O330): the page also waits for the vitals list; the side block keeps its 156 height, so the loaded details well is taller than it |
| 2   | Error                             | The strip with the back button; the empty note over the rest of the pane (from 44 down): `alert` disc, "Can't load this client", "Check your connection, then try again.", `btn2` "Try again" (back to loading). Measured title 93, 377, 204 × 28 (390x844)                                                                                                                                                                                                                                                                                                                                                                                  |
| 3   | Rich client, nothing waiting (8)  | The calm line, the trend with the goal line, "1.9 kg to go. On pace for {date}.", the details well, the last note                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| 4   | Overdue check-in (4)              | Two steps (check-in, then the draft plan); state "Check-in overdue", amber light                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| 5   | Red flag (1)                      | The flag step; a date-of-birth step behind; red light                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| 6   | One weigh-in, big numbers (5)     | Due today; 162.4 kg; the few plot with its dot; "64.4 kg to the goal of 98.0 kg."; no details "Last check-in"                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| 7   | No weigh-ins (6)                  | Step "Set goal"; no metric; "No weigh-ins yet" and "Log weigh-in"; no well; no phone, so no WhatsApp row                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| 8   | No goal, small numbers (9)        | 41.5 kg; trend without a goal line; no pace sentence; the range without Goal; Journey and Plan show their empty notes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| 9   | No plan (10)                      | Step "Generate draft plan"; Plan's empty note                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| 10  | Draft plan waiting (2)            | Step "Review draft"; Plan's draft line                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| 11  | Plan needs review (3)             | A maintain goal: goal line, "Holding 0.3 kg over the 70.0 kg goal.", no projection; the safety line for a severe allergy; Plan's warning                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| 12  | Brand-new, nothing yet (7)        | Steps "Collect signature" then "Set goal"; the PDF row cannot run, with its reason                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| 13  | Severe allergy, medical note (11) | The safety line (two lines on the phone); the dietary well leads with the severe group                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| 14  | Long name                         | Two lines then an ellipsis in the head (72 tall on the phone, 88 at 1440); one line with an ellipsis in the pinned bar and the roster                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| 15  | Bar pinned                        | 4 and shared 9.22                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| 16  | Journey with a goal               | 5.8                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| 17  | Journey without a goal            | 5.8's empty note                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| 18  | Plan with a plan                  | 5.9: published, draft or needs review                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| 19  | Plan without a plan               | 5.9's two empty notes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| 20  | History with check-ins            | 5.10, with an owed row first, flagged and skipped rows                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| 21  | History without check-ins         | 5.10's empty note                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| 22  | No notes                          | "No notes yet." and "Add note"; no last note well on Overview                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| 23  | Menu open                         | 5.11 (eight rows, seven without a phone; the PDF row disabled without a signature)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| 24  | Add note                          | 5.12                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| 25  | Add note, empty save              | 5.12's error                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| 26  | Note saved                        | First in the list, "Today"; "Note saved."                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| 27  | A flow's stand-in                 | The sheet with the flow's title, Back and (for a step) Done. Not the design (header)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| 28  | A step done                       | 7.7                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| 29  | The last step done                | The calm line rises in                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| 30  | Range Goal or All                 | The chart tweens; the caption rolls                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| 31  | Desktop: card at rest             | 5.14                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| 32  | Desktop: another client in place  | 7.4                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| 33  | Reduced motion                    | 7.9                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| 34  | Dark theme                        | The shared dark tokens and `bar` dark. Not checked by anyone (16)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |

**Not drawn** (each not specified in the prototype, listed in 16): offline; History's own loading and error (the shipped page has both: the designer suggests the well's rows breathing and the empty note with "Try again"); notes failing to load; a note failing to save; the PDF while it is being prepared ("Preparing Client Intake PDF…" in the shipped menu); a role that may not read a field.

## 7. Motion, moment by moment

Values at `k = 1`. Shared springs and easings: shared 10; this page's moments: shared 10.11. The order is here.

### 7.1 Arrival, phone

The roster is on screen with the client's row. At 350 ms the lens lights under that row (shared 9.16); at 900 ms the open move starts (these two delays are the file's demo entrance; in the product the move starts on the tap). The move is the shared open-client move from the row's box (radius 20) to the pane (radius 28), 492 ms on the layout spring; the content is laid out at its final width from the first frame and fades in over the first 35% (`linear`). From the start of the move:

1. 40 ms: the sections row rises from 8 px (492 ms).
2. Steps deal (shared 10.11): back plate first, from 80 ms, 70 ms apart; or the calm line rises at 80 ms.
3. 140 ms: the figure rises from 12 px.
4. 200 ms, then every 60 ms: each well and block of the main and side regions rises from 12 px, in order (main first).
5. 240 ms: the chart draws in (520 ms on `out`).
6. Focus goes to the back button when the move ends; the live region says "{name}. {state}."

Not under reduced motion: the pane fades in over 120 ms and everything is in place.

### 7.2 Arrival, desktop

**As built (O327, pull request 410):** no card. A click on a row, or Enter or Space on it, opens the page: the pane fades in over 240 ms `linear` while "No client selected" fades out over the same 240 ms, and inside it the page's own arrival plays (the sections row rises at 40 ms, the wells from 200 ms, the step deal). A reload of `/clients/{id}` also fades the pane in over 240 ms. Reduced motion: 120 ms fades. The file: the card on the stage grows into the pane (shared 9.20 with the page's differences): from its resting box, radius 28, to the page box, 492 ms; the light grows to the stage's height. The card's figure travels from its place on the card to its place in the page (a translate on the layout spring) with its chart already drawn: it does not redraw. The card's sentence is replaced by the dealt steps; the sections row and the wells rise in as 7.1 (40 ms; 200 ms then every 60 ms). The roster stays as it is.

### 7.3 Back to the list

The reverse (shared 9.20). Phone: content out by 45%, the glass holds to 75% and fades out by the end, landing on the lens, which waits under the row for 492 + 700 ms. Desktop: back to the resting card; its body fades in from 30%. Focus returns to the client's row; the live region says "Back to clients." Escape does the same. Reduced motion: a cut, and on the phone the lens shows under the row for 900 ms.

**As built (O327, O329, pull request 410):** phone: the page's own pane shrinks into the row as above (no card), then focus is on the row, the lens waits under it and "Back to clients." is said; reduced motion, a 120 ms fade. Desktop: the pane fades out over 240 ms `linear` while "No client selected" fades back in, then the route changes; the browser's Back cannot wait, so the pane goes at once and the note fades in; focus returns to the row that was open, or to the search when the list no longer holds it. Phone arrival (7.1) as built: the move starts on the tap from the row's box, with no lens delay.

### 7.4 Desktop: another client while a page is open

A click on another roster row: the lens moves to it; the content fades toward 0 (240 ms); at 120 ms the new client's page is placed at Overview, scrolled to the top, and enters as on open (steps deal, rises; the chart draws in); the glass dips to .985 at 30% and back over 416 ms `ease-out`; the light crossfades over 500 ms; the pane's height follows on the layout spring. Live region: "{name}. {state}." Reduced motion: the content is replaced at once.

**As built (pull request 410):** a click on another row, or Enter or Space on it, switches in place: the lens moves at once, the content fades (`opacity 240ms ease`), the route is replaced 120 ms in (so Back closes the page, 8.3), and the glass dips to .985 at 30% of 416 ms; focus stays in the list. Every pane is the same box (3.2), so there is no height to follow. Up and Down in the list only move focus (O327). Two clicks 60 ms apart navigate once, to the second client. The light is not built yet. Reduced motion: replaced at once, no fade, no dip.

### 7.5 Section change

Shared 10.11: the thumb slides (390 ms); the old section's blocks leave (90 ms, 12 px toward the side they leave by); at 90 ms the steps and the figure fold away or open (492 ms), the chart tweens where it stays (Overview ↔ Journey: the plot grows from 132 to 176, or 200 to 264, and the Journey layers tween out of the end dot), and the new blocks arrive from 24 px on the side they lie on (416 ms). On desktop the pane's height follows on the layout spring. Interruptions: a new change cancels the pending one and the leaving animations; the fold restarts from where it is. Sections cannot change while a step is being completed. Reduced motion: an instant swap.

### 7.6 Scroll and the bar

Shared 9.22: fill and shadow 240 ms, the blur a cut, the state and the peek crossfade 240 ms.

### 7.7 A step done

Not built yet (the History and notes part); the actions open the existing screens, and "Collect signature" and "Add date of birth" are disabled (5.4). The flow's stand-in closes (Done); 200 ms later the done moment runs (shared 10.11): the stamp lands, light crosses the plate, at 260 ms the plate flies up into the state icon in the strip, and at 480 ms the state's words roll and its icon pops, the light behind the glass turns, the next plate springs forward, the stack's height follows, the figure rolls and the chart tweens to its new point; the wells and the roster row show the new facts. When it was the last step, the calm line rises in (8 px, at once). Live region: "Done. Next: {state}." or "Done. Nothing is waiting." Completing a step from Plan (not Overview) updates the page without the done moment and says "Done." Reduced motion: the plate goes and the new state shows at once.

### 7.8 Range, menu, sheet

The range: the chart tween and the caption roll (shared 10.11), live "{caption}." The menu: shared 9.25 and 10.11. The sheet: shared 9.6 (in 400 ms `out`, out 180 ms); focus moves in at 60 ms and returns to the opener on close.

### 7.9 Reduced motion

Shared 10.6 and 10.11: no deal, rise, fold, slide, dip, flight, draw-in or tween; the pane fades in (120 ms) and goes back as a cut; counts and labels crossfade over 120 ms; a press dims to .8.

### 7.10 Slow motion

The file's 5x control multiplies every duration and delay. A judging tool only.

## 8. Interactions and keys

### 8.1 Pointer and touch

| Gesture | Where                                  | Result                                                         |
| ------- | -------------------------------------- | -------------------------------------------------------------- |
| Tap     | Roster row, phone                      | Opens the client (7.1)                                         |
| Click   | A row, desktop, page closed            | Opens the client beside the list (as built, O327; Clients 7.6) |
| Click   | Another row, desktop, page open        | Changes the client in place (7.4)                              |
| Tap     | Back                                   | Back to the list (7.3)                                         |
| Tap     | More                                   | Opens the menu (5.11)                                          |
| Tap     | A section                              | Changes section (7.5)                                          |
| Tap     | A step's action                        | Opens its flow; Done completes the step (7.7)                  |
| Tap     | Recent, Goal, All                      | Changes the range                                              |
| Tap     | "Edit", "Add" in a well                | Opens the goal flow or the dietary profile                     |
| Tap     | A history row                          | The check-in form (owed) or its detail                         |
| Tap     | "Add note", the menu's "Add note"      | The Add note sheet (5.12)                                      |
| Tap     | A rich text tool                       | Toggles bold, italic or a list at the caret (shared 9.26)      |
| Tap     | "Log weigh-in", an empty note's `btn2` | Its flow                                                       |
| Tap     | Scrim                                  | Closes the menu or the sheet                                   |
| Press   | Every control                          | Shared 9.2; roster rows .98, under a finger after 70 ms        |

No swipe or drag gesture on this page (the stack has no throw and no Skip).

### 8.2 Keyboard

| Key                                           | Result                                                                                      |
| --------------------------------------------- | ------------------------------------------------------------------------------------------- |
| 1 to 4                                        | Overview, Journey, Plan, History                                                            |
| Left / Right arrow                            | The previous or next section                                                                |
| Enter (focus not on a button), Overview       | Runs the front step's action                                                                |
| Enter, desktop, page closed (not on a button) | Nothing (as built, O327: nothing is selected; a row opens by its own Enter, Space or click) |
| Escape                                        | In order: closes the sheet; else the menu; else goes back from the page                     |
| Up / Down arrow in the menu                   | Moves through the rows, wrapping                                                            |
| Tab / Shift-Tab                               | Normal order (9.3)                                                                          |

Keys other than Escape are ignored while the sheet or the menu is open, with Command, Control or Alt held, and inside an input or text area. **As built (pull request 410):** with focus in the Clients list beside the page, the list's keys win (Up and Down move focus, Enter or Space opens, "/" and Escape act on the search) and the page ignores every key; with focus anywhere else the page's keys apply and the list's do nothing. Enter on the open client's row does nothing. Escape does not leave the page from a field or under an open dialog or sheet.

### 8.3 The page address

The file keeps the client, the section (when not Overview), its proto choices and the theme in the address fragment (`#c={id}&sec={section}`) for scripted checks. In the product the address is the shipped routes: `/clients/{id}` and `/journey`, `/meal-plan`, `/history` (2.1); a section change replaces the route as the shipped page does (`index.tsx:75-78`); system back closes the page (Clients doc 8.3); as built, an in-place switch replaces the address, so Back closes the page rather than stepping through clients. The range is not kept. Not specified in the prototype: whether the Plan section's path stays `/meal-plan` while its label is "Plan" (open point 9).

## 9. Accessibility

### 9.1 Names

| Element            | Name or role                                                                                                                                                                        |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Pane               | `article`, named by the client's name                                                                                                                                               |
| Back               | "Back to clients", `aria-keyshortcuts="Escape"`                                                                                                                                     |
| More               | "More actions", `aria-haspopup="menu"`, `aria-expanded`                                                                                                                             |
| Peek (pinned name) | hidden from assistive technology (the name is read from the heading)                                                                                                                |
| Sections           | group "Sections of this client", buttons `aria-pressed`, `aria-keyshortcuts` 1 to 4 (as built: the keys work; the shared segmented control does not carry the attribute per button) |
| Next steps         | `section` "Next step"; each plate "Step {n} of {N}"; plates behind `aria-hidden` and `inert`                                                                                        |
| Step action        | its words, `aria-keyshortcuts="Enter"`                                                                                                                                              |
| Figure             | `section` "Weight"; the plot `role="img"` (shared 9.18); the range group "Range of the chart"                                                                                       |
| Side               | `aside` "Details"; the details well `section` "Details"; the check-ins well "Check-ins"                                                                                             |
| Macro bar          | `role="img"`, its shares in words                                                                                                                                                   |
| Menu               | `role="menu"` "More actions", rows `menuitem`, a row that cannot run `aria-disabled="true"`                                                                                         |
| Sheet              | dialog, modal, labelled by its title, described by its hint                                                                                                                         |
| Rich text          | shared 9.26 (toolbar "Formatting"; tools "Bold", "Italic", "Bulleted list", "Numbered list" with `aria-pressed`; area `textbox`, multiline, required, labelled "Note")              |
| Dock               | navigation "Main"                                                                                                                                                                   |

### 9.2 Announcements (polite)

"{name}. {state}." (open, another client); "Back to clients."; "{Section}."; "{caption}." (range); "Done. Next: {state}." / "Done. Nothing is waiting." / "Done."; "{flow}, stand-in." (the file's stand-in only); "Add note."; "Note saved." The empty-save error is read by its `role="alert"` line. As built (pull request 410): the name is the page's `h1`; "No client selected" is said once when it first shows and again when a page closes; a PDF that fails says "Couldn't prepare the PDF. Try again."

### 9.3 Focus order

Back; More; the sections; the front step's action; the range buttons; the page's controls in reading order (well actions, history rows, "Add note", empty notes' buttons); then the dock. Focus rings: shared 12; round buttons −6 px round, sections −2 px, well actions +3 px, history rows +2 px, menu rows −2 px, primary buttons in `on-lens` at −4 px. With the menu or the sheet open the app is `inert`.

### 9.4 Contrast

The designer computed these for **v1** against the worst backdrop (method in shared 12). The owner's v2 edits and v3's additions (the menu rows, the rich text field, "Add note") were not recomputed, nor was dark checked after them (16). The designer's figures:

| Pair                                                                                | Light                             | Dark                              | Needs |
| ----------------------------------------------------------------------------------- | --------------------------------- | --------------------------------- | ----- |
| Ink on the step plate                                                               | 15.83                             | 5.75                              | 4.5   |
| Name in the pinned bar                                                              | 15.28                             | 14.82                             | 4.5   |
| Short state in the pinned bar (`ink-2`)                                             | 8.57                              | 10.82                             | 4.5   |
| Flag / overdue / draft colour on glass (state, safety line)                         | 5.33 / 5.88 / 5.85                | 5.97 / 6.62 / 6.60                | 4.5   |
| Section and range labels on their track (`ink-2`)                                   | 8.38                              | 4.96                              | 4.5   |
| Chosen section on the thumb                                                         | 16.46                             | 4.87                              | 4.5   |
| Goal label, dates, captions on glass (`ink-2`)                                      | 7.10                              | 6.05                              | 4.5   |
| Goal label over the chart's area                                                    | 6.21                              | 5.00                              | 4.5   |
| Pace sentence and metric                                                            | 12.65                             | 8.29                              | 4.5   |
| Well label / well value                                                             | 6.46 / 11.52                      | 8.15 / 11.17                      | 4.5   |
| Flag colour in a well (allergy label 12 px, flagged check-in 14 px)                 | 4.85                              | 8.05                              | 4.5   |
| Overdue colour in a well, the blocked-plan line                                     | 5.35                              | 8.93                              | 4.5   |
| Ink on a chip in a well                                                             | 15.49                             | 7.45                              | 4.5   |
| Chart line / planned path and marks (non-text)                                      | 11.08 / 7.10                      | 6.85 / 6.05                       | 3     |
| Pinned bar with a dark button passing beneath: ink / ink-2 / flag / overdue / draft | 11.86 / 6.65 / 4.99 / 5.51 / 5.48 | 11.20 / 8.17 / 8.07 / 8.95 / 8.92 | 4.5   |
| Label on the primary                                                                | 15.71                             | 17.51                             | 4.5   |

The lowest is 4.85. Only full `ink` is used on the step plate. Menu rows on near glass use the sheet's pairs (shared 12, not recomputed). Not computed: the rich text tools and field, the menu's small lines, "Add note".

### 9.5 Other

Touch areas: round buttons 44, sections 46 (phone, with the overhang) and 44 (desktop), range buttons 44 with the overhang, well actions 44, step actions 46 and 56, menu rows 48 and 44, rich text tools 44 × 40 (40 tall: under 44, see open point 8), "Add note" 44, history rows 60. Status is always words, with an icon where coloured. The chart has a text equivalent.

## 10. Data mapping and owed API work

**The rule** (O178, in his words): "need to get rid of ui elements that cannot be implemented currently. keep any ui element that can be implemented using the data in the backend/db (updating apis or adding new apis is fine), but completely new feature including db changes on the backend is not acceptable."
**Restated with this approval** (O206, in his words): "Also, for any ui changes, ensure they are backend by existing backend database at least apis can be added/updated". Every element below reads data the database already holds; nothing needs a new table or column, except the one owed state the owner keeps knowingly (red flag reviewed, below).

### 10.1 What the APIs already give

| Element                                          | Field                                                                                                                                                                            |
| ------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Name, initials, pane name                        | `client.name`                                                                                                                                                                    |
| Safety line                                      | `dietaryProfile.restrictions[type=ALLERGY_SEVERE].code`; `client.medicalFlags` (`pregnant`, `physicianClearanceRequired`, `conditions[]`)                                        |
| Step: red flag                                   | a `recentCheckIns[]` (or check-ins list) item with `engineOutput.type == REFER_REVIEW`; its weight change from the weigh-ins around it                                           |
| Step: overdue / due today                        | the earliest `DUE` check-in's `scheduledFor` against today (outlet day)                                                                                                          |
| Steps: plan needs review, draft, no plan         | the current plan (`index.tsx:104-107`) and its `status`, `version`                                                                                                               |
| Step: not signed                                 | `client.intake.signedAt` and signature (`index.tsx:24-28`)                                                                                                                       |
| Step: no goal                                    | `goal == null`                                                                                                                                                                   |
| Step: date of birth                              | `goal != null && client.dob == null` (`DEFAULT_AGE_YEARS`)                                                                                                                       |
| Metric                                           | `latestWeightKg`; the caption minus `goal.startWeightKg`; dates from the vitals' `recordedOn`                                                                                    |
| Chart, range, time labels                        | `GET .../vitals` (`recordedOn`, `weightKg`), or `GET .../progress`                                                                                                               |
| Goal line, path ahead, pace sentence, "The path" | `goal.targetWeightKg`, `startWeightKg`, `startDate`, `expectedWeeklyDeltaKg`; the rules of `client-journey.ts` (0.25 kg, 25/50/75%)                                              |
| Details well                                     | `goal.preset`, `expectedWeeklyDeltaKg`; the last completed check-in's `scheduledFor`, `adherenceRating`; the next due date; the plan's `version`, `status`                       |
| Last note, Notes well                            | `GET .../notes` (`body`, `createdAt`), newest first                                                                                                                              |
| Add note                                         | `POST .../notes` `{ body }`                                                                                                                                                      |
| Plan block                                       | the current plan's `version`, `status`, `publishedAt`, `targets` (`kcal`, `proteinG`, `carbsG`, `fatG`, `fiberG`); "Version {n} stays live" from the PUBLISHED plan in `plans[]` |
| Goal well                                        | `goal.preset`, `rate`, `expectedWeeklyDeltaKg`, `startWeightKg`, `startDate`, `targetWeightKg`; `client.activityLevel` in words (`ACTIVITY_LABEL`)                               |
| Dietary well                                     | `restrictions[]` grouped: `ALLERGY_SEVERE`; the other exclusion types as "Restrictions"; `PREFERRED` as "Prefers"                                                                |
| History                                          | `GET .../check-ins` (`scheduledFor`, `status`, `weightKg`, `adherenceRating`, `engineOutput.type`)                                                                               |
| Open WhatsApp row                                | `client.phone` (`types.ts:176`): no phone, no row; the link `https://wa.me/{digits}` (`phone.ts:102`)                                                                            |
| PDF row                                          | the signed intake; `GET .../credentials.pdf` (`clients.ts:169`)                                                                                                                  |

### 10.2 Owed work (no database change)

1. **Notes as limited Markdown.** A note's rich text is stored in `coach_notes.body` as Markdown limited to bold, italic, bulleted and numbered lists (and line breaks): no database change. Owed API work: the server accepts only that subset (or the app sanitises on render); the 1 to 4000 character limit stays; older plain notes render as they are. Owed app work: a notes query and a create mutation in `packages/app/src/api` (none today), the Markdown to rich text mapping both ways.
2. **The red flag step.** It stays until the real "reviewed" state is built (O207 item 4; O187). There is no reviewed field today; that state needs a database change the owner will schedule. Nothing interim is built: the step does not clear when the check-in is opened or a newer one is completed.
3. **Red flags that are not weight:** the words and figures of Today doc 12.2 and its API work (O200).
4. **One request for the first view** (designer's suggestion, not required): an overview call that also returns the vitals series, the due check-in and the latest note, so the first view is one request (the S04 spec asks for no waterfall). Not specified in the prototype whether it is built; open point 10.
5. **Date of birth.** The step's flow writes `dob` through `PATCH /v1/clients/{clientId}` (exists). The owner's note on O207 item 5 is a rule for the intake screen (S08): "Date of birth input was there in the old design in the first step of the client intake. Should remain there in the new design too."

### 10.3 Where the file and the code disagree

- The shipped status (attention, on track, new) counts a medical note or a severe allergy as attention (`index.tsx:46`); the file shows them as the safety line and does not make them a step or a state.
- The shipped menu says "Log vitals" and "Download Client Intake PDF"; the file says "Log weigh-in and vitals" and "Download intake PDF", and has no Cancel row.
- The file's demo data puts the next check-in a fixed number of days ahead; in the product it is the next `DUE` check-in.
- The file's medical words ("Physician clearance required") differ from the shipped banner's ("clearance"); the file's words stand.

## 11. What was left out, and why

| Left out                                                 | Why                                                                          |
| -------------------------------------------------------- | ---------------------------------------------------------------------------- |
| The contact line (phone, email) in the header            | No messaging on the page; WhatsApp is a menu row (O207 item 1)               |
| BMI, goal progress %, the goal ring, the four stat pills | Each repeats the weight or the goal; the pace sentence carries it            |
| The three banners                                        | A missing signature is a step; medical and allergy facts are the safety line |
| Journey's list of every check-in with adherence scores   | History is that list (O207 item 3)                                           |
| A Profile tab                                            | Not in the code as a section                                                 |
| Skip on a step                                           | The owner's ruling (O207 item 6)                                             |
| Search, chips, sort and the many-clients roster          | The roster here is a stand-in; Clients owns them                             |
| Editing or deleting a note                               | Not asked; the API has no update or delete route                             |
| Underline, headings, links and other formats in a note   | Bold, italic and two lists only (O206's approved file)                       |

## 12. His words, and the rulings this design records

On the designer's nine questions (O207), his paste:

```
GymOS client page, nine questions: my answers
5 kept as drawn, 4 changed

1. WhatsApp link: CHANGE: Keep it as a row in the "more" menu
2. Coach notes: CHANGE: Show notes and add an "Add note" action (a new small form to design)
3. Journey without the check-in list: KEEP AS DRAWN
4. When a red flag step clears: CHANGE: It stays until the real "reviewed" state is built
5. "Add date of birth" as a step: KEEP AS DRAWN
   Note: Date of birth input was there in the old design in the first step of the client intake. Should remain there in the new design too.
6. Skip on a step: CHANGE: No skip: steps keep a fixed order
7. State strip for setup-only clients: KEEP AS DRAWN
8. Desktop: roster beside the open page: KEEP AS DRAWN
9. Far-off goal line on the chart: KEEP AS DRAWN
```

Where each is in the file and this doc: 1, the WhatsApp row (5.11); 2, the notes, "Add note" and its sheet (5.7, 5.10, 5.11, 5.12); 3, Journey's rail without the check-in list (5.8); 4, the red flag step (5.4, 10.2); 5, the date of birth step (5.4) and the intake rule (10.2); 6, no Skip (5.4, shared 9.24); 7, the setup step as the state (5.4); 8, the roster beside the page (3.2, 7.4); 9, the goal line's rule (5.5, shared 9.18).

On v3 (O206), in his words: "Just one small feedback. The note should be richtext input. Also, for any ui changes, ensure they are backend by existing backend database at least apis can be added/updated", then: "Design looks good to me. Push it".

The owner's two edits on v1, kept in v2 and v3 (paraphrase of the main session's record): on a calm client the details well drops its "Next check-in" row because the calm line says it; the calm line's check disc centres its icon and has the fine glass edge.

Rulings this design follows: O178 (only what the database can back; restated in O206), O179 (one coach), O182 (the language), O186 (models; no reviewer agent for a mock), O187 (red flag line kept, reviewed state later), O190 (the red asterisk), O197 (two copies of the file), O200 (the shared rulings). The rulings for this approval (O206, O207) are recorded in [`../../rulings.md`](../../rulings.md) by the coordinating session.

## 13. Acceptance

Layout and type match the prototype to the pixel on each platform at 390x844 and 1440x1000 (and 1100x760 for the compact desktop). Motion matches the values here, shared 10.11 and recorded clips of the prototype. Glass is judged by eye per platform (ADR-0022). Android below 12 gets solid surfaces. Every state in section 6 is built, with loading, empty and error states, and authorization enforced server-side for the notes routes (`notes.read`, `notes.write`, `clients.ts:315`, `:330`).

## 14. Notes on the file

### 14.1 Where the designer's v1 notes and the file disagree

The file wins in each case:

- Skip on a step: the notes describe it (84 or 96 wide, the stack turning); v3 has none (O207 item 6).
- Adding a note: the notes leave it out (question 2); v3 has the button, the menu row and the sheet.
- WhatsApp: the notes leave it out (question 1); v3 has the row.
- The menu: the notes say a desktop row is 48 with radius 24 and the phone the sheet's geometry; the file's desktop rows are 44 and radius 16.
- The notes say "The form field recipe (auth v2) is not used: no form lives on this page"; v3 has the rich text form, on the sheet's bordered field box (shared 9.26, open point 35).
- The notes' chart caption "a rolling label 13/20" matches the file; their "area 7% ink" is the Clients value (shared 9.18, open point 34).

### 14.2 Behaviours of the file to know before building

- **Desktop, Overview → Journey: the pane is 64 px short.** `fit()` measures the content while the plot's height is still easing from 200 to 264, so the pane ends 64 px short and its content scrolls (measured: pane 572 and content 636 for client 8; 586 and 650 for client 4). The build re-measures after the height settles (open point 11).
- **Desktop error state: the pane does not fit the note.** In the error state the pane's height is fit to the strip alone (44 + 12), and the absolutely placed note overflows it (measured at 1100x760: pane 456, 88, 620 × 56 with the note's title at y 115, its disc above the pane). At 1440x1000 the pane kept an earlier height (486). The phone is right. Not specified in the prototype how tall the desktop error pane is (open point 12).
- **Desktop loading at 1280 and up: the skeleton's side block comes first.** On the two-column grid the side block takes rows 1 to 3 of the side column, so the full-width name block is pushed below it (measured at 1440x1000: side block 1060, 140; name block 564, 300). The intended order is the page's (name, sections, step, figure; side beside the step) (open point 13).
- The demo entrance's 350 and 900 ms waits are the file's, to show the move.
- The roster, steps and figure keep their elements, so a step that comes forward moves rather than redraws (the build keeps keys stable).
- Opening, closing and a step being completed ignore further opens, closes and section changes while they run (`busy`).
- The file's self-checks (`console.assert`) cover the step order for clients 4 and 7, client 8 having none, and the pace for clients 8 and 4; no assertion fails on load (measured: no console errors at the three sizes).

## 15. React Native equivalents, in one place

From the designer's notes where the file agrees: the pane and its flight one `Animated.View` with animated `top`, `left`, `width`, `height`, `borderRadius` from `measure()`, `withSpring({stiffness: 260, damping: 28})`, never a scaled `BlurView`; the content's fade `interpolate` on the same progress; the pinned bar a `ScrollView` with sticky header indices, the `BlurView` mounted only while pinned; sections `withSpring({stiffness: 380, damping: 32})` on the thumb; the folds `LinearTransition.springify()`; entrances `FadeIn` with delays and a `translateY`; the steps `withTiming(440, Easing.bezier(.3, 1.4, .5, 1))` per plate with `withDelay`; the done moment a `withDelay` sequence, the stamp an `Animated.View`, the check a path's `strokeDashoffset`; the chart a Skia `Path` (or react-native-svg with `useAnimatedProps`) built from 32 interpolated points, its draw-in a path `end` from 0 to 1; the menu the sheet on the phone and a measured `Animated.View` on desktop; the rich text field on the web `contenteditable`, on iPhone and Android not specified in the prototype (a package needs the owner's word, open point 2); reduced motion `useReducedMotion()`. Web-only techniques and their stand-ins: `backdrop-filter` → expo-blur; `color-mix` → pre-mixed constants; `linear()` → a real spring; `clip-path` → `strokeDashoffset`; `inert` → `importantForAccessibility` and `pointerEvents`; `document.execCommand` (the file's rich text) → the chosen editor's commands.

## 16. Open points

For the owner. Each gives the prototype's current choice.

**Not checked by anyone** (the approval brief's list, word for word): "dark theme, a real phone, Safari, keyboard-only use of the toolbar, a long note that scrolls, reduced motion for these parts."

**Raised by the approval:**

1. The designer's nine questions: all ruled (O207), section 12.
2. **A native rich text editor:** a rich text editor on iPhone and Android may need a new package, which needs the owner's word when the page is built; the web can do it natively (`contenteditable`, as the file).

**Raised while writing this doc:**

3. The rich text field's look against O200's one field look (shared open point 35); the file's bordered box until he rules.
4. The chart's caption, area and baseline on this page against O200 (shared open point 34); O200's values until he rules.
5. `left` and `plus` have two shapes each across the approved files (shared open point 36).
6. The history row's tabular figures: the file sets them; O200 ruled normal figures everywhere (shared 5, 9.27). O200's normal figures are the build.
7. Not drawn, not specified in the prototype: offline; History's own loading and error; notes failing to load; a note failing to save (what the sheet shows, whether the text is kept); the PDF while it is being prepared; a role that may not read a field.
8. The rich text tools are 44 × 40, under the 44 px touch target the definition of done asks for; not specified in the prototype whether they gain an overhang.
9. The address of the Plan section: the shipped path is `/meal-plan`; the label is now "Plan" (8.3).
10. One request for the first view (10.2 item 4): build the overview call or keep separate requests.
11. The desktop pane re-measured after the Journey plot's height settles (14.2).
12. The desktop error pane's height (14.2).
13. The desktop skeleton's order at 1280 and up (14.2).
14. What a note's date says when it was written today but shown later ("Today", then the date) and the time zone it is dated in (the outlet's, as vitals): not specified in the prototype.
15. Refresh and live changes (a refetch on returning to the page, a change by someone else while it is open, the motion then): not specified in the prototype.
16. The soft keyboard over the Add note sheet on the phone (shared open point 26).
17. System back on the page, and whether it plays the back move or cuts (as Clients open point 17).
18. Contrast for v3's additions (menu rows' small lines, the rich text tools and field, "Add note") and every pair in dark after the owner's edits: not computed (9.4).
