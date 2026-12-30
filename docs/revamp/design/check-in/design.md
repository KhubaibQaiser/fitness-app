# Check-in (S07): Glass Deck design

**The prototype wins.** [`prototype.html`](prototype.html) in this folder is the approved design, a byte-for-byte copy of the v2 file (sha256 `c2e7effec307b80f933dab8d96faa521714df32f25b1fe60b171871689d20f9d`; the same file is [`../../screens/check-in.html`](../../screens/check-in.html)). Where this text and the file disagree, the file wins, except for three things where this text wins: the numbers (every energy and macro figure, the verdict and its reason numbers are the server's, below), the words the shipped code already has (5.14, 5.19), and the prototype defects listed in 14.3.
**A confirmation comes before saving** (ruled 2026-12-24; it replaces the "no review step" part of O298): 5.11.1. Its design is [`confirm/prototype.html`](confirm/prototype.html), prototype v3: the v2 file with the confirmation sheet added. For the confirmation that file wins; for everything else `prototype.html` does. In `prototype.html` the "Review step before saving" switch draws an older "Check the numbers" sheet that the owner did not take: build none of it.
**The proto controls are not the design.** The dashed "proto" pill and its panel (theme, replay entrance, loading, can't load, offline, the form states, the verdict the server returns, next save, saving takes 3 s, the finished check-in, next apply, edit, skipped, started from Today, the two choices, slow motion, reduced motion, reset, time of day) and the dashed "glass" pill (the glass tuner, which keeps its setting in the browser under `glass-tuning-check-in-v2`) only exist to judge the prototype. The stand-in screens (the client page, Today, the plan editor, "Log vitals", WhatsApp) with their "Back to the check-in" button, the file's 700 ms load timer, its 900 ms save timer and 1,100 ms apply timer, and its demo people and numbers are not the design either.

- **State:** approved 2026-12-10 by the owner: "Check in v2 approved" (O298). His picks while looking at v1 are part of it (O295): photos left out, adherence as five stops in words, the dock hidden on the phone form. v2 answers his two faults on v1: the missing submit action (O296, 4.2) and the darker band under the cards (O297, 3.7).
- **Built (web):** merged as #403 (`223cb8ff`, 2026-12-10) with his picks on the open points (O316: the unusual-weight warning past 5%, the red flag paragraph without the physician clause on both pages, Discard in quiet glass) and the re-run rule (O317: the server keeps unsent readings). Native keeps the shipped screen. Not built: "2 of 5 done" under a batch's row, a guard on the browser's own Back with unsaved input (a reload or a closed tab is covered), the accordion scrolling itself clear of the bar, native.
- **Shared parts:** colour (with `veil`, `bar` and `g2f`), sky, glass at the values that ship (4.2), type, spacing, radii, icons, the segmented control's thumb rules (9.1), buttons and press (9.2), the dock and its count (9.3), the sheet (9.6), the empty note in the flow (9.7, 9.27), skeletons (9.8), the form panel and its resize rule (9.10), the field well and its error (9.11), the primary while it waits and on success (9.14), the round header button's seat (9.21, for comparison only), the next-steps plate's milk glass (9.24), the well heading (9.27), the status toast (9.62), the desktop shell (9.33), the results pane and its fold (9.34, used here without pinning), the unit in a field well's label row (9.36), the accordion (9.40), the help button's look (9.41, for the round back button), and the parts the check-in adds: the scroller that reaches into the gutters (9.43), the action bar (9.44), the adherence stops (9.45), the multi-line well (9.46), the verdict plate (9.47), the pace bars (9.48), the mini trend (9.49), the alert well and the note well (9.50) and the back pill (9.51); motion (10, with 10.15 for the check-in), breakpoints and accessibility are in [`../shared/design.md`](../shared/design.md) ("shared" below). This file names them and adds only what is the check-in's.
- **How values were found:** read from the file's CSS and JavaScript. "Measured" means read from the file's layout in headless Chromium (Playwright from `apps/web`) at the stated size, after the fonts had loaded (`document.fonts.check` true for Onest and Schibsted Grotesk), with no safe areas, on 2026-12-10 by the docs writer, with the file's demo data (Sana Mirza, last weight 83.1 kg on Mon 30 Nov, due Mon 7 Dec) and the states driven through the file's own scripted hooks. "Designer's notes" means the v2 notes, or the v1 notes where v2 did not change them. "Computed" means worked out from the file's own CSS or script. "Shipped" means read from the code on `main`. Anything the file does not give says "not specified in the prototype" and is listed under [Open points](#16-open-points).
- **Superseded:** the S07 spec's look ([`../../screens/s07-check-in.md`](../../screens/s07-check-in.md)) where it conflicts with this file and the rulings: the verdict's sentence is split into a state in words and an instruction as the title (5.13), the form's context is on the right on desktop (3.2), the check-in is a pushed page and not a sheet (11, open point 13). The spec's routes, owned paths, tests, batch rules and where Done goes stay the record.
- **Glass.** The file opens with its tuner at the owner's values, opacity x0.50, blur x0.25, saturation x1.00 (O265), which are the app's own values (shared 4.2) except top glass, which the app draws at its full strength (O549). Every contrast figure here is at the file's values.
- **Desktop shell.** From 1024 px the check-in stands in the sidebar shell (shared 9.33, O281 to O283): the sidebar with words (Clients current), the brand, content from x 248, the 48/52 title, open sky past the content's largest width (960).

**Five rules the build must keep:**

1. **One page.** The shipped check-in is one page: the form, then the verdict in the same place, then the finished check-in at `/check-ins/{id}`. This design keeps that flow. There are no steps; one confirmation sheet comes before a save (5.11.1, ruled 2026-12-24).
2. **Every figure is the server's.** Every energy and macro figure (the plan's targets, the change in kcal, the new targets, the diff), the verdict, its reason numbers (the rates, the weigh-in counts, the adherence averages, the trend's change) and the client message come from the server's engine output (`check_ins.engine_output`, F7.8's `reasonData`, `narrative.clientSummary`, and the apply route's `plan` and `diff`) and are printed as sent, never computed in the UI. The prototype's figures (1,958, −148, 0.21 kg a week, 2.7 of 5, the diff lines) are demo stand-ins. The only figures the device works out are the difference of two weights on the weight field and on "What was entered", and the coach's unit (kg or lb, cm or in) for readings the records keep in metric. The pace bars' lengths are a drawing ratio of two server numbers (5.15), not a figure shown.
3. **API change only, and owed.** Three things need an API change and no new table or column (O178): showing the optional readings (heart rate, blood pressure, body measurements) on the finished page on a later visit (as built, pull request 403: `GET /v1/check-ins/{id}` now returns the eight readings the form shows, and the form fills every reading from the stored check-in; "What was entered" still shows the optional rows only right after a save); the "Last 62" hints in the optional fields, which need the latest reading; and "Draft plan vN is ready" on a later visit, which works only if the plan row keeps the check-in's id (unconfirmed: nobody has opened the plans table to check; without it the line shows only right after Apply). The other two are owed and not built (10.2). **Re-run safety (O317, "Server keeps unsent readings"):** on an edit (`PATCH /v1/check-ins/{id}`) the server keeps every reading the request does not send, clears one only on an explicit `null` (`coachNotes: null` clears the notes), replaces one that is sent, and re-runs the engine on the merged readings, so a red-flag blood pressure edited with only a new weight still answers REFER_REVIEW. The form sends an emptied field as `null` and leaves an untouched one out. The edit is one locked transaction (`select ... for update` on the check-in row); a failure rolls the whole edit back. A new check-in still refuses `null`.
4. **No photos.** Progress photos are out of this design ("Leave out for now", O295). They wait for a decision on file storage: no upload route and no store exist, and the photo table has no link to a check-in (designer's v1 data check).
5. **The primary action is always in view, and never a lone grid row.** "Get verdict" and "Save and re-run" are the screen's one solid lens primary (O292), pinned so it is fully visible without scrolling at every window size. The builder must not place it as a sticky element in a grid row of its own: that is the suspected cause of the owner's "the submit action seems to be missing" (O296). The structure to build and the browsers to check are in 4.2.

## 1. Purpose

The check-in is the coach's weekly action for one client: capture the week (weight, adherence, notes, and any readings taken), get the engine's verdict in plain words, and take the one next step it calls for, with a fast path through a busy Monday when it was started from Today.

The idea, from the designers' notes and kept by the owner: one form pane with the required answers first and the optional readings folded; the client's last check-in beside it on desktop and as a summary that opens on the phone; the primary action in a bar where the dock sits on the phone and at the foot of the form column on desktop; the verdict replacing the form in place, as a state in words over one plate with the title, the reason and the action.

## 2. The real flow today (code on `main`)

Line references are to `main` at `aeff7c88`.

### 2.1 The shipped screen

- **Routes:** web `apps/web/app/(coach)/clients/[clientId]/check-in/page.tsx` renders `CheckInScreen` (`packages/app/src/features/check-in/index.tsx`); `.../check-ins/[checkInId]/page.tsx` renders the finished check-in (`detail.tsx`).
- **The form** (`index.tsx`): "Weekly check-in" with the subtitle "Capture → verdict → optional apply" (`:197`), three fields: weight in kg ("Today's weight", `:201`), adherence as a percent mapped to 1 to 5 (`adherence.ts`), notes (placeholder "Sleep, stress, travel, injuries…", `:244`); Cancel and "Submit" ("Analyzing…" while it waits, `:192`) in a sticky footer. A weight that is not above 0 says "Enter a valid weight" (`:70`). Weight and adherence are not required in the shipped form (S07 bug 22).
- **The verdict** (`index.tsx:91-183`): "Check-in verdict", a card with the shipped title (`verdict-copy.ts`, or `narrative.title`), a raw type badge, the narrative's coach and client summaries, "Actual … kg/wk vs expected … kg/wk · confidence …%", for ADJUST_TARGETS the proposed targets and "Apply and draft an adjusted plan" ("Re-solving plan…"; on success it goes to the client's plan), for REFER_REVIEW the red flag paragraph (5.14), and "Done".
- **The finished check-in** (`detail.tsx`): the same form, editable, with "Save & re-run" ("Re-running…", `:164`); "Could not load this check-in." (`:137`).
- **Must keep working:** where Done, Cancel and (on native) the header's Close go when the check-in was started from Today (`from=today`, O162, O169, #293, #307; `use-check-in-done.ts`); the batch's `next` list (screens README hand-offs); the adherence mapping's tests (`adherence.test.ts`); the stored verdict's reading (`stored-verdict.ts`); the server's validation (weight and adherence required, O9). The shipped screens never ask before discarding typed input (issue #308); this design adds that question (5.22).

### 2.2 What the screen reads and writes

- `GET /v1/clients/{id}/check-ins` (the last check-ins' weights, adherence, notes and dates), the client's due check-in, `GET /v1/me` `unitPrefs`, the published plan's `targets` and `version`, `client_goals.expected_weekly_delta_kg` and `target_weight_kg`.
- `POST /v1/clients/{id}/check-ins` (weight, adherence, notes and the optional readings, which `recordVitalsBody` already accepts), `PATCH` on edit, `POST /v1/check-ins/{id}/apply`.
- The full element-to-source table is in 10.

## 3. Layout

### 3.1 Phone, designed at 390x844

One column that scrolls. The head and the summary scroll away; on the form the action bar stays at the bottom where the dock sits, and the dock is hidden (O295); on the finished check-in the bar is gone and the dock is back.

```
.col     position:absolute; inset: (safe-t + 12px) 16px 0        (16 px gutter, 12 px under the safe area)
#scroll  position:absolute; inset: 0 -16px var(--kb, 0px); padding-inline: 16px; border-radius: 44px 44px 0 0;
         overflow: hidden auto; no scroll bar; overscroll-behavior: contain                     (9.43)
         padding-bottom: safe-b + 12px on the form, safe-b + 96px on the finished check-in
  head and who line in one grid (back beside the title and the who line, earlier and later at the end; 5.1) → the deck
.deck    flex column, gap 12: the summary pane → [.lc: display contents] the form pane → the action bar
```

Measured at 390x844, the empty form. The head was laid out again on 2026-12-24 (5.1), so everything from the summary pane down sits 28 higher than this table says; the action bar is stuck and stays:

| Part                         | x     | y   | Width | Height | Notes                                                                                                  |
| ---------------------------- | ----- | --- | ----- | ------ | ------------------------------------------------------------------------------------------------------ |
| Scroller                     | 0     | 12  | 390   | 832    | 16 px wider than the column on each side (9.43); content 944 tall                                      |
| Column                       | 16    | 12  | 358   | 832    |                                                                                                        |
| Head                         | 16    | 12  | 358   | 44     | with the who line, a grid, gap 8 (5.1)                                                                 |
| Back button                  | 16    | 12  | 44    | 44     | round, 5.1                                                                                             |
| Title "Check-in"             | 68    | 12  | 306   | 26     | 24/26 display 650, `−.02em`                                                                            |
| Who line                     | 68    | 36  | 306   | 20     | 5.2; 12 below it                                                                                       |
| Summary pane                 | 16    | 96  | 358   | 97     | 5.3; the hero 36, 109, 282 × 72; the number 36, 127 (32 tall)                                          |
| Goal and Plan                | 219.5 | 123 | 98.5  | 44     | beside the hero; hidden under 360                                                                      |
| Opener                       | 322   | 123 | 44    | 44     | "Show the trend, notes and targets"                                                                    |
| Form pane                    | 16    | 205 | 358   | 663    | mid glass, radius 28, padding 12, gap 8                                                                |
| Well "Weight"                | 28    | 217 | 334   | 128    | field 44, 253, 302 × 56; helper 44, 317, 302 × 16                                                      |
| Well "Adherence"             | 28    | 353 | 334   | 174    | value line 44, 389 (40 tall, two lines while unset); stops 44, 431, 302 × 44; ends y 475; helper y 499 |
| Well "Notes"                 | 28    | 535 | 334   | 152    | the text area 44, 571, 302 × 104                                                                       |
| Well "More, if you measured" | 28    | 695 | 334   | 153    | two accordion headers 318 × 52 at x 36, y 731 and 784                                                  |
| Action bar                   | 16    | 756 | 358   | 64     | stuck; Cancel 24, 764, 88.3 × 48; "Get verdict" 120.3, 764, 245.7 × 48                                 |
| Dock                         | 16    | 872 | 358   | 64     | hidden on the form (moved below the window, opacity 0)                                                 |

Every well is 12 in from the pane (x 28 to 362) and its text 16 in from the well (x 44 to 346).

**The finished check-in** (measured 390x844, ADJUST_TARGETS): the head gains the earlier and later buttons (282, 12 and 330, 12, each 44 × 44; the title and the who line shrink to 206 wide). Everything below was measured before the head of 2026-12-24 (5.1) and now sits 28 higher, except the dock; the form pane holds the strip 28, 217, 334 × 44; the plate 28, 269, 334 × 482 (title 44, 285, 302 × 56; reason y 349, 48 tall; pace bars 44, 411, 302 × 48; action row 44, 619, 302 × 116, the two buttons stacked 302 × 46 at y 635 and 689); the line "Next check-in…" 28, 759, 334 × 48; "What was entered" from y 821 ("Edit inputs" 265.7, 821, 88.3 × 44); content 1,195 tall; the dock back at 16, 768, 358 × 64. On track (HOLD): plate 334 × 178, one button 302 × 46 at y 385.

### 3.2 Desktop, designed at 1440x1000: the sidebar shell

Shared 9.33's sidebar, brand and title; the check-in's content in two columns, the form (then the verdict) on the left and the last check-in on the right, 960 px at most (designer's v1 choice 10, the Tools arrangement).

```
.col    position:absolute; inset: 24px 16px 0 248px; #scroll padding-bottom 16 on the form, 24 on the finished check-in
head    flex, items centred, gap 12, min-height 52: the title (flex none), then the earlier and later pair (margin-top 4)
who     16/24, min-height 44, margin-top 4, gap 0 12: the back pill (9.51), then the state; the client's name is in the pill
.deck   margin-top 12; max-width 960; grid: columns minmax(0,1fr) 360px (320px from 1024 to 1279); gap 0 16px; align-items start
.lc     grid-area 1/1, a plain block: the form pane, then the action bar (margin-top 12)
.res    grid-area 1/2; padding 24; position sticky, top 0
```

Measured at 1440x1000, the empty form:

| Part                 | x    | y   | Width | Height | Notes                                                                                                    |
| -------------------- | ---- | --- | ----- | ------ | -------------------------------------------------------------------------------------------------------- |
| Sidebar              | 16   | 16  | 216   | 968    | shared 9.33; Clients current                                                                             |
| Scroller             | 232  | 24  | 1208  | 976    | 16 px wider than the column on each side (9.43); content 976 tall (no scroll)                            |
| Title "Check-in"     | 248  | 24  | 196.9 | 52     | 48/52, shared 9.33                                                                                       |
| Who line             | 248  | 80  | 1176  | 44     | the back pill 248, 80, 130 × 44                                                                          |
| Form pane            | 248  | 136 | 584   | 675    | wells 260, 560 wide, at y 148 (136), 292 (162), 462 (160), 630 (161)                                     |
| Weight field         | 276  | 188 | 528   | 56     | helper 276, 252, 528 × 16                                                                                |
| Adherence stops      | 276  | 354 | 528   | 44     | the rail 298, 373, 484 × 6; stops 44 × 44 from x 276 to 760, 121 apart (computed)                        |
| Text area            | 276  | 502 | 528   | 104    |                                                                                                          |
| Action bar           | 248  | 823 | 584   | 72     | resting 12 under the form (the form fits); Cancel 256, 831, 104.3 × 56; "Get verdict" 524, 831, 300 × 56 |
| Last check-in pane   | 848  | 136 | 360   | 571    | the hero 872, 161, 312 × 84; the number 872, 177 (44 tall); the fold always open from y 245 (438 tall)   |
| Content's right edge | 1208 |     |       |        | 248 + 960; the rest is open sky (O283)                                                                   |

The gap between the two columns is 16 at every desktop width in the file; shared 9.33 says 24 from 1440 (open point 9).

**The finished check-in** (measured 1440x1000, ADJUST_TARGETS): the earlier and later pair 456.9, 30 and 504.9, 30 (44 × 44, 12 after the title); the strip 260, 148, 560 × 44; the plate 260, 200, 560 × 398 (title 280, 220, 520 × 32; reason y 260; pace bars y 298; buttons side by side at y 522: "Apply and draft plan v3" 280, 281.7 × 56 and "Keep current plan" 569.7, 230.3 × 56); "Next check-in…" 260, 606, 560 × 48; "Edit inputs" 723.7, 670. On track: plate 560 × 176, "Done" 280, 300, 520 × 56.

### 3.3 Compact desktop, 1024 to 1279 (measured at 1100x760)

The right column is 320 (`grid-template-columns: minmax(0,1fr) 320px`). Measured, the empty form: form pane 248, 136, 500 × 675; last check-in pane 764, 136, 320 × 571; the content 836 wide fills the window to 16 px from its right edge; the column scrolls (content 887 tall in 736); the action bar stuck at 248, 672, 500 × 72 ("Get verdict" 440, 680, 300 × 56). Everything else as 3.2.

### 3.4 768 to 1023

The phone layout, centred at 520 wide (shared 11), with the dock hidden on the form as on the phone. Not measured by the docs writer (the designer's layout check ran at 768x1024 with no faults).

### 3.5 Under 375, under 360 and at 320

- **Under 360** (`max-width: 359px`): the summary pane's left padding 16; Goal and Plan beside the hero are hidden (they are in the fold); the hero's number 24/28; the verdict title 20/26; the bar's Cancel padding `0 14px`.
- **The head of 2026-12-24 (5.1) at these widths:** with a long due line ("Due Mon 17 Aug, 129 days overdue") the who line takes two rows at 375 and 360 (40 tall, the summary pane at y 88) and three at 320 (60 tall, the pane at y 108). When it fits on one row the pane is at y 68. The y values in the next three lines were measured before that head; the widths, heights and the stuck bar are unchanged.
- **Measured at 375x667:** summary pane 16, 96, 343 × 97; form pane 16, 205, 343 wide; action bar stuck at 16, 579, 343 × 64 ("Get verdict" 120.3, 587, 230.7 × 48).
- **Measured at 360x640:** the hero's label wraps, the summary pane is 109 tall; the form pane starts at y 217; action bar 16, 552, 328 × 64 ("Get verdict" 215.7 wide).
- **Measured at 320x640:** the who line wraps to two lines (40 tall); summary pane 16, 116, 288 × 97; action bar 16, 552, 288 × 64 (Cancel 76.3, "Get verdict" 187.7 wide).
- The optional fields wrap (`flex: 1 1 128px`, gap 8): at 390 two to a row (147 wide each) except the heart rate, which is alone (302); on desktop three to a row in the body measurements (170.7 wide at 1440).

### 3.6 Where the primary action sits

Measured by the designer on v2 as it first loads, light and dark, at rest and scrolled to the end (`shots/first/result.txt` in the designer's folder; the button 48 tall under 1024 and 56 from 1024): fully inside the window and the topmost thing at five points across it in all 80 form and Edit views. The docs writer re-measured 390x844, 1440x900, 1440x1000, 1280x720, 1100x760, 375x667, 360x640 and 320x640 on the form and got the same figures.

| Window    | "Get verdict" on the form (y, top to bottom)             | "Save and re-run" on Edit inputs |
| --------- | -------------------------------------------------------- | -------------------------------- |
| 1280x720  | 640 to 696                                               | 640 to 696                       |
| 1366x768  | 688 to 744                                               | 688 to 744                       |
| 1440x900  | 820 to 876                                               | 820 to 876                       |
| 1536x864  | 784 to 840                                               | 784 to 840                       |
| 1920x1080 | 831 to 887 (the form fits; the bar rests 12 px under it) | 903 to 959 (the same)            |
| 1100x760  | 680 to 736                                               | 680 to 736                       |
| 1440x760  | 680 to 736                                               | 680 to 736                       |
| 390x844   | 764 to 812                                               | 764 to 812                       |
| 375x667   | 587 to 635                                               | 587 to 635                       |
| 360x640   | 560 to 608                                               | 560 to 608                       |

On desktop the bar is the full width of the form column, "Cancel" at its left, the primary 300 px wide at its right (`flex: 0 1 300px`, `justify-content: space-between`); stuck, its bottom edge is 16 px from the window's edge (measured 884 at 1440x900), level with the sidebar's; once the form fits the window it rests 12 px under the form (1440x1000, 1920x1080). At exactly 1440x900 the form's pane ends 1 px above the stuck bar; at shorter windows the bar overlaps the form's last rows and the page shows through the bar's glass, as it does through the dock (judged by eye, as O286 rules for the dock; designer's notes).

On the phone the bar sits 12 px above the scroller's bottom padding (`bottom: safe-b + 12px` with the scroller's `padding-bottom: safe-b + 12px` on the form): measured, its bottom edge is 24 px above the window's bottom at 390x844 (820 of 844), with 16 px gutters (14.1).

### 3.7 The sky, the veil, and the scroller in the gutters

The shared sky (shared 3) with the `veil` layer: on the phone the veil covers the whole screen; on desktop the Tools rule (`linear-gradient(90deg, veil 0, veil calc(288px + min(960px, 100vw − 264px)), transparent calc(568px + min(960px, 100vw − 264px)))`), byte for byte (designer's notes).

**The scroller reaches 16 px into the gutters** (9.43; O297), so the near glass's shadow (`shadow-near`: `0 30px 70px -18px rgba(16,48,56,.36)`, dark `rgba(0,0,0,.62)`, which spreads about 17 px past a card) fades out in the gutter instead of being cut at the column's edge. This answers the owner's "there is a weird darker bg/shadow below the content cards area that is distinct from the sky" (O295). Measured by the designer across the column's left edge on rows where no card sits (the sky's own grain gives 3 to 7 levels of 255; `build/result-edge.txt` in the designer's folder):

| View                                     | v1 (cut) | v2  |
| ---------------------------------------- | -------- | --- |
| 390x844 light, form, scrolled to the end | 17.9     | 2.6 |
| 390x844 dark, same                       | 11.1     | 3.1 |
| 1440x900 light, same                     | 17.7     | 2.6 |
| 1440x900 dark, same                      | 9.4      | 4.3 |
| 1920x1080 light, at rest                 | 16.5     | 2.2 |
| 390x844 light, finished check-in, end    | 17.1     | 2.1 |
| 1440x900 dark, finished check-in         | 9.3      | 4.5 |

Measured by the docs writer: the scroller is 390 wide at x 0 on a 390 window (the column 358 at x 16) and 1,208 wide at x 232 on a 1440 window (the column 1,176 at x 248), radius `44px 44px 0 0` (square as built since pull request 419, shared 9.33). Content sits where it sat. Under the last card the dark band was up to 45 levels darker than the sky right under the bar in v1 (designer). No glass, ink or veil token changed.

The same cut measures on the approved Tools prototype (17.2 on the phone, 16.1 at 1440) and about 12 to 14 on Clients: it comes from the shared scroller. The owner ruled "Only where you notice it" (O297): the fix goes into a screen when the cut is noticed there, not into the shell build for every screen. The check-in has it.

### 3.8 z-order

Back to front: sky (0, with the veil and grain inside it); the app (1): the column, with the action bar at z 7 inside the scroller; the dock or sidebar (20), the brand (21); the scrim (50); the sheet (51). The stand-in screen (5), the glass tuner (60) and the proto controls (80) are not the design.

## 4. Scrolling, the action bar and the soft keyboard

### 4.1 Scrolling

- **Phone:** the whole column scrolls. The summary is not pinned (designer's v1 choice 9): the live comparison is on the weight field, so the summary can scroll away and leave room for the keyboard. The action bar is sticky at the bottom (4.2).
- **Desktop:** the column scrolls when its content is taller than the window (3.3); the last check-in pane stays in view (`position: sticky; top: 0`); the action bar is sticky at the foot of the form column.
- The bottom stays clear: on the phone form `padding-bottom: safe-b + 12px` (the dock is hidden); on the phone's finished check-in `safe-b + 96px` (the dock is back); on desktop 16 on the form, 24 on the finished check-in.
- **Scrolling a control into view:** every field, the adherence stops, the accordion headers and the save error carry `scroll-margin: 24px 0 calc(safe-b + 100px)`, so a focused or opened control comes to rest clear of the bar. An accordion section scrolls itself clear of the bar 260 ms after it opens (`block: nearest`); the save error does so 300 ms after it arrives, once the pane has its new height; both are smooth, instant under reduced motion. A failed submit scrolls the first bad field to the centre.
- On the finished check-in the phone scrolls back to the top 60 ms after the verdict arrives (smooth; instant under reduced motion).
- No list here; nothing is windowed.

### 4.2 The action bar's structure (O292, O296)

The action bar holds "Cancel" and the screen's one primary ("Get verdict" on the form, "Save and re-run" on Edit inputs). It must be fully visible without scrolling at every window size and in every engine.

**Build this structure** (the file's v2):

- **Under 1024:** the deck is a flex column (`display: flex; flex-direction: column; gap: 12px`) and its children are the summary pane, the form pane and the bar. In the file the form pane and the bar sit in a wrapper `.lc` with `display: contents`, so they are the deck's own flex items. The bar is `position: sticky; bottom: calc(safe-b + 12px)`, so its containing block is the whole deck (summary, form and bar).
- **From 1024:** the deck is a grid of two columns with one row. The left cell (`.lc`, `grid-area: 1 / 1`) is a plain block holding the form pane and, after it, the bar (`margin-top: 12px; position: sticky; bottom: 0`). The bar's containing block is that cell, as tall as the form plus the bar.

**Never build this structure** (v1's, the suspected cause of "the submit action seems to be missing"): the bar as a grid item in a grid row of its own (v1: `grid-template-areas: "in rs" "bar rs"` with `.bar{grid-area: bar}` on desktop, and the third implicit row of a one-column grid on the phone). A grid item's containing block is its grid area, and a sticky box may not leave its containing block, so an engine that holds to the rule leaves the bar at the end of the form (v1: y 884 on a 720 or 900 px high desktop window, y 941 on a 390x844 phone, below the fold at every size the designer tried except 1920x1080). Chromium lets the box leave anyway, which is why the fault did not reproduce there (80 views in Chromium 156 and the same 80 in Chrome 158; designer). The owner saw the fault in "The Claude app's own viewer" (O296); the cause is not confirmed in that viewer, and the picture was only simulated (designer's notes).

**Check it where the fault was seen.** Besides Chromium, the build checks the bar's place at 390x844, 375x667, 1280x720 and 1440x900, at rest and scrolled to the end, on the form and on Edit inputs, in Safari (macOS, and iOS Safari on a phone or the simulator) and in an embedded web view (a `WKWebView`-based viewer). The primary is fully inside the window in each, or the build is not done. On iPhone and Android (native) the bar is a footer outside the scroll view (15), so the question does not arise there.

### 4.3 The soft keyboard (as drawn)

A soft keyboard covers the bottom of the window without resizing it (iOS, Android Chrome). The page reads the part of the window it covers from `visualViewport` (`innerHeight − visualViewport.height − visualViewport.offsetTop`, at least 0, rounded) into `--kb` on every `resize` and `scroll` of the visual viewport, and the scroller ends at the keyboard's top edge (`#scroll { bottom: var(--kb, 0px) }`). So the bar rides above the keyboard, and a focused field scrolls clear of the bar (the `scroll-margin` of 4.1; a scroll padding would also move the sticky bar, so the margin is on the fields). The designer simulated keyboards of 291 and 336 px at 390, 375 and 360 wide: the button stayed above the keyboard and the weight and notes fields stayed clear of the bar. No real keyboard and no iOS device were tried (open point 11). **Not built:** the web build reads no `visualViewport` and sets no `--kb`; the scroller's bottom inset is 0 (pull request 419). The bar's ride above a real keyboard is unverified. The keyboard types: weight, body fat, muscle mass and the tape fields `decimal`; heart rate and blood pressure `numeric`; all with `enterkeyhint="next"`; notes plain text. Enter in a field moves to the next visible field or the adherence stops; Enter in the last one submits.

## 5. Parts

### 5.1 The head: the way back, the title, earlier and later

- **Phone, the arrangement (owner, 2026-12-24, option A):** a grid of three columns, 44, the rest, and the earlier and later pair when it shows, 8 apart. The round back button spans both rows, the title is on the first row (24/26) and the who line (5.2) is under it, so the name lines up with the title. The form starts 28 higher than in the prototype. A long name wraps under the title, never under a button; one long word breaks (`overflow-wrap: anywhere`).
- **Phone:** the round back button first (44 × 44, round, far glass with the `g1` tint and no blur, edge or shadow: the help button's look, shared 9.41; the 20 px `left` arrow in `ink`), named "Back to {client's name}". Then the title "Check-in" (24/26, in the second column). Then, on the finished check-in only, a group "Other check-ins" with two round buttons of the same look holding `prev` and `next` (gap 4).
- **Desktop:** the title (48/52, shared 9.33), then the earlier and later pair 12 after it (`margin-top: 4px`). The way back is the back pill on the who line (5.2, shared 9.51), so the title stays at 248, 24 (designer's v1 choice 14).
- **Earlier and later:** named "Earlier check-in, {date}" and "Later check-in, {date}". At the end of the list a button is `aria-disabled="true"` at opacity .4 with a default cursor, named "No later check-in" (the file names the earliest one "Earlier check-ins are not in this prototype", which is the prototype's limit, not words for the build; open point 12). A press shows that check-in in place (7.6).

### 5.2 The who line

Under the title, beside the back button (phone, 12 above the deck) or under the title (desktop): flex, wrapping, items centred, gap `0 8px` (`0 12px` desktop), min-height 20 (44 desktop), 14/20 `ink-sky` (16/24 desktop). On the phone it starts with the client's name (650), then the state. On desktop the name is in the back pill (9.51), which starts the line, and the bold name is hidden.

| When                  | What shows                                                                                         |
| --------------------- | -------------------------------------------------------------------------------------------------- |
| The form, due         | `clock` and "Due Mon 7 Dec, 3 days overdue" in `over`, 650 (the state words, shared 9.22's `kind`) |
| The finished check-in | "Mon 7 Dec" then `check` and "Completed today" in `ink-2`, 650                                     |
| Edit inputs           | the same as the finished check-in                                                                  |
| An earlier check-in   | "Mon 30 Nov" then `check` and "Completed"                                                          |
| Skipped               | "Mon 7 Dec" then "Skipped" (no icon)                                                               |

The state's icon is 16 px, stroke 2.2, gap 6. A due check-in that is not overdue: not specified in the prototype (open point 12).

### 5.3 The last check-in (the summary pane)

The Tools results pane (shared 9.34) holding the check-in before this one, **not pinned** on the phone (`position: relative`), and the right column on desktop (`position: sticky; top: 0`, padding 24, the fold always open, no opener, nothing beside the hero). A `section` named by a hidden heading: "The check-in before", or "Where the goal began" on a client's first check-in.

| Piece                   | What it holds                                                                                                                                                                                         |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Hero label              | "Last check-in · Mon 30 Nov" on the form; "Before · Mon 30 Nov" on the finished check-in; "Goal began · Mon 2 Nov" on a first check-in (500 12/16 `ink-2`)                                            |
| Hero number             | the weight in the coach's unit, one decimal, with its unit ("83.1 kg"; 9.34's number type, 40/44 on desktop)                                                                                          |
| Line under it           | "{adherence in words} on plan" ("Most days on plan"); first check-in: "Starting weight. No check-in yet."                                                                                             |
| Beside it (phone ≥ 360) | "Goal" with the goal weight ("78.0 kg") and "Plan" with the plan's calories ("2,106 kcal"); a `dl`, labels 500 12/16 `ink-2`, values 650 14/20; fades out while the fold is open                      |
| Opener (phone)          | 9.34's round button, named "Show the trend, notes and targets" / "Hide the trend, notes and targets", `aria-expanded`, `aria-controls` the fold                                                       |
| The fold                | the mini trend (5.4); "Notes that week" and that week's notes (left out when there are none); "Targets now · plan v2" and the key-value rows Calories, Protein, Fat, Carbs, Planned pace, Goal weight |

- Fold headings (`fh`): 500 12/16 `ink-2`, margin `12px 0 2px`. Notes (`fn`): 14/20, padding-bottom 10, `text-wrap: pretty`, long words wrap anywhere. Rows: 9.34's (Account 5.11's key-value rows), with a `rule` line on top.
- "Planned pace" reads "−0.50 kg a week" (two decimals); the plan's figures are the plan's, printed as sent.
- Measured at 390x844 with the fold open: the pane 358 × 535, the fold 36, 181, 330 × 438. On a first check-in the fold has no trend and no notes.
- On the finished check-in the fold's trend gains the new weigh-in (5.4).

### 5.4 The mini trend

Shared 9.49. Here: the last five weigh-ins (four on an earlier check-in) and the planned path from the first of them at the goal's planned pace; on the finished check-in the new weigh-in is added as the drawn segment and dot. Under it the caption "Weigh-ins" and "Planned path" with their line samples. Named "Weight at the last {n} check-ins, from {first} to {last}, against the planned path". Measured 36, 191, 318 × 76 at 390 (in the fold), 872, 255, 312 × 76 at 1440.

**Ruled (O521): the mini trend becomes the shared chart.** It is drawn with shared 9.18, as every weight graph is: 112 tall in place of 76 (40 px label column, 22 px under the plot), the y axis with its ticks and grid, the x axis with a tick per weigh-in and thinned dates, the area, baseline, line and end dot, and the planned pace as the chart's dashed line. The caption "Weigh-ins" and "Planned path" stays. The summary pane grows by 36 px. Both ways are in [`../early-progress/prototype.html`](../early-progress/prototype.html) (the "states" tab, "Check-in trend"); 112 is approved (O528).

### 5.5 The form pane and its wells

The form panel (shared 9.10: mid glass `g2`, radius 28, padding 12, clipped, a grid with an 8 px gap, focusable by script and labelled by the title), with its resize rule for every change of what it holds. Wells: shared 4 and 9.27 (radius 16, `well` fill, padding `12px 16px`, desktop 16; heading 14 px icon, 12/16 500 `ink-2`, gap 6, 4 below). Each well is a `section` named by its heading.

| Well                  | Icon     | Holds                                                 |
| --------------------- | -------- | ----------------------------------------------------- |
| Weight                | `scale`  | the weight field and its helper (5.6)                 |
| Adherence (required)  | `target` | the value line, the stops, the ends, the helper (5.7) |
| Notes                 | `note`   | the multi-line well (5.8)                             |
| More, if you measured | `plus`   | the accordion of two sections (5.9)                   |

On Edit inputs the note well (9.50) comes first: "Re-running replaces this verdict. The plan isn't changed unless you apply again." (the S07 spec's sentence), with the 16 px `alert` in `over`. Measured 28, 217, 334 × 64 at 390.

Required marking: shared 9.11's red asterisk after "Today's weight" and after the "Adherence" heading (`margin-left: -3px` in the heading, so it sits 3 px after the word); the inputs say `aria-required="true"`.

### 5.6 Weight

- **The field:** the shared field well (9.11) with its unit in the label row (9.36): label "Today's weight" (shipped; "Weight" on Edit inputs), the asterisk, the unit "kg" or "lb" (spoken ", in kilograms" or ", in pounds"); placeholder "e.g. 84.2" (kg) or "e.g. 185.6" (lb); `inputmode="decimal"`, `enterkeyhint="next"`, `autocomplete="off"`. A comma is read as a decimal point.
- **The helper line** (`hlp`, under the well, margin-top 8, padding `0 16px`, 12/16 `ink-2`, min-height 16; its bold part 500 `ink`), one line that changes with the value, so nothing else moves:

| Value                                          | Line                                                                                                                                                             |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Empty                                          | "Last: **83.1 kg** on Mon 30 Nov." (first check-in: "Started at **85.0 kg** on Mon 2 Nov.")                                                                      |
| A valid weight                                 | "**−0.6 kg** since Mon 30 Nov" (first check-in: "since the start, Mon 2 Nov"); "**No change** since …" at 0.0; the figure rolls (10.4) as it changes             |
| Unusual (more than 5% of the last weight away) | the warning: 500 14/20 in `over`, the 16 px `alert` (stroke 2.2, 2 px down), gap 6: "**−45.0 kg** since Mon 30 Nov. Check the number." It warns and never blocks |
| Invalid (on submit)                            | shared 9.11's error line (500 14/20 `flag`, 16 px `warn`) and the red edge on the well                                                                           |

- **The 5% threshold is the designer's own number** (v1 choice 12), not a rule from the engine or the shipped code: open point 1, ruled "Keep 5% (Recommended)" (O316); built as `UNUSUAL_WEIGHT_SHARE`.
- **"since Mon 30 Nov", not "in 7 days"** (designer's v1 choice 11): the server stamps a check-in's weight on the due date, so on a late check-in "in 7 days" would be untrue.
- The change is the difference of two weights in the coach's unit, rounded to one decimal, worked out on the device (the one figure the UI computes; rule 2).
- **Errors:**

| Case                                     | Sentence                                                                                                              |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Empty                                    | "Enter today's weight"                                                                                                |
| Not a number, or not above 0             | "Enter a valid weight" (shipped)                                                                                      |
| Outside 20 to 400 kg (the API's range)   | "Enter a weight between 20 and 400 kg" (lb: "between 45 and 881 lb", computed: the range converted, rounded inward)   |
| More than one decimal, in the unit typed | "Enter a weight with one decimal at most"; "82.50" counts as 82.5 (O699, ruled 2026-12-25: "Field takes one decimal") |

- Measured at 390x844: helper 44, 317, 302 × 16 empty; 24 tall with an error; 40 tall with the unusual-weight warning (two lines; the well grows to 148).

### 5.7 Adherence

Shared 9.45 (the adherence stops). Here:

- **Value line** (`vl`, 4 below the heading, 500 16/20, `text-wrap: pretty`): while nothing is chosen, "How closely did Sana follow the plan this week?" in 400 `ink-2` (two lines at 390, 40 tall); once chosen, the word ("Most days"), which rolls (10.4) when it changes.
- **The five stops**, left to right: "Off plan", "A few days", "About half", "Most days", "Every day" (the S07 spec's words), mapping to the engine's 1 to 5 (`adherence.ts`, A8). Nothing is chosen at first: a required answer must not arrive pre-filled (designer's v1 choice 4, ruled O295: "Five stops in words").
- **Last week's mark:** the 2 × 6 tick under the rail at last week's stop (none on a first check-in).
- **Ends:** "Off plan" and "Every day" (12/16 `ink-2`).
- **Helper:** "Last week: **Most days**." (first check-in: "How closely the client followed the plan this week."). Error: "Choose the week's adherence" (the server's sentence's second half), with the red edge on the well (not on the rail).
- A `radiogroup` labelled by the heading, `aria-required`, described by the helper; each stop a `radio` named by its word, `aria-checked`; one stop in the tab order (the chosen one, else the first).
- Measured at 390x844: the stops 44, 431, 302 × 44; the rail 66, 450, 258 × 6; the stops 64.5 apart (computed).

### 5.8 Notes

The multi-line well (shared 9.46): label "Notes for this week" (no asterisk), placeholder "Sleep, stress, travel, injuries…" (shipped), at most 2,000 characters (`maxlength`, the column's limit). From 1,800 characters a helper counts: "1,800 of 2,000 characters" (12/16 `ink-2`); below that the helper takes no room. Measured 44, 571, 302 × 104 at 390.

### 5.9 More, if you measured

The accordion (shared 9.40, one open at a time, none open at first) inside the well, two sections. The optional readings go in the check-in because the API takes them already and the engine reads blood pressure and heart rate for its red flags, which the shipped form never sends (designer's v1 choice 5).

| Section                  | Small line                           | Fields                                                                                                                                                                                                       |
| ------------------------ | ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Heart and blood pressure | "Resting heart rate, blood pressure" | "Resting heart rate" (bpm); under the label "Blood pressure" (500 12/16 `ink-2`, margin `14px 0 6px`) a group of "Systolic" and "Diastolic" (mmHg); then the helper "The engine checks these for red flags." |
| Body measurements        | "Muscle mass, waist, hip, chest"     | "Muscle mass" (kg or lb), "Waist", "Hip", "Chest" (cm or in); then the row "Body fat, estimated" (task-sheets doc 5.6; O481, 2026-12-23, replaces the typed "Body fat" field the prototype draws)            |

- Each field is the field well with the unit in its label row (9.36), its unit spoken in words; the placeholder is the last reading ("Last 62") where one exists (API change only, rule 3; empty until it ships), else empty. The section headers carry no icon. The fields wrap (3.5). The body's padding: `2px 0 14px`.
- **Ranges** (the API's): resting heart rate 25 to 220 bpm, whole numbers; systolic 60 to 260 and diastolic 30 to 180 mmHg, whole numbers; muscle mass 5 to 120 kg; waist, hip and chest 30 to 220 cm. In lb or inches the range is converted and rounded inward.
- **Errors** (under each field, 9.11): "Enter a number"; "Enter a whole number"; "Enter {low} to {high} {unit}" ("Enter 25 to 220 bpm"); one blood pressure number without the other: "Enter both blood pressure numbers" on the empty one. Editing either blood pressure field withdraws both errors.
- A submit with a failing optional field opens that field's section when weight and adherence are both fine, or when no section is open.

### 5.10 The action bar

Shared 9.44. Here: "Cancel" (the page quiet button, 9.27) and the primary (9.2's `a-go` with its trailing `right` arrow): "Get verdict" on the form, "Save and re-run" on Edit inputs. Phone: both 48 tall, radius 18, the primary taking the rest of the width; desktop: both 56 tall, Cancel padding `0 28px`, the primary 300 wide at the right (3.6). The bar leaves when the verdict arrives and comes back with Edit inputs (7.4, 7.7).

### 5.11 The primary while it waits

Shared 9.14 on the bar's primary: the label rolls to "Analyzing…" (form) or "Re-running…" (Edit inputs; both shipped), the arrow fades, the band crosses every 1,100 ms; `aria-busy="true"`; the form takes no input while it waits (`inert`), and a second press does nothing. Announced: "Analyzing." or "Re-running." On success the check draws, then the verdict replaces the form (7.4). Haptics: 7.11.

#### 5.11.1 The confirmation before saving (ruled 2026-12-24)

Where a value comes from: the words and rules are the owner's approval of [`confirm/prototype.html`](confirm/prototype.html) (12); the boxes are measured in that file in headless Chromium at 390x844 and 1440x900; everything about the sheet itself (glass, radius, padding, type, scrim, motion) is shared 9.6 and is not restated.

A press on the bar's primary ("Get verdict" or "Save and re-run") with a form that passes validation (5.6 to 5.9) opens the shared sheet (9.6) instead of saving. A form with problems shows its problems first (state 4) and no sheet.

| State                               | Title                       | Line under it (the sheet's hint)                                                                                 | Primary           | Focus starts on |
| ----------------------------------- | --------------------------- | ---------------------------------------------------------------------------------------------------------------- | ----------------- | --------------- |
| The form, a usual weight            | "Save 82.5 kg for Sana?"    | "**−0.6 kg** since Mon 30 Nov. The verdict and the next plan use this weight."                                   | "Get verdict"     | the primary     |
| The form, no change                 | "Save 83.1 kg for Sana?"    | "**No change** since Mon 30 Nov. The verdict and the next plan use this weight."                                 | "Get verdict"     | the primary     |
| The form, first weigh-in            | "Save 84.4 kg for Sana?"    | "**−0.6 kg** since the start, Mon 2 Nov. The verdict and the next plan use this weight."                         | "Get verdict"     | the primary     |
| The form, an unusual weight (5.6)   | "Save 38.1 kg for Sana?"    | "The verdict and the next plan use this weight.", then the amber note below                                      | "Get verdict"     | "Check again"   |
| Edit inputs, the weight changed     | "Save 82.9 kg for Sana?"    | "It was **82.5 kg**. Re-running replaces this verdict. The plan isn't changed unless you apply again."           | "Save and re-run" | the primary     |
| Edit inputs, the weight not changed | "Save and re-run for Sana?" | "The weight stays **82.5 kg**. Re-running replaces this verdict. The plan isn't changed unless you apply again." | "Save and re-run" | the primary     |

- **The last row** was drawn after the owner's first answers and confirmed on its own the same day: "As drawn (Recommended)" (12). A new check-in with the same weight as last week is not this row: it is "The form, no change", and it is saved like any other.
- **The words.** The title holds the typed weight in the coach's unit, with exactly one decimal ("82.0 kg"; the field takes no more, 5.6, O699), and the client's first name (ruled: "First name (Recommended)"). The change is 5.6's figure and words ("since Mon 30 Nov"; a first weigh-in: "since the start, Mon 2 Nov", measured against the starting weight); the bold part is 650. The quiet button is "Check again" in every state. "Re-running replaces this verdict. The plan isn't changed unless you apply again." is 5.5's sentence.
- **An unusual weight never asks twice.** The 5% rule of 5.6 (`UNUSUAL_WEIGHT_SHARE`) changes this one sheet and adds no second one: the change leaves the hint and moves into a note well (shared 9.50, as 5.5's: radius 16, `well` fill, padding `12px 16px`, the 16 px `alert` in `over`, 14/20), 16 below the hint: "**−45.0 kg** since Mon 30 Nov. That is more than 5% away from the last weight." Focus starts on "Check again", so Enter does not save by habit. The warning under the field (5.6) stays as it is.
- **The weight stays.** On Edit inputs a weight that still reads as it opened is not sent, and the server keeps the one it holds (82.54 opens as 82.5 and stays 82.54; a weight a colleague saved meanwhile stays too).
- **When it asks.** On the form: every time. On Edit inputs: every time (ruled: "Always"), also when only the notes or the adherence changed. After a failed save (5.12), "Try again" sends the same answers without asking again; once any answer changes it asks again.
- **After a save that failed and was left (O746).** The form holds what was typed, in the unit it was typed in; once the coach's units have changed, nothing is put back. "Edit inputs" holds only what the coach changed, on top of the stored answers.
- **The buttons.** "Check again" (the sheet's quiet button) closes the sheet and puts focus in the weight field with its text selected, scrolled to the middle. The primary closes the sheet, returns focus to the bar's primary and starts the save (5.11, 7.4). Escape and the scrim close the sheet and return focus to the bar's primary. Nothing typed is lost in any case.
- **Role.** `alertdialog`, `aria-modal`, labelled by the title and described by the hint (9.1). On an unusual weight the note describes it too, so a screen reader also reads the warning aloud (ruled 2026-12-24: "Yes (Recommended)"). The page behind is `inert`; Tab stays in the sheet (8.2).
- **The first half second.** For 500 ms after the sheet opens, its primary and the area outside the sheet ignore a press, so a quick double tap on the bar's primary doesn't save before the question is read (ruled 2026-12-24: "Yes, half a second (Recommended)"). A press counts by when it began, not when it ended. The key that opened the sheet doesn't save, however long it is held. "Check again" and Escape work at once. Nothing looks different, and reduced motion keeps the same 500 ms.
- **Measured.** 390x844: the sheet 8, 640, 374 × 196; with the note, in the build, 8, 580, 374 × 256 (the note fits on two lines); "Check again" 119 × 52, the primary 199 × 52. 1440x900: the side panel 1044, 24, 372 × 852 (24 from the top, the right and the bottom, as 5.22's), the buttons pinned to its foot, 119 × 52 and 181 × 52. From 1024 to 1279 the build follows the shared design: the panel is 300 wide (the prototype draws 372). A long first name wraps the title; the sheet grows.
- **Reduced motion, haptics, sound:** 7.8 and 7.10; no haptic and no sound on the sheet.
- **Data:** the typed weight, the last weight and its date, the client's first name and, on Edit inputs, the saved weight. The form already holds all of them; no API or database change (10.1).
- **Native:** the same sheet (shared 9.6's native form); nothing here is web only.
- **Prototype notes.** In `confirm/prototype.html` the "proto" panel has a "Show:" button per state and switches for the two rulings; it opens with the ruled values ("always", "first name"). The other values of those switches are not the design.

### 5.12 A save that failed

The alert well (shared 9.50) at the end of the form pane, under "More, if you measured": a 16 px `warn`, the title in `flag` 500 and the sentence in `ink` 400 under it. The primary's label rolls to "Try again"; editing any field rolls it back to its own words. Focus goes to the primary; an alert region reads the title and the sentence. Nothing typed is lost. "Try again" sends the same answers without the confirmation; once an answer changes, the next press asks again (5.11.1).

| Case                                                                                      | Title                                                        | Sentence                                                                                                                                                           |
| ----------------------------------------------------------------------------------------- | ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| No answer after sending: the connection dropped, the time ran out, or a 502 or 504 (O577) | "The server didn't answer."                                  | "The check-in may be saved."                                                                                                                                       |
| Any other 5xx (O587)                                                                      | "Something went wrong on the server."                        | "The check-in may be saved."                                                                                                                                       |
| The server refused it (422)                                                               | "Check-in cannot be completed" (shipped, the server's title) | "There is no due check-in or active goal for this client. Everything you entered is still here."                                                                   |
| Already completed (O543)                                                                  | "This check-in was already completed."                       | "Open it to see the verdict.", with "Open the check-in". Shown only when the saved one holds other numbers than those just entered; the same numbers show as saved |
| Offline when pressed                                                                      | "You're offline."                                            | "Nothing was lost. Try again when you are back online."                                                                                                            |

Once a save may be saved, its words stay until a save works or an answer in the form changes, also when the next try is refused or pressed offline (O587). A 422 still shows its own words, and the next refusal or offline press after it says again that the check-in may be saved.

A refused re-run on Edit inputs: the server's title there is "Check-in cannot be updated" (shipped, `apps/api/src/routes/check-ins.ts:174`); the file shows the "completed" pair in both modes (open point 5). Measured: the alert 28, 661, 334 × 84 at 390 (after it scrolled clear of the bar); 260, 799, 560 × 64 at 1440.

### 5.13 The finished check-in: the strip and the plate

**The source for verdict words (O403, "Check-in doc words").** The strip's words in the table in 5.14, the next section ("On track", "Adjust targets", "Adherence first", "Plateau", "Red flag", "Not enough data yet", "Skipped") are the words wherever a verdict is named, the client page's Progress record included (client page doc 5.10). Adherence is named by the five stops' words (5.7), which are the formatter's. No word in this doc changes.

The verdict replaces the form in the same pane (rule 1) and the address becomes `/check-ins/{id}` (replace), so a reload keeps it (S07 bug 23).

- **The strip** (`strip`): flex, items centred, min-height 44, padding `0 4px 0 8px` (`0 8px 0 12px` desktop), 14/20: the state in words (the `kind` of shared 9.22: a 16 px icon, stroke 2.2, gap 6, 650, in the state's colour), which pops once when the verdict arrives (7.4).
- **The plate:** shared 9.47 (the next-steps plate's milk glass, the title, the reason, the action row). The title is focusable by script (`tabindex="-1"`) with no focus ring, and takes focus when the verdict arrives.
- **The action row, as built 2026-12-29:** two buttons share a row only when each label fits with 8 px beside it (the primary is at least 150 wide, 220 on desktop); else they stand under each other at the full width, with the same edges. The row keeps the "Apply and draft plan v{n}" size while the button waits or says "Try again". A label wider than the row ends in an ellipsis on the plain buttons ("Next: {client}", "Back to {first}"), not on the Apply button.
- **The sentence is split** (designer's v1 choice 7): the state in colour in the strip, the instruction as the plate's title; S07's full sentences ("On track. Keep the current plan.") said the state twice.

### 5.14 The six verdicts, and a skipped check-in

Every figure in **bold** below is the server's, from the field named (rule 2); the words around it are the UI's, written from `reasonData` (F7.8, `packages/core/src/nutrition/adaptive.ts` `VerdictReason`). Rates read "{n} kg a week" with two decimals, "Losing" for a loss and "Gaining" for a gain.

| Verdict           | Strip (icon, colour)                     | Title                                                                                                  | Body                                                                                                                                             | Action row                                                                                  |
| ----------------- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------- |
| HOLD              | "On track" (`check`, `ink-2`)            | "Keep the current plan."                                                                               | "Losing **0.52 kg a week** against a planned 0.50 kg a week." (`ON_TRACK`: `actualKgPerWeek`, `expectedKgPerWeek`)                               | primary "Done" with the `check` icon in place of the arrow                                  |
| ADJUST_TARGETS    | "Adjust targets" (`target`, `over`)      | "Lower calories by **148** kcal a day." or "Raise calories by **{n}** kcal a day." (`deltaKcalPerDay`) | the rate sentence, plus " The change was held inside the safe range." when `clampedBySafety`; the pace bars (5.15); the four target rows (5.16)  | primary "Apply and draft plan v3" (the next version) and quiet "Keep current plan"          |
| ADHERENCE_FOCUS   | "Adherence first" (`alert`, `over`)      | "Focus on adherence, not targets."                                                                     | "Off track, but adherence has averaged **2.7 of 5**. Changing targets a client isn't following helps nobody." (`LOW_ADHERENCE`: `meanAdherence`) | primary "Done"; then the message well (5.17)                                                |
| PLATEAU_PROTOCOL  | "Plateau" (`alert`, `over`)              | "Consider a diet break."                                                                               | "The trend moved **0.1 kg in 21 days** with adherence at 4.3 of 5." (`PLATEAU`: `trendChangeKg`, `spanDays`, `meanAdherence`)                    | primary "Done"; then the message well                                                       |
| REFER_REVIEW      | "Red flag" (`flag`, `flag`)              | "Review before continuing."                                                                            | the flag rows (5.14.1), then the red flag paragraph (5.14.1)                                                                                     | primary "Done"; no apply is offered                                                         |
| INSUFFICIENT_DATA | "Not enough data yet" (`clock`, `ink-2`) | "Need **4** weigh-ins over **20** days." (`minWeighIns`, `minSpanDays`)                                | "There are **3 over 7 days**. Log a weigh-in between check-ins and the verdict will follow." (`NOT_ENOUGH_WEIGH_INS`: `weighIns`, `spanDays`)    | primary "Log vitals" and quiet "Done"                                                       |
| Skipped           | "Skipped" (no icon, `ink-2`)             | "This check-in was skipped."                                                                           | "No weight or adherence was recorded for the week of Mon 7 Dec."                                                                                 | primary "Back to Sana" (the client's first name); no "What was entered", no "Next check-in" |

INSUFFICIENT_DATA has a second reason, `TOO_EARLY_TO_TELL` (O516): there are enough weigh-ins, but the range (`lowKgPerWeek`, `highKgPerWeek`) holds both the planned pace (`expectedKgPerWeek`) and no change. Its words are in 5.14.3 (O516, O546).

The file's demo body for PLATEAU_PROTOCOL bolds only "0.1 kg in 21 days"; the adherence figure is printed as sent too. **As built (pull request 403 and its fix round 1):** the engine sends `spanDays` as a fraction (20.93) and averages with two decimals; days are printed whole and floored, so a span never reads past a threshold (20.93 reads "20 days"; 13.6 days against a minimum of 14 reads "5 over 13 days"), and averages one decimal ("4.3 of 5"). Weights are plain decimals: digits with an optional `.` or `,` fraction ("5e1", "0x32", "+80" are refused). The title words "Focus on adherence, not targets." keep the shipped title's words (`verdict-copy.ts`).

#### 5.14.1 The red flag, in the shipped words

- **Flag rows** (`flags`: a list, gap 4, margin-top 8; each row flex, gap 8, 650 16/24, the 18 px `flag` icon, stroke 2.2, 3 px down), one per flag in `engine_output.flags`, in the shipped words (`packages/app/src/features/home/today-queue.ts:96-99`): `BP_CRISIS` "Very high blood pressure", `BP_ELEVATED_WITH_MEDICAL` "Raised blood pressure", `RHR_SPIKE` "A jump in resting heart rate", `RAPID_LOSS` "Rapid weight loss".
- **The paragraph**, as the shipped form page has it (`index.tsx:173-174`): "Automatic adjustments are paused. Review the client (and involve a physician where appropriate) before changing anything. This is not medical advice." The shipped finished-check-in page has a shorter version without the brackets (`detail.tsx:260-262`: "Automatic adjustments are paused. Review the client before changing anything. This is not medical advice."). The file draws the first on both; which one the build keeps on both pages is open point 4. **Ruled (O316, "Without the clause"):** both pages say the shipped finished-page sentence, "Automatic adjustments are paused. Review the client before changing anything. This is not medical advice."
- The line under the plate (5.18) adds that the client is on Today as a red flag and that a notice is in the Inbox.

#### 5.14.2 Started from Today (the batch)

With a valid `next` list from Today (S07 spec, Batch), on a verdict whose row is "Done" (HOLD, ADHERENCE_FOCUS, PLATEAU_PROTOCOL, REFER_REVIEW, INSUFFICIENT_DATA): the primary becomes "Next: {next client's full name}" with the arrow, a quiet "Done" sits after it, and under the row "2 of 5 done" (`pg`: 500 12/16, centred, margin-top 8). Measured at 390x844: "Next: Hafsa Yaseen" 44, 385, 187.2 × 46 and "Done" 239.2, 385, 106.8 × 46. "Next" opens the next client's check-in in place (7.6) and announces "Next: {name}". The S07 spec's "(105 d overdue)" after the name is not drawn (14.1). On INSUFFICIENT_DATA started from Today the file draws "Log vitals" and "Next: …" both as primaries, which O292's one primary per screen does not allow (open point 18).

#### 5.14.3 Weight progress in three steps (O507, O516, O521)

Approved 2026-12-23 from [`../early-progress/prototype.html`](../early-progress/prototype.html) (the "states" tab picks each state). This section replaces the HOLD, ADJUST_TARGETS and INSUFFICIENT_DATA rows of the table in 5.14 where they differ, and adds to REFER_REVIEW. Nothing else in 5.13 to 5.18 changes: the plate, the buttons, the line under it.

**The steps** (`packages/core/src/nutrition/adaptive.ts`): the change from 2 weigh-ins; the pace with its range, and the rapid loss flag, from 3 weigh-ins over 13 days; advice on calories from 4 weigh-ins over 20 days. The verdict carries `progress.change` (kg, days) and `progress.pace` (kg a week, low, high).

**The words** (the same on Plan, Plan doc 5.11.1). The UI writes them from the figures; figures are the server's.

| Fact    | Words                                                                                                                                                                                                                                                                                                                                                                                              |
| ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Change  | "{0.8} kg down in {7} days", "{0.4} kg up in {7} days", "No change in {7} days". One decimal, days to the nearest whole day (20.95 is "in 21 days"). On a card that also counts days ("There are {2} over {6} days"), the change and the count both round down, so they agree (6.95 is "in 6 days"); that is every card of steps 1 and 2 except losing too fast. One day is "1 day" in both (O555) |
| Pace    | "Losing about **{0.5} kg a week**", "Gaining about **{0.3} kg a week**", "Holding steady" under 0.05. **One decimal** (two would look exact); only the figure is 650                                                                                                                                                                                                                               |
| Range   | ", between {0.1} and {0.9}." when both ends are on one side; ", between {0.5} kg down and {0.1} kg up." when it crosses no change; ", between no change and {0.5} kg down." (or "up") when one end rounds to 0.0; left out when the pace and both ends round to 0.0, so "Holding steady." stands alone (O555). One decimal, plain weight                                                           |
| Step 2  | " Early estimate." after the range                                                                                                                                                                                                                                                                                                                                                                 |
| Planned | "Planned: {0.50} kg a week down", "Planned: {0.25} kg a week up", "Planned: hold weight". Two decimals                                                                                                                                                                                                                                                                                             |

**Where the range sits.** After the estimate, in the same sentence, never in the title, never 650, never on a bar. The planned pace is on the small line under it. The small line is a `vr` paragraph at 14/20 in `ink-2`, 6 above.

| State                                                                    | Strip (icon, colour)                          | Title                                                  | Body                                                                                                                                                                                                  | Action row           |
| ------------------------------------------------------------------------ | --------------------------------------------- | ------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------- |
| One weigh-in                                                             | "Not enough data yet" (`clock`, `ink-2`)      | "One recent weigh-in."                                 | "The change shows after one more."                                                                                                                                                                    | "Log vitals", "Done" |
| Weigh-ins less than a day apart                                          | "Not enough data yet"                         | "Weigh-ins less than a day apart."                     | "The change shows once they are a day apart." Never "in 0 days"                                                                                                                                       | "Log vitals", "Done" |
| The last two weigh-ins more than 22 days apart                           | "Not enough data yet"                         | "No recent weigh-ins to compare."                      | "The weigh-in before this one was **{30} days ago**. The change shows from the next weigh-in."                                                                                                        | "Log vitals", "Done" |
| Step 1: the change                                                       | **"Early progress"** (`clock`, `ink-2`; O521) | "{0.8 kg down in 7 days}."                             | "The weekly pace shows from 3 weigh-ins over 13 days. There are **{2} over {7} days**."                                                                                                               | "Log vitals", "Done" |
| Step 2: the early pace                                                   | **"Early progress"**                          | "{1.1 kg down in 14 days}."                            | "Losing about **0.5 kg a week**, between 0.1 and 0.9. Early estimate." Small: "Planned: 0.50 kg a week down. Advice on calories comes from 4 weigh-ins over 20 days. There are {3} over {14} days."   | "Log vitals", "Done" |
| Step 2: losing too fast (REFER_REVIEW, `RAPID_LOSS`)                     | "Red flag"                                    | "Review before continuing."                            | The flag row "Rapid weight loss"; the pace sentence with "Early estimate."; small: the change and the planned pace; then the ruled paragraph (5.14.1)                                                 | "Done"               |
| Step 3: on track (HOLD)                                                  | "On track"                                    | "Keep the current plan."                               | "Losing about **0.5 kg a week**, between 0.2 and 0.8." Small: "Planned: 0.50 kg a week down. {1.6 kg down in 21 days}."                                                                               | "Done"               |
| Too early to tell (O516): the range holds the planned pace and no change | **"Too early to tell"** (`clock`, `ink-2`)    | "{0.6 kg down in 21 days}."                            | The pace sentence. Small: "Planned: 0.25 kg a week down. That can’t be told from no change yet, so there is no advice on calories. Weighing in more often makes it clear sooner." No date is promised | "Log vitals", "Done" |
| Step 3: advice (ADJUST_TARGETS)                                          | "Adjust targets"                              | "Lower calories by **{148}** kcal a day." (or "Raise") | The pace sentence; small: the planned pace and the change; the pace bars with "Planned" and **"Estimate"** (was "Actual"), the second figure "about −0.2 kg a week"; the target rows (5.16)           | as 5.14              |

- Gaining and holding use the same sentences with "up", "Gaining" and "Planned: hold weight".
- "Early progress" and "Too early to tell" are new strip words; the client page's record uses them for those check-ins too (5.13's rule).
- Weights go through the coach's unit, as everywhere.
- **Data.** `progress.change`, `progress.pace` (pull request 654). The engine already sends `TOO_EARLY_TO_TELL` (O516); only the long gap is still missing and must come from the engine, not be worked out on the screen (open point 20). Until the engine sends the long gap, that check-in says "One recent weigh-in."
- **Ruled later (O546, 2026-12-24).** "Weighing in more often makes it clear sooner." replaces "5 or 6 of them", which a client who weighs in weekly may never reach. "One recent weigh-in." and "less than a day apart" say what the engine counts: the last three weeks, and hours. The figures are rounded once, by one helper, for the sentence and for the pace bar.
- **Motion.** None new: the verdict arrives as 7.4 has it; the words are in place when it does.
- Not pictured: "Raise calories", and advice for a gaining goal.

### 5.15 The pace bars

Shared 9.48. Here, on ADJUST_TARGETS: "Planned" with the planned rate ("−0.50 kg a week", `expectedWeeklyDeltaKg`) at full length, "Actual" with the actual rate ("−0.21 kg a week", `actualWeeklyDeltaKg`) at `min(1, |actual ÷ planned|)` of it. Both figures are the server's; the length is a drawing ratio. Named "Planned {rate}, actual {rate}". Measured 44, 411, 302 × 48 at 390; 280, 298, 520 × 48 at 1440.

### 5.16 The new targets, Apply and the diff

- **Target rows** (on ADJUST_TARGETS): the key-value rows (margin-top 12, a `rule` line on top; names `ink`, values 650, no wrap): Calories, Protein, Fat, Carbs, each "{now} → {new} {unit}" where they differ (the old figure 400 with " →" after it and 6 px before the new) and the one figure where they do not: "2,106 → 1,958 kcal", "165 g". The plan's figures are the published plan's `targets`; the new ones are `engine_output.newTargets`.
- **Apply:** the primary waits (9.14) with "Re-solving plan…" (shipped), announced "Re-solving the plan."; on success the check draws and, 520 ms later, the plate takes its new contents and fades from .4 to 1 over 240 ms (7.5): the title stays; under the target rows "**Draft plan v3 is ready.** It is not published." (`vr`), then the diff (`diff`: a list, margin-top 10, a `rule` line on top and under each row; rows padding `8px 0`, 14/20, bold 650), one row per line of the apply route's `diff` ("Rice, lunch: **180 g → 140 g** on 7 days" in the file's demo); the row becomes primary "Open draft v3" (to the new draft in the plan editor, S06, with the diff open, screens README hand-offs) and quiet "Done". Focus goes to "Open draft v3"; announced "Draft plan v3 is ready."
- **Apply failed:** the primary's label becomes "Try again", and above the row a line (`err`: flex, gap 6, margin-top 10, 500 14/20 `flag`, 16 px `warn`) in an alert region: "Monthly plan generation quota exceeded. The verdict is saved and the plan is unchanged." (quota, the server's first sentence shipped) or "Adjustment generation failed. The verdict is saved and the plan is unchanged." (other; the server's first sentence shipped). No answer, a 502 or a 504 (O577): "The server didn't answer. A new draft may be ready. Look at the plan before you try again.", and the client's plans load again. Any other 5xx (O587) starts with "Something went wrong on the server." instead. These words stay when the next try is refused. Pressing again clears the line.
- **A reason is needed:** for a client under 16, pregnant or with a medical restriction the server refuses Apply, and the plan page's reason sheet opens (Plan design, "A reason is needed"): "This client needs your override" / "A new draft is not started by itself for a client with a medical restriction. Your reason is kept in the audit log.", with "Cancel" and "Override and build" (O860). No error line shows. Cancel closes it with the check-in as it was and focus on Apply. After a failed try, "Try again" sends the same reason, unless the coach opened "Edit inputs", another check-in or another page in between: then it asks again. Other clients never see it.
- "Keep current plan" leaves the page the way Done does (5.21).

### 5.17 A message for the client

On ADHERENCE_FOCUS and PLATEAU_PROTOCOL, for the check-in just done (not an earlier one), a well under the plate: heading `chat` and "A message for Sana"; the message (`engine_output.narrative.clientSummary`, printed as sent; 14/20, padding `2px 0 10px`, `text-wrap: pretty`); then a row (padding-top 2) of two quiet buttons: "Copy message" (`copy` icon) and "Open WhatsApp" (`right` icon). Copy puts the message on the clipboard, rolls its label to "Copied" for 1,600 ms and announces "Message copied."; "Open WhatsApp" opens the message in WhatsApp for the coach to send (S07 spec). Where the client's phone number comes from is not verified (open point 7). A copy that fails: not specified in the prototype (open point 8). Measured 28, 507, 334 × 202 at 390.

### 5.18 What happens next

A line under the plate (`after`: flex, gap 8, padding `4px 12px`, 14/20 `ink-2`, a 16 px `clock`, 2 px down; its bold part 500 `ink`): "Next check-in **Mon 14 Dec**." (the next `DUE` row the server inserts), plus on REFER_REVIEW " Sana is on Today as a red flag, and a notice is in the Inbox." and on ADJUST_TARGETS and ADHERENCE_FOCUS " Sana is marked off track, and a notice is in the Inbox." (`client_attention`, `notifications`, written by `completeCheckIn`). Not shown on an earlier check-in or a skipped one. When a notice was written the dock's Inbox count rises (7.4).

### 5.19 What was entered

A well: a heading row (flex, space between, gap 12, margin `-6px -8px 0 0`, desktop `-8px -8px 0 0`) with `doc` and "What was entered" and a text button "Edit inputs" (`tb`: min-height 44, padding `0 8px`, radius 12, 650 14/20 `ink`, underlined 1 px at offset 4; it differs from 9.27's "Edit", open point 14). Then key-value rows:

| Row                            | Value                                                                                                      |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------- |
| Weight                         | "82.5 kg", and under it (12/16 `ink-2`) "−0.6 kg since Mon 30 Nov" or "No change since …"                  |
| Adherence                      | the word ("Most days")                                                                                     |
| Resting heart rate             | "64 bpm" (only when entered)                                                                               |
| Blood pressure                 | "122/80 mmHg" (only when entered)                                                                          |
| Muscle mass, Waist, Hip, Chest | "31.2 kg", "91.0 cm" (only when entered; one decimal). A body fat typed before O481 keeps its row, "27.4%" |
| Notes                          | the notes as typed (400, left, line breaks kept, under the name), or "No notes"                            |

The optional rows on a later visit need the API change of rule 3 (until then only weight, adherence and notes return). As built (pull request 403): the API returns the readings and the form shows them on Edit inputs; this well still shows the optional rows only right after a save. Measured at 390: the heading row at y 821, "Edit inputs" 265.7, 821, 88.3 × 44 (ADJUST_TARGETS).

### 5.20 Edit inputs

"Edit inputs" brings the form back in place (7.6) with the note well's warning first (5.5), the saved values filled in, "Weight" as the field's label, and the bar with "Save and re-run", which always asks first (5.11.1). Focus goes to the weight field 160 ms after. Cancel on an unchanged form goes back to the finished check-in; on a changed one it asks first (5.22). On the phone the dock leaves again.

**An edit that leaves the weight as it was doesn't change the client's current weight** (O655, "Yes, stay at 80 (Recommended)"). A check-in has 90 kg and a later weigh-in for the same day corrected it to 80 kg: after an edit of only the note, the current weight stays 80. An edit that changes the weight counts as saved now.

### 5.21 Where the actions lead

Done, "Keep current plan" and the back button: to Today when the check-in was started from Today (`from=today`, O162, O169), else to the client's page (S04). Cancel on the form: the same places, asking first when something was typed (5.22). "Open draft v3": the plan editor (S06). "Log vitals": the vitals form (S09). "Open WhatsApp": WhatsApp. The file shows stand-ins for all of them (not the design).

### 5.22 Leaving with unsaved input

A press on the back button, Cancel or a dock item while the form or Edit inputs holds input different from what it opened with opens the shared sheet (9.6) instead of leaving:

| Mode        | Title                    | Hint                                                               | Buttons                                                                                                       |
| ----------- | ------------------------ | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------- |
| The form    | "Discard this check-in?" | "The weight, adherence and notes you entered have not been saved." | "Keep editing" (quiet), "Discard check-in" (the sheet's primary look in the file; built in quiet glass, O316) |
| Edit inputs | "Discard your changes?"  | "The saved check-in and its verdict stay as they are."             | "Keep editing", "Discard changes" (quiet glass, O316)                                                         |

Focus goes to "Keep editing". Escape, the scrim or "Keep editing" close it and return focus to the control that opened it. A reload or closing the tab with unsaved input uses the browser's own prompt (`beforeunload`). No draft is kept on the device (designer's v1 choice 8: it would leave health readings in the browser's storage). The sheet's buttons: 52 tall, radius 16, side by side, 24 below the hint (desktop: pinned to the sheet's foot). The destructive "Discard" button takes the solid lens look here as in the file, which O292 reserves from destructive confirms (open point 15). Measured: the sheet 8, 640, 374 × 196 at 390; 1044, 24, 372 × 952 at 1440.

Leaving while the save waits is as O532: Cancel and the back button are off and faded; a dock or sidebar press waits for the answer (saved, it goes there; not saved, the page stays); nothing asks.

### 5.23 The dock and the sidebar

On the phone and tablet the shared five-item dock (9.3) is hidden while the form or Edit inputs is open ("Hide the dock on the form", O295) and `inert`; it returns with the verdict. On desktop the sidebar (9.33) always stays, with Clients current (`aria-current="page"`) and the Inbox count. Dark content passing under the phone dock on the finished page shows through its glass at the owner's values (O286; the designer measured the dock's labels at 1.46:1 light and 1.67:1 dark over the dark "Open draft v3" button).

## 6. States

| #   | State                                     | What shows                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| --- | ----------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Loading (form or finished)                | The real layout with every block breathing in its own box (shared 9.8): the hero's label, number and line, Goal and Plan, the fold's blocks, the field wells (radius 16), the stops (radius 22), the value line, the ends, the helpers, the accordion, the bar's two buttons, the strip, the plate's lines and buttons; the client's name on the who line as a 200 px block. The opener hidden; nothing takes input; `aria-busy` on the deck. No box moves when the data arrives (designer: 25 to 34 boxes compared at 390 and 1440, none moved). The file's load lasts 700 ms; the handover timing is shared 9.8's open point 29                                                                                                                                                                                                                                                                                                                                                                               |
| 2   | The empty form                            | 3.1, 3.2                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| 3   | Filled                                    | the weight's change on the helper, the adherence word, the knob on its stop                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| 4   | Submit with problems                      | each failing field's error and red edge; focus to the first; the alert "2 problems. Enter today's weight. Choose the week's adherence." (prefix "N problems. " when more than one, shared 9.11); a submit is never disabled                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| 5   | An unusual weight                         | 5.6's warning                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| 6   | A section of "More, if you measured" open | 5.9                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| 7   | First check-in (nothing before)           | the summary shows where the goal began (5.3); the helpers count from the start; no last-week tick                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| 8   | Long text and large numbers               | a 39-character name ("Muhammad Abdul-Rahman Siddiqui-Chaudhry" in the file) wraps on the who line; the notes wrap anywhere; a weight of 399.9 fits the field; key-value values wrap anywhere                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| 9   | lb and inches                             | 5.6, 5.9 (records stay metric; the coach's unit from `GET /v1/me`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| 10  | Offline                                   | the status toast (shared 9.62; owner, 2026-12-25, O769) replaces the offline pill under the who line, so the deck is no longer pushed down. Its words are the fixed ones (owner, 2026-12-25, O772): "Offline." and "Last updated {time}." on the form and on the finished check-in; while either is still loading there is nothing with a time, so "Offline." has no second line (shared 9.62). The three sentences drawn for the pill (O591: "Fill it in now; the verdict needs a connection.", "This check-in may be out of date.", "The check-in loads when you're back online.") are replaced by O772 and go. The form can be filled; "Get verdict" then shows 5.12's offline alert, unchanged (designer's v1 choice 13; no queue exists). Said politely: the toast's words; back online, "Back online." (not after the coach closed the toast, shared 9.62) Until the toast is built, the live line under the who line still shows those three sentences; that is what is live until then, not the design. |
| 11  | Saving                                    | 5.11                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| 12  | Save failed, refused, offline             | 5.12                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| 13  | Leaving with unsaved input                | 5.22                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| 14  | The six verdicts                          | 5.14                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| 15  | Applying, apply failed, applied           | 5.16                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| 16  | Started from Today                        | 5.14.2                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| 17  | An earlier check-in                       | the arrows (5.1); the summary shows the one before it; no message well, no "Next check-in"                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| 18  | Skipped                                   | 5.14                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| 19  | Edit inputs                               | 5.20                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| 20  | Cannot load                               | the summary pane, the form pane and the bar are not drawn; the title and the way back stay; the centred page note (shared 9.7, O552) in an alert region: the `alert` disc, "Could not load this check-in" (shipped, without its full stop), "Check your connection, then try again.", "Try again" (`btn2`), which loads again. The status toast still shows without a connection (shared 9.62). Pressing "Try again" takes the note away while it loads; then focus goes to the title, or back to "Try again" when it fails again, unless the coach has moved it. Measured in the built app: the box 0, 0, 390 × 772 at 390x844 with the disc at 167, 289 and the button at 135, 435, 119 × 48; 248, 0, 1176 × 1000 at 1440x1000 with the disc at 808, 403 and the button at 776, 549. Clear of the title at 320x640 and 844x390                                                                                                                                                                                |
| 21  | The summary open (phone)                  | 5.3                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| 22  | Reduced motion; dark theme                | 7.10; the shared dark tokens                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |

**Working, done, failed:** working is states 1 and 11; done is the verdict arriving (7.4); failed is states 12 and 20.

**Not drawn:** a due check-in that is not overdue (open point 12).

## 7. Motion, moment by moment

Values at normal speed (`k = 1`). Shared springs and easings: shared 10; the check-in's own moments are listed with their values in shared 10.15 and ordered here.

### 7.1 Entrance

1. Loading (state 1). Controls jump to place on first layout (no transition); transitions return on the next frame.
2. On data, the deck's visible blocks (the summary pane, the form pane, the action bar) rise from `translateY(12px)` and opacity 0 on the layout spring (492 ms), 40 ms apart, one Web Animation each (shared 10.11 "rise").
3. On the first load only: on desktop the sidebar and the brand come in from 24 px to the left 120 ms after (shared 9.33); on the phone the dock comes in 120 ms after only when the page opens on a finished check-in (on the form it stays hidden).

### 7.2 Press

Shared 9.2 on every control (scale .96 in 80 ms `ease-out`, back over 420 ms on the control spring curve).

### 7.3 Typing and choosing

- **The weight's change** rolls (shared 10.4: old out 200 ms `IN`, new in 260 ms `OUT`). Helper, warning and error swap in one line; the pane resizes on the layout spring (9.10) when the line's height changes.
- **Adherence chosen:** the knob's `left` and the fill's width over 390 ms on the control spring curve; the chosen stop's dot fades out (140 ms `linear`) and the knob fades and grows in from `scale(.5)` the first time (140 ms `linear` opacity, 420 ms control spring scale); the word rolls. Held: the knob grows to 1.14 (420 ms, control spring curve). Hover (pointer devices): a stop's dot grows to 1.4.
- **A problem:** the error line fades in and drops from −4 px over 240 ms (`cubic-bezier(.22,1,.36,1)`); the well's red edge over 240 ms; the pane resizes on the layout spring (492 ms).
- **A section opens:** shared 9.40 (the row `0fr` to `1fr` on the layout spring, opacity 240 ms, the chevron 180° on the control spring); 260 ms in, it scrolls clear of the bar (4.1).
- **The summary opens (phone):** shared 9.34's fold; Goal and Plan fade out.

### 7.4 Get verdict

0. Before any of this, a press on the bar's primary opens the confirmation (5.11.1, 7.8). The steps below start at the press on the sheet's primary: the sheet leaves (180 ms) while step 1 begins.
1. The primary waits (shared 9.14): the label rolls to "Analyzing…", the arrow fades (140 ms), the label slides 14 px right on the control spring curve (390 ms), the band crosses every 1,100 ms on `cubic-bezier(.4,0,.2,1)`.
2. On the answer: the band stops, the label fades (140 ms), the check draws (240 ms on `out`, 140 ms in).
3. 520 ms after the answer: the form leaves 16 px to the left, fading over 100 ms `linear`; the verdict arrives from 16 px on the right and opacity 0 on the layout spring, 100 ms in; the pane's height follows on the layout spring throughout (shared 9.10's content exchange).
4. At the same moment the bar drops 16 px and fades over 180 ms (`cubic-bezier(.5,0,.9,.4)`) and is then hidden; on the phone the dock springs back up (its `transform` on the layout spring, opacity 240 ms).
5. The state's icon pops once (1.16 at 35% over 420 ms on the control spring curve, per segment: 147 ms up, 273 down).
6. In the fold (phone, if open; desktop always) the trend's new segment draws over 420 ms (`OUT`), 200 ms in, and its dot pops from `scale(0)` on the card spring (440 ms `cubic-bezier(.3,1.4,.5,1)`), 480 ms in.
7. When a notice was written (REFER_REVIEW, ADJUST_TARGETS, ADHERENCE_FOCUS) the dock's Inbox count bumps: scale 1.3 at 35% over 420 ms on the control spring curve; shared 9.3's pop is 1.16 (open point 2).
8. 60 ms in, focus goes to the plate's title; the phone scrolls to the top (smooth). Announced: "{state}. {title}" ("Adjust targets. Lower calories by 148 kcal a day.").

Interrupted: a second press while waiting does nothing; leaving while waiting is not specified in the prototype (open point 12).

### 7.5 Apply

The same wait ("Re-solving plan…") and check; 520 ms after the answer the plate's contents change and the pane resizes on the layout spring; the plate fades from .4 to 1 over 240 ms (`OUT`). Apply failed: the error line opens with the pane's resize.

### 7.6 Edit, earlier, later, next client

The same content exchange as 7.4 step 3, the direction following the move: Edit and an earlier check-in move right (the old leaves to the right, the new arrives from the left); a later check-in and the next client move left. Going to the form: the bar rises from 16 px below and opacity 0 on the layout spring; on the phone the dock drops (180 ms `cubic-bezier(.5,0,.9,.4)`, opacity 180 ms, then hidden).

### 7.7 A save that failed

The primary's label rolls to "Try again"; the alert fades in from −4 px over 240 ms (`OUT`) while the pane resizes on the layout spring; 300 ms in, the alert scrolls clear of the bar.

### 7.8 Sheets

Shared 9.6 (in 400 ms `out`, out 180 ms `cubic-bezier(.5,0,.9,.4)`). In the frame where a sheet arrives the bar shows through it for about 80 ms (designer; left). The confirmation (5.11.1) moves the same way; when its note well is present the sheet arrives at its full height, nothing inside it animates. Interrupted: a press on the scrim or Escape while it arrives closes it from where it is.

### 7.9 Copy

"Copy message" rolls to "Copied" and back after 1,600 ms.

### 7.10 Reduced motion

Shared 10.6: no rise, slide, glide, grow, pop, draw, roll or fold; fades last 120 ms; numbers and words cut; a press dims to .8; the waiting button sits at .8 with no band. The content exchange is a cut with the new content fading in over 120 ms. Scrolling into view is instant. Inside the sheet every transition is off. After every moment nothing is left hidden, moved or still running (designer: 12 steps compared at 390 and 1440).

### 7.11 Haptics

The prototype cannot express them. Shared 10.7's rule: "A form succeeding (the check draws in the button): success", so the check drawing in "Get verdict", "Save and re-run" and Apply gives the system "success" pattern on iPhone and Android; nothing on the web. The S07 spec's per-verdict haptics ("success" on HOLD, "attention" on REFER_REVIEW) conflict with shared 10.7's "five moments, nothing else" (open point 3).

### 7.12 Slow motion

The file's 5x control multiplies every duration and delay. A judging tool only.

## 8. Interactions and keys

### 8.1 Pointer and touch

| Gesture     | Where                             | Result                                                           |
| ----------- | --------------------------------- | ---------------------------------------------------------------- |
| Tap / click | The back button or the back pill  | Leaves (5.21), asking first with unsaved input (5.22)            |
| Tap / click | The opener (phone)                | Opens or closes the summary's fold                               |
| Type        | A field                           | The helper updates at once; a field's error goes as it is edited |
| Tap / click | An adherence stop                 | Chooses it                                                       |
| Tap / click | An accordion header               | Opens it, closing the open one; on the open one, closes it       |
| Tap / click | "Get verdict" / "Save and re-run" | Checks, then saves (7.4)                                         |
| Tap / click | Cancel                            | 5.20, 5.21                                                       |
| Tap / click | A plate button                    | 5.14 to 5.17                                                     |
| Tap / click | "Edit inputs"                     | 5.20                                                             |
| Tap / click | Earlier, later                    | Another check-in in place                                        |
| Tap / click | The scrim                         | Closes the sheet                                                 |
| Tap / click | Dock or sidebar item              | Another screen, asking first with unsaved input                  |

No drag or swipe on this screen.

### 8.2 Keyboard

| Key                                | Result                                                                                |
| ---------------------------------- | ------------------------------------------------------------------------------------- |
| Tab / Shift-Tab                    | 9.3's order; inside the sheet Tab and Shift-Tab stay in the sheet, wrapping           |
| Enter in a field                   | The next visible field (from weight: the adherence stops); in the last field, submits |
| Left / Down on a stop              | The stop before (at least the first), chosen                                          |
| Right / Up on a stop               | The stop after (at most the last), chosen                                             |
| Home / End on a stop               | The first or last stop, chosen                                                        |
| Enter or Space on a stop           | Chooses it                                                                            |
| Up / Down / Home / End on a header | The previous, next, first or last header, wrapping                                    |
| Escape                             | Closes the sheet; focus returns to its opener                                         |
| Enter on the confirmation          | The focused button: the primary, or "Check again" on an unusual weight (5.11.1)       |

With nothing chosen, the first arrow press chooses the focused stop.

### 8.3 The page address

The form at `/clients/{id}/check-in` (with `from` and `next` from Today, screens README hand-offs); after "Get verdict" the address is replaced with `/check-ins/{id}`; Edit inputs, earlier and later keep the page (the address of an earlier check-in is not specified in the prototype; the shipped route is its own `/check-ins/{id}`). The address decides what the page shows, also when the browser brings back a page it kept in memory (issue 693): `/check-ins/{id}` shows that finished check-in, and the form's address shows the form, with the unsent draft the coach left there, or empty when a finished check-in was on the page before. An answer that arrives after a new check-in was started changes nothing on screen, and one that arrives after the coach left doesn't change the address (issue 723).

## 9. Accessibility

### 9.1 Names

| Element            | Name or role                                                                                                                                        |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Column             | `main`, labelled by the title                                                                                                                       |
| Back button / pill | "Back to {client's name}" (the pill shows the name)                                                                                                 |
| Earlier and later  | a `group` "Other check-ins"; 5.1's names; `aria-disabled` at an end                                                                                 |
| Status toast       | shared 9.62                                                                                                                                         |
| Summary pane       | `section` named by its hidden heading (5.3)                                                                                                         |
| Opener             | 5.3                                                                                                                                                 |
| Goal and Plan      | a description list (`dl`)                                                                                                                           |
| Mini trend         | `role="img"` with 5.4's name                                                                                                                        |
| Form pane          | focusable by script, labelled by the title                                                                                                          |
| Wells              | `section`, labelled by the heading                                                                                                                  |
| Fields             | labelled by their label with the unit in words (9.36); `aria-required` on weight; `aria-invalid` when marked; described by the helper or error line |
| Adherence          | 5.7                                                                                                                                                 |
| Blood pressure     | a `group` labelled "Blood pressure"                                                                                                                 |
| Accordion          | shared 9.40                                                                                                                                         |
| The primary        | its words; `aria-busy` while waiting                                                                                                                |
| Pace bars          | `role="img"`, 5.15's name                                                                                                                           |
| Verdict title      | `h2`, focusable by script                                                                                                                           |
| Plate              | `section` labelled by its title                                                                                                                     |
| Message well       | `section` labelled "A message for {first name}"                                                                                                     |
| Sheet              | `dialog`, `aria-modal`, labelled by its title, described by its hint; the page behind `inert`                                                       |
| Confirmation       | the sheet with the role `alertdialog` (5.11.1); its note well is part of the sheet's text, not a live region                                        |
| Dock               | shared 9.3; `inert` while hidden on the phone form                                                                                                  |

### 9.2 Announcements

Polite: "Analyzing."; "Re-running."; "{state}. {title}" when the verdict arrives; "Re-solving the plan."; "Draft plan v3 is ready."; "Message copied."; "Next: {name}"; the status toast's words and "Back online." (not after the coach closed the toast, shared 9.62). Alert: the problems on submit (state 4); a failed save's title and sentence (5.12); a failed apply's sentence (5.16); the cannot-load note.

### 9.3 Focus order

Phone, the form: the back button; the opener; the weight field; the adherence stops (one stop); notes; the two accordion headers (and the open section's fields); Cancel; the primary. The finished check-in: the back button; earlier; later; the opener; the plate's buttons; the message well's buttons; "Edit inputs"; then the dock. Desktop: the sidebar first (shared 9.33), then the back pill and the same order; on the finished check-in the file puts earlier and later before the back pill (open point 6). First focus: the weight field 160 ms after the form opens; the verdict's title after a save; "Keep editing" in the sheet; "Open draft v3" after Apply; the primary after a failed save. Focus rings: shared 12; the stops −4 px (a 2 px ring on every stop); a field's ring on its well (9.11; the text area's well takes it through `:has(textarea:focus)`); `btn2` and the primaries in `on-lens` at −4 px.

### 9.4 Contrast

Measured by the designer on real pixels (text hidden, the worst pixel behind each text box) at the app's glass values (O265), 25 states at 390, 1024 and 1440 in both themes and five states at three times of day: 12,072 text boxes (1,396 more were partly under the bar, the dock or a sheet and left out). Everything reads 4.5:1 or more except:

| Pair                                                                                           | Lowest                                             | Note                                                                                                                       |
| ---------------------------------------------------------------------------------------------- | -------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| The phone dock's labels when the dark primary rests or scrolls beneath it (finished page)      | 1.46:1 light, 1.67:1 dark; 2.13:1 dark ("Clients") | the dock's show-through; O286, judged by eye                                                                               |
| The accordion's 12 px small line "Body fat, muscle mass, waist, hip, chest" at 1024x768, light | 4.23:1                                             | `ink-2` at 12 px on the well, at the one size where it sits just above the stuck bar; 4.5 or more elsewhere; open point 16 |

The sidebar's labels read 7.26:1 at the lowest (light, 20:30), 8.13 to 9.79:1 elsewhere.

### 9.5 Other

Touch areas: every control 44 or more (the stops 44 round, the bar's buttons 48, the plate's 46, "Edit inputs" 44, accordion headers 52); the designer's layout check found no target under 44 in 330 views. State is words with an icon, never colour alone (the strip, the who line, the warnings). The page never scrolls sideways.

## 10. Data mapping and API changes

Rule (O178): only what the database already holds; an API may change or be added; no new table or column.

### 10.1 Element to source

| Element                                                                                             | Source                                                                                                                                                                                                                            |
| --------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Client's name; due date; days overdue                                                               | `clients.name`; the earliest `DUE` row's `check_ins.scheduled_for`                                                                                                                                                                |
| Weight, in the coach's unit                                                                         | `vitals.weight_kg`; `users.unit_prefs` (front end only: the shipped form is kg only, S07 bug 7)                                                                                                                                   |
| Last weight and date; "−0.6 kg since Mon 30 Nov"                                                    | `GET /v1/clients/{id}/check-ins` (`weightKg`, `scheduledFor`); a difference of two weights, on the device                                                                                                                         |
| Adherence in words; last week's                                                                     | `check_ins.adherence_rating` 1 to 5 (front end only)                                                                                                                                                                              |
| Notes (2,000 characters)                                                                            | `check_ins.coach_notes`                                                                                                                                                                                                           |
| Resting heart rate, blood pressure, muscle mass, waist, hip, chest (body fat no longer typed, O481) | `vitals` columns, sent through `POST /v1/clients/{id}/check-ins` (`recordVitalsBody`; front end only). **API change only:** returning them for the finished page on a later visit, and the latest reading for the "Last 62" hints |
| The trend and the planned path                                                                      | the check-ins list, or `GET .../progress`; `client_goals.expected_weekly_delta_kg`                                                                                                                                                |
| Targets now; plan version                                                                           | the published plan's `meal_plans.targets`, `version`, printed as sent                                                                                                                                                             |
| Planned pace; goal weight                                                                           | `client_goals.expected_weekly_delta_kg`, `target_weight_kg`                                                                                                                                                                       |
| The verdict's state, title and reason numbers                                                       | `check_ins.engine_output` (`type`, `reasonData`, `actualWeeklyDeltaKg`, `expectedWeeklyDeltaKg`, `meanAdherence`), F7.8                                                                                                           |
| The change in kcal, the new targets, "held inside the safe range"                                   | `engine_output.deltaKcalPerDay`, `newTargets`, `clampedBySafety`; never worked out in the UI                                                                                                                                      |
| Red flag names                                                                                      | `engine_output.flags`, in the shipped words (`today-queue.ts`)                                                                                                                                                                    |
| A message for the client                                                                            | `engine_output.narrative.clientSummary`                                                                                                                                                                                           |
| The diff after Apply; "Draft plan v3"                                                               | the answer of `POST /v1/check-ins/{id}/apply` (`plan`, `diff`)                                                                                                                                                                    |
| "Draft plan v3 is ready" on a later visit                                                           | which plan a check-in produced: **API change only**, if the plan row keeps the check-in's id (unconfirmed)                                                                                                                        |
| "Next check-in Mon 14 Dec"                                                                          | the next `DUE` row the server inserts on completion                                                                                                                                                                               |
| "marked off track", "on Today as a red flag", "a notice is in the Inbox"; the Inbox count           | `client_attention`, `notifications` (written by `completeCheckIn`); `Pulse.unreadCount` (shared 9.3)                                                                                                                              |
| Earlier and later check-in                                                                          | the check-ins list (front end only)                                                                                                                                                                                               |
| Skipped                                                                                             | `check_ins.status`                                                                                                                                                                                                                |
| "Next: Hafsa Yaseen", "2 of 5 done"                                                                 | Today's `next` list in the address (front end only)                                                                                                                                                                               |

### 10.2 Changes needed (owed, not built)

1. `GET /v1/check-ins/{id}` returns the optional readings recorded with the check-in (today only `weightKg`), so "What was entered" shows them on a later visit. API change only.
2. A way to read each optional reading's latest value for the "Last 62" hints. API change only.
3. "Draft plan vN is ready" on a later visit: only if the plan row keeps the check-in's id (the apply route passes it to the generator; the column was not checked). If it does not, the line shows only right after Apply. API change only, unconfirmed.

Photos: none (rule 4).

## 11. What was left out, and why

| Left out                                                   | Why                                                                                                                                                                               |
| ---------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Progress photos (front, side, back) and their consent tick | "Leave out for now" (O295); no file storage, no upload route, no link from a photo to a check-in                                                                                  |
| The confidence percent and the raw type badge              | The S07 spec removes both                                                                                                                                                         |
| The shipped ring and macro donut on the verdict            | The numbers read better as rows (designer)                                                                                                                                        |
| Arm and thigh readings                                     | They exist and can be added the same way; left out to keep the fold short                                                                                                         |
| Who completed the check-in                                 | Only the audit log holds it                                                                                                                                                       |
| A "reviewed" state for a red flag                          | Needs a database change (O187)                                                                                                                                                    |
| A saved draft of a half-filled check-in                    | No table for it; it would leave health readings in the browser (5.22)                                                                                                             |
| A sheet over the client page as the entry                  | The verdict, the targets and the diff do not fit a 372 px sheet, and the address must become `/check-ins/{id}` (designer's v1 choice 1); the native presentation is open point 13 |
| A desktop primary in the title row                         | The designer's alternative (b), not drawn: far from the last field, and the shell's title row does not stay pinned                                                                |
| Fixing the shadow cut in the shell for every screen        | "Only where you notice it" (O297)                                                                                                                                                 |

## 12. His words, and the rulings this design records

- On v1, while looking: photos "Leave out for now (Recommended)"; adherence "Five stops in words (Recommended)"; the phone dock "Hide the dock on the form (Recommended)"; and two faults, "the submit action seems to be missing" and "there is a weird darker bg/shadow below the content cards area that is distinct from the sky" (O295).
- Where he had opened v1 when the submit button was missing: "The Claude app's own viewer" (O296). The coordinator's reading, not his words: the designer could not reproduce the fault in Chrome and suspects a sticky bar placed in its own grid row, which a stricter engine leaves below the fold; v2 removes that structure (4.2); the cause is not confirmed in that viewer.
- Whether to fix the cut-off shadow band in the shared scrolling shell everywhere: "Only where you notice it" (O297). Not taken: fix it in the shell build.
- He typed: "Check in v2 approved" (O298). The coordinator's reading, not his words: the check-in design is prototype v2; his picks in O295 are part of it; the designer's other choices in the notes stand as drawn; the "Review step" switch's alternative is not the design.
- **The confirmation before saving (2026-12-24).** He wrote: "Show confirmation on weight checkin and show warning that it cant be changed once submit (because there are linked follow up events like for example plan trigger etc)". Asked whether a saved check-in is then locked or can still be corrected, he chose "Still correctable (Recommended)": Edit inputs stays and no sentence says the weight can't be changed. On the drawn sheet (prototype v3) he answered: before "Save and re-run" too, "Always"; naming the client, "First name (Recommended)"; the look and the words, "Approve as drawn (Recommended)". On the one state drawn after those answers (Edit inputs with the weight not changed, "Save and re-run for Sana?") he first asked "But why no new weight gets stored? If a client weight hasnt changes will it not count a checkin?" (it does count; that is the "no change" row), then chose "As drawn (Recommended)". This replaces the "no review step" part of O298; the rest of O298 stands. Not taken: a locked check-in; asking on Edit inputs only when the weight changed, or never; the full name; no name. The ruling numbers are added to `rulings.md` by the coordinator.

Rulings this design also follows: O9, O162, O169, O178, O182, O184, O187, O200, O256, O265 (glass), O281 to O283 (the desktop shell), O286 (show-through), O292 (one solid lens primary), O549 (top glass at full strength), O550 (toasts over the bar), O552 (a page that can't load).

## 13. Acceptance

Layout and type match the prototype to the pixel on each platform at 390x844 and 1440x1000 (and 1100x760 for the compact desktop, 360x640 and 320x640 for the narrow rules), in every state of section 6, light and dark, with the file's glass at the app's values; the figures of rule 2 are the server's, so text boxes holding them are compared by their rules, not their contents. The primary is fully visible without scrolling at every size of 3.6, in Chromium, Safari and an embedded web view (4.2). The sky reads as one surface beside and under the cards on the form and the finished page (3.7's step test under 5 levels). Motion matches the values here and recorded clips of the prototype (the entrance, choosing adherence, a problem arriving, a section opening, waiting, the verdict arriving, Apply, Edit, an earlier check-in, the next client, a sheet in and out, a failed save) judged frame by frame in its 5x slow motion. Glass is judged by eye per platform (ADR-0022, O272, O286). Android below 12 gets solid surfaces. The shipped check-in tests (adherence mapping, the stored verdict, where Done goes) pass, and the S07 spec's tests are added.

## 14. Notes on the file

### 14.1 Where the designers' notes and the file disagree

The file wins:

- The v2 notes say the phone bar "sits where the dock sits (12 px from the bottom edge)". In the file the bar's `bottom: calc(safe-b + 12px)` counts from the scroller's bottom padding (`safe-b + 12px` on the form), so its bottom edge is 24 px above the window's bottom at 390x844 (measured 820 of 844), 12 px higher than the dock (832).
- The v1 notes describe the action bar as "far glass, radius 26, padding 8". The file draws it with the dock's material (shared 9.3: the `g1` tint with mid glass's blur, light edge and `shadow-near`; measured the same computed fill, blur and shadow as the dock), which 9.44 records.
- The S07 spec's batch label "Next: Hafsa Yaseen (105 d overdue) →" is drawn as "Next: Hafsa Yaseen" with the arrow icon; the spec's INSUFFICIENT_DATA title "Not enough weigh-ins yet: need 4 over 10 days, you have 3 over 1 day." is drawn as 5.14's title and body. Approved as drawn (O298).

### 14.2 Behaviours of the file to know before building

- The "Review step before saving" switch in `prototype.html` is off when the file opens. The confirmation is drawn in `confirm/prototype.html` and is on when that file opens (header, 5.11.1).
- The file's figures are demo stand-ins (rule 2). Its verdicts are chosen by a proto switch, not by the engine.
- The phone's finished page keeps the summary of the week before above the verdict; the strip starts at y 217 (designer's known gap, approved as drawn).
- The live region speaks at once; nothing waits for input to settle.
- A reload is guarded only outside automation (`navigator.webdriver`), so scripted checks never see the browser's prompt.

### 14.3 Prototype defects not to copy

- **Tabular figures.** The file sets `font-variant-numeric: tabular-nums` on numbers, the key-value values, the hero number, the value line and the field inputs; O200 ruled no tabular figures anywhere (shared 5, open point 16). Build normal figures.
- **A swallowed copy failure.** "Copy message" ignores a clipboard error (`.catch(() => {})`) and still says "Copied". The build reports a failure (open point 8 for the words).
- **The earliest check-in's name** "Earlier check-ins are not in this prototype" (5.1).
- **The demo arithmetic.** The file draws the planned path from a fixed −0.5 kg a week and derives a red flag for very high blood pressure from the typed numbers; the build prints the server's `expectedWeeklyDeltaKg` and `engine_output.flags`.
- **The refused re-run's words** (5.12, open point 5).
- **Four icon names with new shapes** (open point 17).

## 15. React Native equivalents, in one place

The column: a `ScrollView`, with the action bar as a footer view **outside** the scroll view on the phone (the shipped `StickyFormFooter` place), so it is always on screen and lifts with the keyboard (`KeyboardAvoidingView` or the keyboard's height from `react-native-keyboard-controller` if present; adding it is a dependency for the owner); the dock hidden by the shell while the form is open. Desktop-width layouts (tablets in landscape): two columns in a row, the bar under the form column. The rise `entering` with `withDelay(i × 40, withSpring({stiffness: 260, damping: 28}))`; the content exchange as two keyed children with `exiting` and `entering` and an animated height on the layout spring from `onLayout` (shared 9.10). The adherence stops: five `Pressable`s 44 × 44 over a drawn rail, the knob's left and the fill's width `withSpring({stiffness: 380, damping: 32})`, `accessibilityRole="radiogroup"` with `radio` children and `accessibilityState.checked`. The multi-line well: a `TextInput` `multiline` with a measured height from 104 to 200, then scrolling. The mini trend: react-native-svg paths, the new segment's `strokeDashoffset` through `useAnimatedProps`. The waiting primary: shared 9.14. The sheet: shared 9.6. Reduced motion `useReducedMotion()`. Web-only techniques and their stand-ins: `backdrop-filter` → expo-blur `BlurView`; `color-mix` → pre-mixed constants; `linear()` → a real spring; `inert` → `importantForAccessibility` and `pointerEvents`; `position: sticky` → a footer outside the scroll view (the bar) and the right column's own layout; `display: contents` → not needed; `visualViewport` → the keyboard events; `grid-template-rows: 0fr → 1fr` → a measured animated height; `field-sizing: content` → `onContentSizeChange`.

## 16. Open points

For the owner or a designer. Each gives the prototype's current choice.

1. **The unusual-weight threshold.** The warning starts at a change of more than 5% of the last weight. 5% is the designer's own number (v1 choice 12), from no engine rule or shipped code; it warns and never blocks. Keep 5%, or another figure. **Ruled (O316):** "Keep 5% (Recommended)".
2. **The Inbox count's bump.** The file bumps the dock's count to 1.3 at 35% when a notice is written; shared 9.3's pop on a rise is 1.16 at 35%. Not specified which the build uses on this screen.
3. **Haptics on a verdict.** The S07 spec asks for "success" on HOLD and "attention" on REFER_REVIEW; shared 10.7 rules five moments and nothing else, which gives "success" when the button's check draws whatever the verdict. Not specified.
4. **The red flag paragraph.** The shipped form page says "…Review the client (and involve a physician where appropriate) before changing anything…"; the shipped finished page says "…Review the client before changing anything…". The file draws the first on both. Which one the build keeps on both pages (it is safety text, so it needs the owner's word). **Ruled (O316):** "Without the clause", the finished page's sentence on both pages.
5. **A refused re-run.** On Edit inputs the server's title is "Check-in cannot be updated", and its reason is not "no due check-in or active goal". The file shows the form's refused pair in both modes. The words for a refused re-run are not specified.
6. **Desktop focus order on the finished page.** The file puts earlier and later before the back pill (designer's known gap). Keep, or move the back pill first.
7. **The client's phone number for "Open WhatsApp".** Not verified where it comes from (the client page draws a WhatsApp row); not specified.
8. **A failed copy.** What "Copy message" says when the clipboard refuses is not specified in the prototype.
9. **The desktop gap at 1440 and up.** The file keeps 16 px between the form and the last check-in; shared 9.33's gutter is 24 from 1440 (as Tools, open point 6).
10. **Offline with nothing loaded.** Not drawn in the file. **Ruled (O591):** the loading blocks stay, with the status toast saying "Offline." alone (state 10; O769 replaced the pill and O772 its sentence).
11. **A real soft keyboard.** The `--kb` rule was only simulated (291 and 336 px) and is not built (pull request 419); no iPhone, no Android Chrome. Shared open point 26 covers the dock and the sheet; this screen's bar and fields are not checked on a device.
12. **States not drawn.** A due check-in that is not overdue (the who line's words); the earliest check-in's disabled "Earlier" name; the address of an earlier check-in.
13. **The native presentation.** The S07 spec says a form sheet with a medium detent on native; the design is a pushed page (web). How the page is presented on iPhone and Android is not specified in the prototype.
14. **"Edit inputs" next to 9.27's "Edit".** The check-in's text button is 44 tall, 650 14/20, underlined; the client page's well heading action is 28 tall with an 8 px overhang, 500 13/20, not underlined. Both are written; which one a well heading's action takes is not specified.
15. **The destructive button in the leave sheet.** "Discard check-in" and "Discard changes" take the solid lens look in the file; O292 says destructive confirms do not take the screen's primary look. Not specified what they take instead. **Ruled (O316):** "Quiet glass (Recommended)".
16. **The 12 px small line at 1024x768.** "Body fat, muscle mass, waist, hip, chest" reads 4.23:1 (light) at that one size, just above the stuck bar; not explained by the designer.
17. **Four icon names with new shapes.** The file draws `warn` as a triangle (`M12 4.500l8.500 15h-17zM12 10v4.500M12 17v.2`), where shared 8's `warn` (auth) is a circle with a stroke; `flag` as `M6 20.500V4M6 5.500c4-2 6.500 2 11.500 0v7.500c-5 2-7.500-2-11.500 0` (Today's differs); `scale` with its dial at `M8.500 9a5 5 0 017 0M12 11.500l1.500-2` (Today's is 1.5 lower); `note` as three lines `M5 5.500h14M5 10.500h14M5 15.500h8` (Today's is a speech bubble). Which shape each name keeps, or whether the new shapes take new names, as shared open points 36 and 50.

18. **Two primaries on a batch with too little data.** On INSUFFICIENT_DATA started from Today the file draws "Log vitals" and "Next: {name}" side by side, both solid lens primaries. O292 allows one per screen; which one keeps the look is not specified.

**Not checked by anyone:** a real phone or tablet; Safari and Firefox (the fault of O296 above all); a screen reader's speech; safe areas; 200% zoom and system text size; the native side; contrast with the tuner off the owner's values and at solid surfaces.

**Truth check:** the docs writer compared a sample of values with the file line by line at the commit that added this doc: the scroller's inset, padding and radius; the deck's flex column under 1024 and its grid (columns, gap, `.lc` as `display: contents` and as `grid-area: 1/1`) from 1024; the bar's `position`, `bottom`, radius, padding, gap and z-index, and its buttons' heights and widths; the stops' rail, tick, dots, knob and its unset state; the multi-line well's padding and heights; the plate's padding, radius, title and reason type; the pace bars' grid; the strip; the alert well; the who line; the weight and optional-field error sentences and ranges; the save failure pairs; the verdict titles; the leave sheet's words; the offline sentences; the motion helpers (rise, content exchange, bar in and out, dock out, trend draw, badge bump).

**Added with 5.14.3 (2026-12-23):**

19. **The mini trend's height as the shared chart** (5.4): closed by O528, 112.
20. **Who says "a long gap"**: the engine should send it; it already sends `TOO_EARLY_TO_TELL`. The prototype reads its states from made-up figures.
21. **The confirmation, not checked** (5.11.1): contrast numbers, a real phone, Safari and Firefox, and its motion frame by frame.
