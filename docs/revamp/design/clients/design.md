# Clients (S03): Glass Deck design

**The prototype wins.** [`prototype.html`](prototype.html) in this folder is the approved design, a byte-for-byte copy (sha256 `2b7ef6a88cba071a3325ecbb50561ee73e8e2856bec6ad90c63cbee081d65ebd`). Where this text and the file disagree, the file wins.
**The proto controls are not the design.** The dashed "proto" pill and its panel (theme, replay entrance, many clients (300), state: loading, first run, error, end of list, slow motion, reduced motion, reset, time of day) only exist to judge the prototype. Build none of it. The stand-in page note inside the opened card ("Stand-in for the client's page…", `.hub-x`) and the stand-in screens behind the other dock items are not the design either.

- **State:** approved 2026-12-05 by the owner, as the v2 file stands.
- **Shared parts:** colour (with the `veil` token), sky, glass, type, spacing (the app-wide rules), radii, icons, the segmented control, buttons and press, the dock, the avatar token's initials rule, the sheet, the field well, the empty note, skeletons, the list tray, row and lens, the search plate, the weigh-in chart, the scrubber, the open-client move, motion, breakpoints and accessibility are in [`../shared/design.md`](../shared/design.md) ("shared" below). This file names them and adds only what is Clients'.
- **How values were found:** read from the file's CSS and JavaScript. "Measured" means read from the file's layout in headless Chromium (Playwright 1.62) at the stated size, after the fonts had loaded (`document.fonts.check('16px Onest')` true), with no safe areas. Numbers not marked measured are read from the CSS. Anything the file does not give says "not specified in the prototype" and is listed under [Open points](#16-open-points).
- **As built, where the rulings changed the drawing (2026-12-10).** Pull request 386 (the roster column, merged as `da20f62a`) is built to this file except where five rulings changed it: **O290**, on desktop the title row, the plate and the order line stay and the tray scrolls in a box of its own (3.2, 4); **O291**, a stronger selected row (shared 9.16) and the order control at the right end of its line (5.3; **both the line and its placement replaced on 2026-12-14**, owner, option A: the order is a one-word button in the search row, 5.3); **O292**, "New client" is the screen's solid `lens` primary, with no accent colour (5.1); **O293**, a header-sized primary on the shared button comes with the shell build. O294 approved the built column. Each changed value below says so; the drawn value is kept beside it. Where `docs/revamp/design/build-log.md` ("Clients pull request 1 of 3" and its motion pass and fix rounds 1 to 4) and the code disagree, the code on `main` is what this doc records. **Pull request 410 (merged as `6eff8346`, 2026-12-11)** removed the card at every width (O327, O329): desktop opens the client page beside the list with "No client selected" when none is open; on the phone the row grows straight into the client page (5.5, 7.6 to 7.8, 8).
- **Superseded:** the S03 spec's look ([`../../screens/s03-clients.md`](../../screens/s03-clients.md): the desktop table, its columns, row hover actions, the 72 px phone rows), where it conflicts with this file (rulings O182, O184). The spec's routes, owned paths and performance budgets stay the record.

## 1. Purpose

Clients is the coach's whole caseload, found fast and read calmly. It must hold three hundred people without becoming a wall of cards or numbers.

The idea, from the designer's notes and kept by the owner's edits: one list of rows on one tray of far glass, and exactly one raised plate in it, the **lens**, under the one client in focus (under the finger on a phone, under the selection on desktop). Opening a client is that same plate growing into the client's page, and coming back is the page shrinking into the row it left. A row says at most three things: the name, one status in words, and one figure only when the status has one (days overdue). Everything else about a client (goal, weight trend, last check-in, adherence, plan) lives on the client's card.

Desktop is one product with Today: everyone on the left, the client in focus on the stage as Today's card object (strip, name, one sentence, one figure, the weigh-in chart, one recessed well), with the status's light pooling behind it.

## 2. The real flow today (code on `main`)

Line references are to `main` at 1311e7a.

### 2.1 The shipped screen

- Route: web `apps/web/app/(coach)/clients/page.tsx:6-15` renders `RosterScreen` inside a hydration boundary, prefetching the `clients` query (`page.tsx:8`, which reads `GET /v1/clients`, `apps/web/lib/prefetch-coach.ts:12`).
- `RosterScreen` (`packages/app/src/features/roster/index.tsx:47-261`) reads `useClients(q)` (`index.tsx:51`; `packages/app/src/api/index.ts:67-72`), which calls `GET /v1/clients` (`apps/api/src/routes/clients.ts:30-55`). That endpoint returns at most 200 clients (`packages/modules/src/coaching/clients.ts:79`), ordered by the attention score, then name (`clients.ts:78`), with `attentionReasons`, `latestWeightKg` and `goalPreset` per client (`clients.ts:56-73`).
- Search is debounced by 300 ms (`index.tsx:44`, `index.tsx:49`). The four filters (All, Attention, On track, New) and their counts are computed in the browser from `attentionReasons` (`index.tsx:25-74`).
- Each row links to the client's page, `/clients/{id}` (`packages/app/src/features/roster/roster-row.tsx:39`, `:78`). "New client" links to `/clients/new` (`index.tsx:88`).
- States: a skeleton list while pending, an `ErrorState` with retry, and an `EmptyState` ("No clients match" / "No clients yet") (`index.tsx:182-201`).

Since pull request 386 the web route renders the Glass Deck roster instead (`apps/web/app/(coach)/clients/page.tsx`: `ClientsScreen` from `packages/app/src/features/clients/`, no prefetch); the native route keeps `RosterScreen` and its tab bar until the native screen lands (2.3).

### 2.2 The roster API the design is built on

`GET /v1/roster` (`apps/api/src/routes/clients.ts:57-89`; contract `packages/contracts/openapi/openapi.v1.json`, path `/v1/roster` at line 2373, schemas `RosterPage` 196, `RosterRow` 224, `RosterStatus` 294, `RosterCounts` 313) is the roster v2 the S03 spec depends on (F7.2). It is already in the app as `useRoster` (`packages/app/src/api/index.ts:78-89`, keyset pages through `nextCursor`) and in a web prefetch helper (`apps/web/lib/prefetch-roster.ts`), but the shipped Clients screen does not use it yet; the command palette does (`packages/app/src/features/shell/use-command-palette.ts:84`).

- **Query** (`apps/api/src/schemas.ts:451-463`): `q` (trimmed, at most 120 characters), `sort` (`status`, `name`, `lastCheckIn`, `nextDue`, `weight`, `weightChange`, `adherence`; default `status`), `dir` (`asc` default, or `desc`), `status` (one chip: `attention`, `redFlag`, `overdue`, `new`, `onTrack`), `cursor`, and `scope` (`mine` or `all`; not drawn, one coach, O179).
- **Row** (`packages/modules/src/coaching/roster.ts:39-58`, `schemas.ts:479-518`): `id`, `name`, `goalPreset`, `status` (`code`, `needsAttention`, `daysOverdue`), `lastCheckInOn`, `lastAdherence` (1 to 5), `nextDueOn`, `weightKg`, `weightChangeKg` (latest weight minus the active goal's start weight), `plan` (`status` DRAFT, PUBLISHED or NEEDS_REVIEW, and `version`). Each field the role may not read is null (`roster.ts:324-344`).
- **Status** (`roster.ts:158-184`): the one reason from `attentionStatus` (`packages/modules/src/coaching/attention.ts:18-24`), with the check-in state taken live: overdue (`daysOverdue ≥ 1`) or due today. `needsAttention` is true only for RED_FLAG, CHECKIN_OVERDUE and OFF_TRACK (`attention.ts:6`); CHECKIN_DUE and NEW_CLIENT are reasons that do not need attention; null is on track.
- **Chips** (`roster.ts:186-192`): `attention` is `needsAttention`; `new` is NEW_CLIENT; `onTrack` is everything that does not need attention and is not new, **so it includes CHECKIN_DUE**. `counts` gives all six numbers for the scope and the search, whatever chip is active (`roster.ts:346-356`).
- **Order** (`roster.ts:77-90`): `status` sorts by rank (RED_FLAG 0, CHECKIN_OVERDUE 1, OFF_TRACK 2, then CHECKIN_DUE and NEW_CLIENT together at 3, on track 4), then by name; nulls last, then id (`roster.ts:103-114`). There is no "longest overdue first" inside the overdue rank.
- **Pages:** 50 rows (`roster.ts:11`), keyset by an opaque cursor holding the sort, the direction and the last row's id (`roster.ts:116-137`). A cursor whose row has left the list is `422 INVALID_CURSOR`, "This page link has expired. Reload the list." (`roster.ts:367-369`, `clients.ts:80-86`). The server reads the whole caseload and sorts in memory for every page (`roster.ts:361-371`).
- **Errors drawn by the API, not by this design:** `404 NOT_FOUND` for a role that may not list clients (`clients.ts:71-73`); `403 COACH_REQUIRED` for "mine" without a coach profile (`clients.ts:76-78`).

Where the prototype's chips and order differ from this API, see 10.3.

### 2.3 What is built, and what is not yet (`main` at `7b028299`)

Clients is built in three pull requests (O268). **Built (pull request 386, web only):** the roster column: the veiled sky, the title row and "New client", the search plate (its order button, from 2026-12-14; first built as an order line), the tray of rows with the lens, the waiting rows, "End of the list", the notes (states 6 to 10), the scrubber, the keys of 8.2 that act on the list, and its motion (7.1 steps 1 to 4, 7.2 to 7.5, 7.9, 7.11). **Built (pull request 397, `380df2e9`, web only, O307):** the stage, the client's card, the stage light and "Open client" (5.5 to 5.9, 7.1 step 5, 7.6), and the open and back moves (7.7, 7.8), in the sidebar shell (3.2, 3.3). **Not built yet:** the whole native screen: pull request 3 of 3, held on the shared doc's native open points; those are ruled now (O409; the native notes in 3.4, 8.3 and 16 of this doc), so it can be built, on iOS only (Android is out for now, O409). Also owed: the offline pill (section 6), the address on native, a native lens with the stronger fill (shared 9.16), and the row as slots (the row still takes a prop per case; Today's rail and the roster already draw the same `GdListRow`, `GdListTray`, `GdFocusLens` and `GdWaitingRow` from `packages/ui`). As built (pull request 397), the selection is kept across a new search, chip or order while the client is in the pages that have arrived, as the file keeps it (7.4); else it falls to the first client. **Built (pull request 410, `6eff8346`, O326, O327, O329):** the card, the stage light, "Open client" and the stage's selection are removed at every width; the client page opens beside the list on desktop, and from the row on the phone; the list stays mounted under or beside the page (client page 3.2).

## 3. Layout

### 3.1 Phone, designed at 390x844

One column that scrolls, inside the phone frame (max width 520, centred). The title scrolls away with the content; the search plate pins; the dock floats over the bottom.

```
.col     position:absolute; inset: (safe-t + 12px) 16px 0       (16 px gutter, 12 px under the safe area)
#scroll  position:absolute; inset:0; overflow: hidden auto; no scroll bar; overscroll-behavior: contain;
         padding-bottom: safe-b + 96px; square at all times (B11, 2026-12-14)
  header (title row) → search plate (sticky, the order button at the end of its search row) → tray of rows → "End of the list" → empty note slot
scrubber: inside .col, outside the scroller (shared 9.19)
```

Measured at 390x844, 12 demo clients:

| Part                     | x     | y         | Width | Height  | Notes                                                                        |
| ------------------------ | ----- | --------- | ----- | ------- | ---------------------------------------------------------------------------- |
| Column / scroller        | 16    | 12        | 358   | 832     |                                                                              |
| Title row                | 16    | 12        | 358   | 52      | flex, space-between, gap 12, `min-height: 48px`, 12 below (`padding-bottom`) |
| Title "Clients"          | 16    | 18        | 77.8  | 28      | screen title 24/28 (shared 5), `ink-sky`, on the gutter                      |
| "New client" button      | 256   | 12        | 118   | 40      | 5.1                                                                          |
| Search plate             | 16    | 64        | 358   | 92      | shared 9.17                                                                  |
| Search well              | 20    | 68        | 261.8 | 44      | beside the order button, 4 apart                                             |
| Chips                    | 20    | 116       | 350   | 36      | All 66.4, Needs you 112.7, New 71.8, On track 99.1 wide                      |
| Order button             | 285.8 | 68        | 84.2  | 44      | 5.3, in the search row; the well is 261.8 wide beside it                     |
| Tray                     | 16    | 168       | 358   | 832     | `12 × 68 + 16`; 12 below the plate (shared 9.16, B12)                        |
| First row                | 24    | 176       | 342   | 68      | 8 in from the tray on each side and the top                                  |
| Its disc                 | 36    | 242       | 40    | 40      |                                                                              |
| Its name / status line   | 88    | 242 / 262 | 262   | 20 / 20 |                                                                              |
| A row's figure ("109 d") | 309.4 | +24       | 40.6  | 20      | ends 16 from the row's right edge                                            |
| "End of the list"        | 16    | 1052      | 358   | 36      | below the fold with 12 clients                                               |
| Scrubber strip           | 354   | 116       | 28    | 636     | only on a long list (shared 9.19)                                            |
| Dock                     | 16    | 768       | 358   | 64      | shared 9.3                                                                   |

The page, opened (measured, red flag client): card 16, 8, 358 × 744 (`inset: safe-t + 8px, 16px, safe-b + 92px`); strip 40, 8, 310 × 44; back button 318, 8, 44 × 44; name 40, 56, 310 × 36; sentence 40, 100, two lines (48); figure row 40, 164, 68 tall (the caption wrapped to its own line under the 48 px figure); chart caption 40, 248, 20; plot 40, 276, 306 × 112; details well 40, 408, 310 × 188 (five rows). Content width 310 (24 padding each side).

### 3.2 Desktop, designed at 1440x1000

**To be re-laid for the sidebar shell (O281).** Clients's desktop layout (3.2 and 3.3) is to be re-laid for the desktop sidebar shell (shared 9.33) under ruling O281, in a later pass; until then the measurements below describe the icon-rail layout.

**As built in the sidebar shell (pull request 397, measured at 1440x1000).** The stage keeps the file's 32 px gaps from the column's new place (`clientsStage`, `clients-layout.ts`): from 32 past the column's right edge to 32 before the window's, 636 to 1408 (772 wide). The card is 440 wide, centred in the stage at x 802; its top is level with the plate, y 100 (the column's 24 plus the shell's 76 px page header), where the file has 88 under a 64 px title row. Its height is its content's, capped at the stage's height less its top and 128 (`clientsCardHeight`). Card heights by kind, each 4 less than the file's below (the built chart caption, 5.6): due 552, on track with five rows 588, new client with one weigh-in 476, new client with none 404. "Open client" is 24 below the card, at the card's x and width (y 676 under the due card). The opened page's box is 636, 100, 772 × 876 (the stage, 24 clear of the window's bottom). The stage, card and "Open client" rows of the table below are the file's icon-rail values. **As built (pull request 410):** no card and no "Open client"; the stage's box, 636, 100, 772 × 876, holds the client page or "No client selected" (5.5).

Three parts, as Today: the dock on the left edge, the roster column, and the stage with the client in focus.

```
.col    position:absolute; top 24; left 144; width 356; bottom 0      (#scroll padding-bottom 24)
.stage  position:absolute; inset: 0 32px 0 532px
tray box (as built, O290): top 180 of the column (the shell's 76 header + 92 plate + 12 gap, B12), bottom 24 above the window; radius 28
--rh: 56px  --top: 88px  --cw: 440px
--chc: the card's content height (script: .cb height + the content's bottom padding)
--ch:  min(--chc, 100% - --top - 128px)                               (of the stage's height)
card (resting): top --top; left and right (100% - --cw) / 2; height --ch
```

Measured at 1440x1000 (the file). **As built (O290):** the column no longer scrolls on desktop. The title row and the plate keep the boxes below and stay put (the 52 px order line under them was removed on 2026-12-14, 5.3); under them the tray scrolls inside a box of its own, 144, 204, 356 × 772 at 1440x1000 (540 tall at 1024x768), computed from `clientsTrayBox` (`packages/app/src/features/clients/clients-layout.ts`): it starts 180 below the column's top, the column being 24 from the window's top (the shell's 76 px page header, the 92 px plate and the 12 px gap below it, shared 9.16; restored by B12, 2026-12-14) and ends 24 above the window's bottom, the clearance the list already had. The box carries the tray's radius, 28, so rows leave at rounded corners. It holds the tray at its full height (`count × 56 + 16`), then "End of the list"; the tray's first row is where the table puts it at scroll 0. The scrubber's strip is the box less 16 at each end: 480, 220, 28 × 740 (`clientsScrubStrip`), where the file has 480, 132, 28 × 852 (5.10).

| Part                   | x     | y         | Width     | Height   | Notes                                                                                                                                                                   |
| ---------------------- | ----- | --------- | --------- | -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Column / scroller      | 144   | 24        | 356       | 976      |                                                                                                                                                                         |
| Title row              | 144   | 24        | 356       | 64       | `min-height: 64px`, no bottom padding                                                                                                                                   |
| Title                  | 144   | 38        | 103.7     | 36       | 32/36                                                                                                                                                                   |
| "New client"           | 382   | 36        | 118       | 40       |                                                                                                                                                                         |
| Search plate           | 144   | 88        | 356       | 92       |                                                                                                                                                                         |
| Search well            | 148   | 92        | 259.8     | 44       | key cap "/" at its right                                                                                                                                                |
| Chips                  | 148   | 140       | 348       | 36       | 64.3, 114.2, 70.1, 99.5 wide; 14 px                                                                                                                                     |
| Order button           | 515.8 | 92        | 84.2      | 44       | at the end of the search row                                                                                                                                            |
| Tray                   | 144   | 204       | 356       | 688      | `12 × 56 + 16`; as built inside the tray's box, 12 below the plate (B12)                                                                                                |
| Tray's box (as built)  | 144   | 204       | 356       | 772      | O290; scrolls; radius 28; computed, not in the file                                                                                                                     |
| First row              | 152   | 212       | 340       | 56       | disc 164, 248; name 216, 248, 260 wide                                                                                                                                  |
| Scrubber strip         | 480   | 132       | 28        | 852      | long list only; as built 480, 220, 28 × 740 (O290; the box is 52 px taller since the sort line was removed, then 12 lower for the gap below the plate, B12, 2026-12-14) |
| Stage                  | 532   | 0         | 876       | 1000     |                                                                                                                                                                         |
| Stage light            | 532   | 0         | 876       | 704      | `top + ch` tall (5.9)                                                                                                                                                   |
| Card (red flag client) | 750   | 88        | 440       | 616      | as tall as its content (`--chc`), centred in the stage                                                                                                                  |
| Strip / name           | 782   | 88 / 136  | 376       | 44 / 44  | content 376 wide (32 padding each side)                                                                                                                                 |
| Sentence / figure row  | 782   | 188 / 252 | 376       | 48 / 56  |                                                                                                                                                                         |
| Chart caption / plot   | 782   | 324 / 352 | 376 / 372 | 20 / 112 |                                                                                                                                                                         |
| Details well           | 782   | 484       | 376       | 188      | rows 36 tall, 344 wide (16 padding)                                                                                                                                     |
| "Open client"          | 750   | 728       | 440       | 56       | 24 below the card                                                                                                                                                       |
| Dock                   | 28    | 352       | 84        | 296      | five items (O261): 28, 316, 84 × 368, shared 9.3                                                                                                                        |

Card heights measured by kind (1440x1000): red flag 616, overdue 556 (one-line sentence, four details rows), due 556, on track with five rows 592, new client with one weigh-in 480, new client with no weigh-ins 408. The card's height (`bottom`) moves over 390 ms on the control spring curve when the content changes.

The page, opened (measured): card 532, 88, 876 × 888 (`left: 0; right: max(0px, 100% - 900px); bottom: 24px` of the stage); the content keeps its 440 px column at the left (564 to 940); the back button at 908, 88.

### 3.3 Compact desktop, 1024 to 1279 (measured at 1100x760)

`--cw: 400px`; column `left: 128px; width: 304px`; stage `inset: 0 24px 0 456px`; veil to 460 px then nothing at 700 px; dock 16 from the left; sheet 300 wide; chips 13 px, padding `0 4px`, gap 4; card padding `0 24px 24px`, name 32/36, figure 48/48; the stand-in page note is hidden.

**As built (pull request 397, measured at 1024x768):** the stage runs from 24 past the column (248 + 304) to 24 before the window, 576 to 1000 (424 wide); the card is 400 wide at x 588, y 100; the opened page is 576, 100, 424 × 644. Not measured at 1100x760.

| Part          | x   | y   | Width | Height | Notes                                                                                   |
| ------------- | --- | --- | ----- | ------ | --------------------------------------------------------------------------------------- |
| Column        | 128 | 24  | 304   | 736    |                                                                                         |
| Search plate  | 128 | 88  | 304   | 92     | chips 52.9, 99.2, 58.3, 85.6 wide                                                       |
| First row     | 136 | 240 | 288   | 56     | name 200, 248, 208 wide                                                                 |
| Stage         | 456 | 0   | 620   | 760    |                                                                                         |
| Card          | 566 | 88  | 400   | 544    | capped by `100% - 88 - 128` = 544; its content (616) scrolls inside, with no scroll bar |
| Plot          | 590 | 336 | 348   | 112    |                                                                                         |
| "Open client" | 566 | 656 | 400   | 56     |                                                                                         |
| Dock          | 16  | 232 | 84    | 296    | five items (O261): 16, 196, 84 × 368 (shared 9.3)                                       |
| Scrubber      | 412 | 132 | 28    | 612    | as built 412, 248, 28 × 472 (O290; computed from the box, 504 tall, less 16 each end)   |

### 3.4 768 to 1023

The phone layout, centred at 520 wide. Not designed separately; not checked by anyone (16, "Not checked by anyone"). **On native (ruled, O409):** the phone layout and the floating dock at every width, tablets included; the iPad sidebar shell is issue #535.

### 3.5 Under 360 px

The chips drop to 12 px text, padding `0 3px`, gap 4 (shared 11). Nothing else changes. Not checked at 320.

### 3.6 The sky and the veil

The shared sky (shared 3) with one layer added between the pools and the grain: the **veil**, the base colour at 62% (`veil`), not glass (no edge, shadow or blur). The Today sky's 260 px top vignette is not drawn on this screen; the veil replaces it.

- Phone: the veil covers the whole screen.
- Desktop: `linear-gradient(90deg, veil 0, veil 540px, transparent 820px)` across the screen, so the roster side is veiled and the stage keeps the vivid sky (1024 to 1279: `veil 460px`, `transparent 700px`).

Why: the designer's contrast run (9.4) found rows on the bare sky at 1.85:1 (dark) and 4.09:1 (light); 62% rather than `vig`'s 50% was needed for the red status line to reach 4.5:1 in light. The owner then added the far-glass tray on top (shared 9.16); the veil stays in the file, and the owner ruled that both stay (O200; 16, item 7).

### 3.7 z-order

Back to front: sky (0); the app (1), inside it the column (title row, then the plate at `z-index: 5` within the scroller, the scrubber at 6), the full-screen note (`#note`, 3), the stage (8: the stage light at −1 inside it, the card, "Open client"); the dock (20); the scrim (50); the sheet (51). The stand-in screen for other dock items is 5 (not the design). The same stack holds on the phone: the column sets no z-index of its own, so the plate (5) and the scrubber (6) stack in the app's layer with the note (3), the stage (8) and the dock (20). The card that grows into the client's page lives in the stage, so on the phone it passes over the plate, the scrubber and the rows, and under the dock. **As built on desktop (O290):** the title row, the plate sits above the tray's box, not in a scroller, so nothing passes under the plate; the scrubber (6) stands over the box's right edge. The stage and the card are built (pull request 397, 2.3); their stacking was not measured separately.

## 4. Scrolling and pinning

**Phone against desktop (O290).** Under 1024 the list below holds as drawn: one column scrolls, the title leaves and the plate pins. From 1024 the build differs from the file: the title row and the plate stay fixed and only the tray's box scrolls (3.2). Desktop, as built (`clients-layout.ts`, `use-clients-wheel.ts`):

- The plate never pins on desktop: nothing passes under it, so it stays far glass at rest and never takes its shadow (shared 9.17).
- A new result set starts at the tray's scroll 0 (`clientsResetTop`).
- Arrow keys scroll the moved-to row into view keeping the tray's own 8 px padding clear of the box's top and bottom (`clientsScrollFor`), so the first row rests at scroll 0 and the last row shows the tray's lower edge. The drawn rule below ("plate height + 16", 32 below) was for a plate that overlapped the scroller.
- The wheel or trackpad over the title row and the plate scrolls the tray (40 px per line for a wheel that reports lines; sideways moves and a pinch are left alone). Today's rail does not do this.
- The window of drawn rows measures from the tray's own scroller.
- A search or chip that shows nobody puts its note under the plate (no tray, no scroller then); a first run and a failed load show the full-screen note.
- Crossing 1024 with the window swaps the scroller, so the list starts again at its top.

Phone, as drawn and as built:

- The title row scrolls away with the content. The plate is `position: sticky; top: 0` inside the scroller, so it pins at the column's top (12 below the safe area on the phone, 24 from the top on desktop).
- The plate changes from far glass to near glass, and takes its shadow, when `scrollTop > title row height - 1` (shared 9.17).
- **On native (ruled, O409): the top edge.** The rows scroll up under the status bar above the pinned plate, with no band and no constant added to the safe-area inset the device reports. The prototype's clip at the column's top is not drawn on native.
- Rows go out of view under the plate. The scroller stays square (B11, owner 2026-12-14 "Drop the pinned clip"), so while the plate is pinned, rows may show square in the small gaps beside its 24 px corners.
- The bottom of the list stays clear of the dock: the scroller's bottom padding is `safe-b + 96px` on the phone (the dock is 64 tall at `safe-b + 12px`), 24 on desktop.
- A new result set (search, chip or order) starts at its top: if the list was scrolled past the title row, `scrollTop` is set to the title row's height, so the plate stays pinned and the first row sits under it.
- Arrow keys scroll the moved-to row into view, keeping it `plate height + 16` px below the top and, at the bottom, 32 px (desktop) or `scroller bottom padding + 8` px (phone) above the bottom. The scroll is instant.
- Returning from a client's page, the list is exactly where it was: it is never unloaded, only faded and made inert. **As built:** the page is today's client page, a route of its own (O270), so the roster unmounts; the scroll position, the search text and the cursor are kept in memory when a client is opened and the next mount starts from them (`clients-kept.ts`). A reload starts clean.

## 5. Parts

### 5.1 Title row and "New client"

- Title "Clients" (shared type: screen title, `ink-sky`).
- "New client" (as drawn): far glass `g1` with no drop shadow, flex, gap 6, height 40, padding `0 14px 0 10px`, radius 14, 14/20 weight 500, `ink`; a transparent 2 px overhang above and below keeps a 44 px touch area; the `plus` icon at 18 px, stroke 2. It presses like every control. It opens the New client sheet (5.12). Hidden on first run, where the note's own button does the job.
- **As built (O292): "New client" is the screen's primary**, the solid lens primary of shared 9.2 in the header button's own box (`clients-new-button.tsx`): fill `lens`, the `plus` and the words in `on-lens`; 118 × 40 (measured), radius 14, padding `0 14px 0 10px`, gap 6, the `plus` at 18 px (`headerPlus`, stroke 2), 14/20 weight 500. **No shadow**: the primary's drop shadow is cut in a straight line by the phone column's edge, and this button had none. A 44 px target: the overhang is 4 px below on the phone (the column starts at the button's top edge and cuts the touch above it) and 2 px above and below on desktop. Focus ring `on-lens`, 2 px, 4 px inside (shared 12, a lens button). No hover look; the shared press (scale .96; reduced motion, no scale, opacity .8); never disabled. It goes to the existing intake, `/clients/new` (O269), in place of the stand-in sheet. A failed load keeps it; a first run hides it. It is not the shared `GdButton` (56 tall, 650, a trailing arrow); a header size on the shared button comes with the shell build (O293).

### 5.2 The search plate

The shared search plate (shared 9.17). Chips, each with a rolling count (shared 10.4): **All**, **Needs you**, **New**, **On track**. The group is named "Show"; the pressed chip is `aria-pressed="true"`. Choosing a chip narrows the list (a re-flow, 7.4) and announces the count. The counts are for the current search, whatever chip is on. **A chip whose count is 0 has its label and count dimmed to four-fifths strength (`opacity: .8`, 4.9:1 light and 7.7:1 dark, owner 2026-12-14 after the .5 of the mock measured 2.4:1 and 3.8:1) and stays in its place; the pressed chip is never dimmed, nor are any while the counts are hidden (loading), so the bar never jumps (owner, 2026-12-14).**

| Chip      | Clients in it (the file)                    | Server chip (2.2)                              |
| --------- | ------------------------------------------- | ---------------------------------------------- |
| All       | everyone                                    | `counts.all`                                   |
| Needs you | red flag, overdue, off track, **due today** | `attention`: red flag, overdue, off track only |
| New       | new clients                                 | `new`                                          |
| On track  | on track                                    | `onTrack`: on track **and due today**          |

The file and the server disagree on where a client who is due today belongs. Ruled (O200): the file's chips stand, due today counts under **Needs you**, and the server's filter and counts change to match (10.2). Counts above 999 (ruled, O200) read "1.2k" (one decimal, small k, as the week ring writes thousands); assistive technology gets the exact number.

### 5.3 The order button

Ruled by the owner on 2026-12-14, option A of the filter and sort critique ("A: order in the search row"); it replaces the sort line (a 52 px band under the plate), and with it his 2026-12-10 placement of the sort at the right of a line of its own. Source: `.ord` in `.srow` of the approved mock (`.agent-notes/mock-clients-filter-sort-v1`, option A).

One button at the end of the search row, level with the search well: a well of its own (`well` fill, the well's inset shadow, radius 20), 44 tall, padding `0 12px 0 10px`, inline flex, gap 6, 84.2 wide with "Urgent", 78.9 with "A to Z" (the width follows the word; the search well takes the rest of the row, 4 px apart as the plate's gap). The `sort` icon 14 px, stroke 2.2, then one word at 13/20 weight 500, `ink`: **"Urgent"** (the status order) or **"A to Z"** (the name order). The word rolls from its end (`GdRoll`, `anchor="end"`, shared 10.4); it is set fresh, with no roll, until the first answer. A press switches between the two orders, re-flows the list (7.4) and announces "Order: {label}", with the labels "Most urgent first" and "Name, A to Z". Its name is "Order: {current}. Change to {other}", so it states the order now and what a press does. It is a 44 px target; the focus ring is the default 2 px `focus`, 2 px inside the well. Hidden with the plate when there is no roster to show.

The order is no longer written out in full on the screen: a sighted coach reads it from the word, the list and the button's name. The 52 px the line took goes to the list on both layouts.

### 5.4 The roster

The shared list tray, list row and lens (shared 9.16), with Clients' values: tray without a drop shadow, rows edge to edge, 68 px on the phone and 56 on desktop, discs on far glass, the lens with its lift shadow. **As built (O291, O292):** the lens is stronger and neutral (no accent tint): fill `rgba(255,255,255,.6)` light, `rgba(255,255,255,.104)` dark (the approved `thumb` at .8 of its alpha), ring `inset 0 0 0 1px rule` in place of `edge`; shared 9.16 has the values. A row's focus ring is the row's own: 2 px `focus`, 2 px inside, radius 20 (shared 9.16). The list is a `ul` with `role="list"`, named "Clients, N shown"; the lens is its first item, `role="presentation"` and hidden.

**A row**, left to right: the disc (initials, shared 9.4's rule); the name (one line, ellipsis, `ink-sky`; 650 on the selected row on desktop); the status line (one line, ellipsis; shared 9.16); the figure, only for an overdue client (`ink-sky`, `ink` on the lens). The file sets `ink-sky` on the name and the figure although the rows lie on the far-glass tray, where shared section 5 says text uses `ink`; the two match in light and differ in dark (`#ffffff` against `#f4f8f7`). Keep or change is the owner's call (open point 21); until he rules, build the file's value (shared 5 notes the exception).

| Status (`status.code`) | Status line                                         | Icon (14 px) | Line colour        | Family (dot, light)   | Figure  |
| ---------------------- | --------------------------------------------------- | ------------ | ------------------ | --------------------- | ------- |
| RED_FLAG               | "Red flag"                                          | `flag`       | `flag`, weight 500 | flag                  | none    |
| CHECKIN_OVERDUE        | "Check-in overdue"                                  | `clock`      | `over`, weight 500 | overdue               | "{N} d" |
| OFF_TRACK              | "Off track"                                         | `se`         | `over`, weight 500 | overdue               | none    |
| CHECKIN_DUE            | "Check-in due today"                                | `clock`      | `ink-2`            | draft                 | none    |
| NEW_CLIENT             | "New client"                                        | none         | `ink-2`            | draft                 | none    |
| null (on track)        | "Next check-in {date}" (or "On track" with no date) | none         | `ink-2`            | clear (`--c` `ink-2`) | none    |

Dates read "Today", "Yesterday", "Tomorrow" (lower case inside a sentence) or "Wed 9 Dec". A row's name for assistive technology: "{name}. Check-in overdue by {N} day(s)" for overdue; "{name}. On track. {status line}" for on track; "{name}. {status line}" otherwise. Rows carry `aria-posinset` and `aria-setsize`; the selected row on desktop carries `aria-current="true"`.

**"End of the list"**: after the last row, centred, 13/20 `ink-2`, 16 px above it (padding-top 16; measured 36 tall). Hidden when the list is empty.

**Long lists:** shared 9.16. In the file a page of 50 arrives 520 ms after a row of it comes within 4 rows of the viewport (a stand-in for the network); the full height is known at once from the count.

### 5.5 The client's card

**As built: no card at any width (O327, O329, pull request 410).** The owner removed the step through the card: "i think 2 steps to get to client detail are kinda useless". Desktop: a click on a row, or Enter or Space on a focused row, opens the client page beside the list at once (client page 3.2); on arrival nothing is selected, and the page's box holds the shared empty note (shared 9.7, without its button) with the title "No client selected" and the line "Pick a client from the list to see their details.", centred in the box (636, 100, 772 × 876 at 1440x1000). Phone: a tap grows the row straight into the client page (7.7). Sections 5.5 to 5.9 record the approved file's card and are not built; the client page draws its own figure, chart and details well (client page 5.5, 5.6).

Today's card object (Today doc 3.6) holding one client, on mid glass `g2`, radius 28, `overflow: hidden`, flex column. Its content scrolls inside it (`overflow: hidden auto`, no scroll bar) when it is taller than the card. Padding `0 24px 24px` (desktop ≥ 1280 `0 32px 32px`; 1024 to 1279 `0 24px 24px`). Each fact once: the strip says the status, the sentence what it means, one figure, then the chart, then the rest in one well.

1. **Strip**, 44 tall (Today's is 36): the status icon (16 px, stroke 2.2) and words, 14/20 650 in the family's colour, gap 8, no wrap. The colours: red flag `flag`; overdue and off track `over`; due and new `draft`; on track `ink-2` (the Clients file gives the clear family `--c: ink-2`, which has no text token of its own). A new client has no icon: the words start at the strip's left edge (the 8 px gap is only between items). On the opened page only, the back button at its right (5.8).
2. **Name**, 4 below the strip: 32/36 display 650, `−.025em` (desktop ≥ 1280: 40/44; 1024 to 1279: 32/36); at most two lines, then an ellipsis (`-webkit-line-clamp: 2`, `overflow-wrap: anywhere`); the full name in the `title` attribute.
3. **Sentence**, 8 below: 16/24 `ink-2`, at most 36 characters wide, `text-wrap: pretty`.
4. **Figure row**, 16 below, when there is a figure: baseline-aligned, wrapping, gap `0 8px`: the figure 48/48 display 650 `−.03em` (desktop ≥ 1280: 56/56; 1024 to 1279: 48/48), the unit 20/24 display 650, the caption 14/20 `ink-2`. A caption that does not fit wraps to its own line (measured on the phone for "−3.1 kg since the goal began").
5. **Weigh-in chart**, 16 below (5.6).
6. **Details well**, 20 below (5.7).

**Copy per status** (from the file):

| Status    | Strip                       | Sentence                                                                          | Figure, unit, caption                         |
| --------- | --------------------------- | --------------------------------------------------------------------------------- | --------------------------------------------- |
| Red flag  | `flag`, "Red flag"          | "A check-in raised a red flag. Open the client to review it."                     | weight                                        |
| Overdue   | `clock`, "Check-in overdue" | "The check-in has not been started.", with "Long overdue. " in front past 30 days | days overdue, "day" or "days", "since {date}" |
| Off track | `se`, "Off track"           | "Progress is off track for the goal."                                             | weight                                        |
| Due       | `clock`, "Check-in due"     | "A check-in is due today."                                                        | weight                                        |
| New       | none, "New client"          | "No check-in yet. The first is due {date}."                                       | weight                                        |
| On track  | `check`, "On track"         | "Nothing is waiting."                                                             | weight                                        |

"Weight" is the latest weight to one decimal, unit "kg", caption "{−/+}{change} kg since the goal began" (the minus is U+2212), "no change since the goal began" at 0, "first weigh-in" when there is no change figure. A client with no weight has no figure row. **As built (ruled, O200)**, the caption follows the weigh-in series (10.2): "first weigh-in" exactly when the series has one point; with an active goal and two or more, the change "since the goal began"; with two or more and no active goal, "latest weigh-in" (proposed default, O200; no approved file draws it); with none, no figure row.

### 5.6 The weigh-in chart on the card

Not built since pull request 410 (5.5): there is no card. The shared chart and its axes stay, drawn by the client page (client page 5.5).

The shared weigh-in chart (shared 9.18). The Clients file draws its own column (flat 7% `ink` area, `edge` baseline, 13/20 caption); ruled (O200), the build uses Today's values on both screens (the `ink` .12 → 0 gradient area, the `rule` baseline, the 12/16 500 caption), and keeps the 112 px plot, the end dot in the family's colour (on track: `ink-2`). Heights measured from the file elsewhere in this doc use its 13/20 caption; the built caption line is 4 px shorter. The owner's words: "the client open modal should contain a related suitable graph too".

- Caption left "Last 8 weigh-ins". Caption right, only for an overdue client, "latest **{X} kg**": an overdue card's figure is days, so the chart says the weight. For every other status the figure row already says the weight, so the caption's right side is empty.
- When the chart is drawn, the details well's "Weight" row is dropped, so the weight is said once.
- Full axes with ticks (ruled, O313; shared 9.18): kg ticks on the left and a date under every weigh-in, inside the same 112 px plot box, so the card keeps its height. At 1440 the box is 372 × 112 and the data layer 332 × 90. Measured with Onest: a two-digit date ("12 Nov") is 42.1 px wide, so 8 weigh-ins one step (47.4 px) apart do not all fit with the 6 px gap and four show (the first, the last and two between); 7 or fewer all show. Each weigh-in keeps its date from the progress series, printed "4 Nov" (the year only outside the series' year).
- Named `role="img"` "Weight over the last 8 weigh-ins, latest {X} kilograms" in the file; as built (O200, dates added with the axes, O313), the shared name "Weight over the last N weigh-ins, {first date} to {last date}: X to Y kilograms" (shared 9.18). With 2 to 7 weigh-ins the caption reads "Last N weigh-ins" (shared 9.18).
- Where the series comes from (ruled, O200): the card asks for its one client from the existing per-client progress endpoint and takes the last 8 weights, fetched as soon as a row is selected or hovered (as built, pull request 397: on selection only, not on hover; the weights of vitals and of check-ins in the API's order, nulls skipped, the last 8; within a day the weight entered last comes last, O671, client page doc 5.5); until it arrives the chart's place shows one skeleton bar of the chart's exact height, so nothing shifts (proposed default, O200; no approved file draws it).
- It draws in each time the card's content is drawn (selecting, opening): 520 ms after 120 ms (shared 9.18). As built (pull request 397): not when the card comes back from a client's page, where it is drawn at rest until the selection moves.
- A failed series (ruled, O307): the chart's place says "Couldn't load weigh-ins." with "Try again", which asks for the series again.
- Too few weigh-ins: the shared no-data state, caption "Weigh-ins", "One weigh-in so far" with its dot at the line's start, or "No weigh-ins yet". Measured: one weigh-in, plot 72 tall (phone 40, 256, 310 × 72), pill 144 × 24, dot at x 36; none, pill 128 × 24 ("No weigh-ins yet", desktop, client 28 in the many-clients set).

### 5.7 The details well

Not built since pull request 410 (5.5): there is no card. The client page's details well is client page 5.6.

One recessed well (shared 4): radius 16, padding `4px 16px`, `well` fill and the well shadow, 20 below the chart, labelled "Details". A list of rows, each `min-height: 36px`, flex, space-between, items centred, gap 16, 14/20; a 1 px `rule` above every row but the first. Label `ink-2`, not shrinking; value weight 500, right-aligned, no wrap, gap 8 to a chip.

| Row           | When                                               | Value                                                                                                                                                                                                                                                                            |
| ------------- | -------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Goal          | always                                             | "Lose weight", "Gain weight", "Maintain", "Recomposition", or "Not set"                                                                                                                                                                                                          |
| Last check-in | always                                             | its date, or "None yet"                                                                                                                                                                                                                                                          |
| Adherence     | when there is a last check-in and a rating         | 1 to 5 in the formatter's words (O403, "Check-in doc words": they apply everywhere): "Off plan", "A few days", "About half", "Most days", "Every day". The file wrote "Mostly off plan", "Partly on plan", "Mostly on plan", "Fully on plan"; superseded                         |
| Weight        | overdue, with a weight, and no chart drawn         | "{X} kg", with ", {±change} since start" when there is a change                                                                                                                                                                                                                  |
| Next check-in | not overdue, not due, not new, and there is a date | its date                                                                                                                                                                                                                                                                         |
| Plan          | always                                             | "Version {n}" and the raised chip (shared 4): "Published" with a filled 6 px dot; "Draft" or "Needs review" with a hollow dot (1.5 px ring); or "None yet". The chip's text is `ink` (inherited) and the dot draws in it (`currentColor`), so both dots are `ink` in both themes |

### 5.8 The back button (opened page only)

Not built (5.5): the client page's own back button closes it (client page 5.1).

Today's turn-button seat with a cross: absolutely placed at the strip's right, `right: -12px`, 44 × 44, `ink-2`; a 28 px round seat on `field` with `inset 0 1px 0 edge-lo, inset 0 0 0 1px edge`; the `x` icon 16 px, stroke 2.2. Named "Back to clients". Focus ring offset −6 px, round. Escape does the same. Not built (pull request 397): opening lands on the real client page (7.7), so there is no stand-in page and no back button.

### 5.9 Desktop: the stage light and "Open client"

Not built since pull request 410 (5.5): no stage light and no "Open client"; with no page open the stage holds "No client selected".

- **Stage light:** behind the card (`z-index: −1`), a box from the stage's top, `top + ch` tall, holding one radial pool per family (`inset: 10% 0 -10%`, round, `radial-gradient(closest-side, pcm, transparent)`). The selected client's family shows at `need-a` (the clear light at `need-a × .7`); the others at 0. Colour changes crossfade over 500 ms `linear`. Family per status: red flag → flag light; overdue and off track → overdue light; due and new → draft light; on track → clear light (shared 2.4).
- **"Open client":** the shared primary button (shared 9.2) in the file; as built and ruled (O307), the quiet far-glass button with a trailing right arrow, since O292 keeps "New client" as the screen's one solid primary. 56 tall, the card's width, 24 px below the card (`top: top + ch + 24px`), "Open client" and a `right` arrow; `aria-keyshortcuts="Enter"`, `title="Enter"` (as built there is no `title`: the shared button has no such prop). Its `top` moves with the card's height over 390 ms on the control spring curve. Hidden (opacity 0 over 240 ms, no input) while loading, while a page is open, and when there is no client to show. As built: it fades in 200 ms after the card's deal (`CLIENTS_STAGE.open`).

### 5.10 The scrubber

The shared scrubber (shared 9.19) at the column's right edge. Ruled (O200): it stays, with the API change that lets a drag reach any page (10.2). A selection haptic ticks each time its word changes (shared 10.7). **As built on desktop (O290):** the strip belongs to the tray's box, the box less 16 at each end (480, 248, 28 × 712 at 1440x1000; `clientsScrubStrip`), and the thumb, drag, jump, show and hide and bubble work over the box's own scroll range (shared 9.19). The phone uses the shared strip. The scrubber is in the page from the column's first layout, hidden, so its first showing fades like the later ones. While a drag passes over pages, a page is read once the drawn window has rested on it for 120 ms, each page once; the bubble keeps its last word over rows that have not arrived. Haptics: not on the web. Its words: "Red flag", "Overdue", "Off track", "Due", "New", "On track" in urgency order; the first letter of the name in name order.

### 5.11 The dock

The shared dock (shared 9.3), Clients selected (`aria-current="page"`). It rises in 120 ms into the first entrance.

### 5.12 The New client sheet (stand-in)

**As built (web, S08):** this stand-in is replaced by the Continue sheet of the [intake doc](../intake/design.md), 5.19. With no drafts, "New client" opens the empty intake at once.

A stand-in for the intake flow (S08, not designed), on the shared sheet (shared 9.6) with one field well (shared 9.11): title "New client"; hint "Stand-in for the intake flow. Nothing is saved."; one required field "Full name" with the red asterisk; Cancel and "Start intake". An empty submit shows "Enter the client's full name." under the well (the field takes `aria-invalid`, focus stays). Typing withdraws the error. "Start intake" closes the sheet and announces "Stand-in: the intake flow would start here." Measured at 390x844: sheet 8, 584, 374 × 252. In the product "New client" goes where intake starts (`/clients/new`, S08); whether that is this sheet or a screen is S08's to design.

## 6. States

The file's proto panel lists six (populated, loading, first run, error, end of list, many clients). Its script draws fourteen more. All twenty:

| #   | State                           | What shows                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| --- | ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Loading                         | The roster's own rows as waiting rows (shared 9.16): 9 on the phone, 12 on desktop. The plate is `aria-busy`, its counts hidden. The order button shows. Desktop: "No client selected" in the page's box, or the open client's page (as built, pull request 410; the file's card skeleton below is not built). No spinner. The file's load lasts 700 ms. As built, the hidden counts keep the last figures the coach saw (below), so the labels do not move |
| 2   | Populated                       | Sections 3 to 5, 12 demo clients                                                                                                                                                                                                                                                                                                                                                                                                                            |
| 3   | Many clients                    | 300 demo clients; chips read 300, 49, 8, 243; the scrubber appears on scroll                                                                                                                                                                                                                                                                                                                                                                                |
| 4   | Loading the next page           | Rows whose page has not arrived are waiting rows in place; they fade in when the page lands (shared 9.16). Also what a far scrubber jump shows                                                                                                                                                                                                                                                                                                              |
| 5   | End of the list                 | "End of the list" after the last row                                                                                                                                                                                                                                                                                                                                                                                                                        |
| 6   | First run, no clients           | Title only (no "New client", plate, order button or tray). The full-screen note: `users` disc, "No clients yet", "Add your first client to start their plan.", `btn2` "New client" (opens 5.12). Desktop: no card, no light. Measured title of the note at y 361 (390x844) and 439 (1440x1000), centred on the screen. Centred in the page's note box (shared 9.7, 2026-12-23)                                                                              |
| 7   | Error                           | As 6 but: `alert` disc, "Can't load your clients", "Check your connection, then try again.", `btn2` "Try again" (back to loading)                                                                                                                                                                                                                                                                                                                           |
| 8   | No matches for a search         | In the column under the plate (the end line hidden), the shared empty note, `min-height: 300px`: `search` disc, "No matches for “{query}”" (the query cut at 22 characters with "…"), "Check the spelling, or try fewer letters.", `btn2` "Clear search". Measured box 16, 156, 358 × 300 (phone)                                                                                                                                                           |
| 9   | No matches inside a chip        | When the search matches clients outside the chip: `search` disc, "No matches in {chip}", "{N} other client matches “{query}”." or "{N} other clients match “{query}”.", `btn2` "Show all {N}" (back to All, keeping the search)                                                                                                                                                                                                                             |
| 10  | Empty chip, no search           | `check` disc; "Nobody needs you" with "Every check-in is in hand."; "No new clients" or "Nobody is on track yet" with "This list fills on its own."; `btn2` "Show all {N}"                                                                                                                                                                                                                                                                                  |
| 11  | Long names                      | Row: one line, ellipsis. Card: two lines, then ellipsis, the full name in `title`                                                                                                                                                                                                                                                                                                                                                                           |
| 12  | Desktop selection               | As built (O327): the lens under the open client's row, its name 650, the client page beside the list. On arrival nothing is selected and the stage says "No client selected"; a client leaving the list is not replaced by another                                                                                                                                                                                                                          |
| 13  | Search with a value             | The clear button shows; the key cap hides (desktop)                                                                                                                                                                                                                                                                                                                                                                                                         |
| 14  | Plate pinned                    | Near glass and its shadow (shared 9.17). Phone only as built: on desktop the plate never pins (O290, section 4)                                                                                                                                                                                                                                                                                                                                             |
| 15  | Scrubbing                       | The scrubber's thumb widens to the lens colour and the bubble names the place (shared 9.19)                                                                                                                                                                                                                                                                                                                                                                 |
| 16  | Client page open                | Phone: the client page over the screen (grown from the row, 7.7); the list faded, inert and still mounted. Desktop: the client page beside the list (client page 3.2)                                                                                                                                                                                                                                                                                       |
| 17  | Chart, one weigh-in             | 5.6 (client 7 in the 12)                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| 18  | Chart, no weigh-ins             | 5.6. No client in the default 12 has none; in the 300 set clients 28, 60, 72 and 164 do                                                                                                                                                                                                                                                                                                                                                                     |
| 19  | New client sheet, and its error | 5.12                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| 20  | Reduced motion; dark theme      | Section 7.11; the shared dark tokens                                                                                                                                                                                                                                                                                                                                                                                                                        |

**Desktop card skeleton** (state 1; not built since pull request 410): a column, flex 1, 14 px from the top, bars on `field`, radius 8, breathing: 30% × 16; 64% × 32, 20 above; 92% × 16, 14 above; 40% × 44, 20 above; one taking the free height up to 200, 24 above.

**Not drawn:**

- A failed next page (ruled, O200): its waiting rows stop breathing and the first reads "Couldn't load more." with a "Try again" text button (proposed default, O200; no approved file draws it). **As built:** a scrubber jump lands mid-page, where the first row is out of view, so the message and "Try again" are on the page's first row and on every sixth row after it (`FAILED_EVERY_ROWS`, `clients-pages.ts`); the page's other rows wait without breathing; the message row is a list item; while "Try again" runs the page waits again.
- **Counts while loading (as built).** The whole roster's four counts are kept in local storage (`gymos.clients.counts.v1`, four numbers only, no names; the end of a session clears them) and a loading plate's hidden counts take their width, so the labels do not move when the same figures arrive. On data every count is set to 0 for one commit that is never painted, then to its value, so it still rolls up from 0 (7.1 step 2). On the very first load nothing is stored and the labels move once, as the file's do.
- **A new answer while scrolled past the first page (as built).** The last settled pages stay until the first page of the new answer lands; no later page is read before that, and none past the new count. A later page never shows another page's rows: past the first page, rows wait until their own page lands.
- `422 INVALID_CURSOR` (the list changed under the cursor), ruled (O200): the app reloads the list from the top by itself, keeping the chip and the search; no message.
- Offline (ruled, O200): with rows showing, they stay, with Today's quiet pill "Offline. Showing the last update." (proposed default, O200; no approved file draws it) (Today 4.7); with nothing loaded, the error note (state 7). **As built (web, issue 578):** on the phone the pill has its own row under the title, 12 above the plate, and folds as the Inbox's (shared 9.29); on desktop it is level with the title, over the client's page, as Today's, so nothing moves. It shows only for a lost connection, never for a server error. The live region says the pill's words and, once back, "Back online." (shared 9.29). On a computer the pill stands at the top right, beside "New client"; the owner's answer: "Keep it there (Recommended)" (O656).
- A role that may not read a field (null fields, 2.2), ruled (O200): that line is left out; a missing goal or plan still reads "Not set" or "None yet", as the file has.
- Counts above 999 in the chips: ruled (O200), "1.2k" (5.2).

## 7. Motion, moment by moment

Values at normal speed (`k = 1`). Shared springs and easings: shared 10. The list moments are shared 10.9; the order and the Clients values are here.

### 7.1 First entrance

1. Loading (state 1) while data loads. Controls jump to place on first layout (no transition) and their transitions return on the next frame. The title, "New client", the plate and its order button have no entrance of their own: they are on screen from the first frame of loading. The plate's counts are hidden while it is busy and show as a cut when the data arrives, then roll (step 2).
2. On data: every count is set to 0, then to its value, so it rolls up (shared 10.4); the order button's word is set fresh (no roll).
3. Rows arrive: the waiting rows are removed at once (no fade) in the same frame, and the first 16 real rows enter in list order, 28 ms apart, from opacity 0, `translate: 0 8px`, `scale: .96`, on the layout spring (492 ms). **Where a row at .96 sits (as built, as the file draws it):** the file places a row by `transform: translateY(i × row height)` and animates `scale` on top, and `scale` also scales the place, so a row at .96 sits `i × row height × .04` nearer the list's top (the twelfth row on the phone, index 11, enters about 30 px higher than `translate: 0 8px` alone gives: `11 × 68 × .04` = 29.9, computed). Built so for entering, arriving and leaving rows (`clientsScaleDy`, `clients-motion.ts`).
4. "End of the list" fades in over 240 ms, `min(16, rows) × 28 + 120` ms in, eased on the script's `OUT` (`cubic-bezier(.22,1,.36,1)`), as are the arriving rows of 7.4; the re-flow's end line is linear.
5. Desktop (the file; not built since pull request 410, which draws no card: "No client selected" is in place from the first frame): the skeleton in the card is replaced by the client's content at once (no fade), and the card is dealt in from `translate: 0 46%`, `scale: .94`, opacity 0, on the card spring (440 ms `cubic-bezier(.3,1.4,.5,1)`); "Open client" fades in over 240 ms, 200 ms in. The chart draws in (520 ms after 120 ms).
6. The dock rises (shared 9.3), 120 ms in, on the first load only.

Not under reduced motion: rows, card and dock appear at once.

### 7.2 Press

Shared 9.2 on every control; rows press to .98 and, under a finger, after 70 ms (shared 9.16). On the phone a pressed row also brings the lens under it; on release the lens lets go (opacity 240 ms).

### 7.3 Typing in the search

Every keystroke re-runs the search in the file (no debounce) and re-flows the list (7.4). **As built (ruled, O200):** the search runs 250 ms after the last key press (proposed default, O200; no approved file draws it), and at once on Enter or on clearing. The rows on screen stay until the new ones arrive (no skeleton); if the answer takes over 400 ms (proposed default, O200; no approved file draws it) the old rows dim to half opacity. Chip counts keep their old numbers and roll to the new ones. 600 ms after the last keystroke the live region announces the count. The address is updated (8.3). The clear button arrives on the first character (shared 9.17).

### 7.4 Re-flow (search, chip, order)

Shared 10.9: leavers out by 90 ms; 70 ms in, stayers slide over 240 ms on `out` and arrivals fade in over 260 ms from scale .96; the end line last (hidden for 60% of 420 ms, then in). Counts and the order button's word roll. The chip thumb slides (shared 9.1). If the list was scrolled, it returns to its top first with the plate pinned. If the result is empty, the rows leave and the empty note arrives (opacity 240 ms, scale .96 → 1 on the card spring, 440 ms). On desktop, if the selected client left the list, the first client is selected and the card changes (7.6); as built (O327) nothing else is selected and the open page stays.

**As built:** a row that leaves is already out of React's tree, so an inert copy, hidden from assistive technology, plays the exit at its old place: opacity over 90 ms `ease-out`, scale to .96 over 140 ms on `out`, removed at 160 ms (`CLIENTS_MOTION.reflow.leave`). A row that leaves mid-slide fades from the slide's end. When the result is empty the tray goes at once with its rows, as in the file. On a chip change the count stays the last answer's until the new answer lands, so the old rows stay and the ones that stay slide. A row whose place changes again mid re-flow starts its new slide from where it is, after a fresh 70 ms wait; a row whose place does not change keeps its running slide. Under reduced motion arriving rows and the end line fade over 120 ms (the end line hidden for its first 60%).

**Interruptions.** Nothing queues; a new change takes over from where things are. A keystroke during a re-flow re-runs it: rows still sliding are retargeted from their current place (a fresh 240 ms slide after a fresh 70 ms wait), rows already leaving keep leaving, and new arrivals fade in after 70 ms. A chip, search or order change during the first entrance re-flows the rows that are still entering. Rapid arrow keys on desktop (the file; as built, O327, arrows only move focus and change nothing): the lens is retargeted on every key (its transition runs from where it is), the card's content stays faded until 120 ms after the last key and then shows only the last client (each key cancels the previous swap), and each key restarts the card's dip. Opening and going back ignore further opens and closes while they run (shared 9.20); opening during the 440 ms entrance is not guarded (14.2).

### 7.5 Scroll and the plate

The title leaves with the content (no script). The plate pins and becomes near glass as a cut, its shadow over 240 ms. **As built:** phone only; on desktop the plate never pins (O290). The pinned shadow is the far `shadow` (9.17), on a layer of its own that outlives the glass swap; the near glass keeps its edge ring at rest and pinned (the file drops the ring at rest; 9.17 keeps it). The scrubber fades in on a long list (shared 9.19). Any scroll cancels a pending row press.

### 7.6 Desktop: selecting a client

**As built (O327, pull request 410):** there is no selection apart from the open client. A click on a row, or Enter or Space on it, opens its page: the pane fades in over 240 ms `linear` while "No client selected" fades out over the same 240 ms; inside the pane the page's own arrival plays (client page 7.2). With a page open, another row switches in place (client page 7.4). Up and Down move focus between rows and open nothing (the coordinator's call, O327). Focus (the ring) and selection (the lens on the open client's row) are separate. Reduced motion: both fades 120 ms. The file's selection moves below are not built.

The file: a click on another row (or an arrow key):

1. The lens slides to the row (390 ms, control spring curve; a jump past one viewport cuts).
2. The card's content fades toward 0 (opacity, 240 ms, default `ease`); 120 ms in, when it has reached about .2 (computed), the new client's content replaces it, scrolled to its top. The content box is the same element, so the fade reverses from where it was: the new content rises from about .2 back to 1, and the browser shortens a reversed transition in proportion, so this takes about 193 ms on `ease` (computed from the CSS reversing rule). At the same time the card dips to `scale: .985` at 30% and back to 1 over 416 ms (`ease-out`).
3. The card's height eases to the new content over 390 ms on the control spring curve; "Open client" moves with it.
4. The stage light crossfades to the new family over 500 ms `linear`.
5. The new chart draws in (520 ms after 120 ms).
6. Live region: "{name}. {status line}."

Reduced motion: the content is replaced at once; the card's height cuts (reduced motion limits transitions to opacity, background colour, colour and visibility) and only the light fades, over 120 ms.

### 7.7 Opening a client

The shared open-client move (shared 9.20). Phone: from the tapped row (radius 20) to the page (radius 28), 492 ms on the layout spring, the content in by 35%; the list fades out (240 ms) and goes inert. Desktop: from the card on the stage to the widened page, 492 ms, the content still. Then focus goes to the back button and the live region says "{name}. Client page, stand-in." (the real page, S04, says its own). **As built (pull request 397, O270):** the move lands on today's client page at `/clients/{id}`, which takes focus and says its own words; the stand-in's back button, words and Escape are not built. A second open while one runs is ignored. Reduced motion: the column and the card fade out over 120 ms, then the route changes.

**As built (O327, O329, pull request 410):** no card at any width. Phone: a tap opens `/clients/{id}` at once and the client page's own pane runs the open-client move (shared 9.20) from the row's box (radius 20) to its rest (16, 8, 358 × 744, radius 28), 492 ms on the layout spring, position and size, the content fading in by 35%; the column fades out over 240 ms and stays mounted, faded and inert. Desktop: the pane fades in beside the list (7.6). Reduced motion: the pane fades in over 120 ms, no move.

### 7.8 Back to the list

The reverse (shared 9.20). Phone: content out by 45%, the card fades over its last 25% onto the lens, which waits under the row for 492 + 700 ms. Desktop: back to the resting card. The list fades back in (240 ms). Focus returns to the row. Live region: "Back to clients."

**As built (pull request 410, O329):** Phone: the back button, Escape and the browser's Back shrink the client page's pane into the row (content out by 45%, the pane held to 75% then faded, radius 28 to 20); the column fades back in as it starts; then focus is on the row, the lens waits under it and the live region says "Back to clients.". For the browser's Back the Clients layout keeps the page drawn until its move has run. A row the list no longer draws is a cut. Desktop: the pane fades out over 240 ms `linear` while "No client selected" fades back in, then the route changes; the browser's Back cannot wait, so the pane goes at once and the note fades in; focus returns to the row that was open, or to the search when the list no longer holds it. Reduced motion: a 120 ms fade.

**Before (pull request 397, replaced by pull request 410):** only the browser's Back plays it (the list's history entry carries the opened client); reaching the list any other way is a cut. The rows are drawn at rest, with no row entrance, and the column fades in over 240 ms; "Open client" fades in as the move starts; the row is scrolled into view, then focused. If the client page has not landed within 5 s, the list comes back. Reduced motion: a cut, with the focus, the words and, on the phone, the lens for 900 ms.

### 7.9 Scrubbing

Shared 9.19: thumb widens (140 ms), bubble scales in (390 ms control spring curve), the list jumps without animation, far rows arrive as waiting rows and fade in (240 ms) when their page lands.

### 7.10 The sheet

Shared 9.6 and 9.11: in 400 ms `out`, out 180 ms; focus to the field 60 ms after opening; back to the opener on close.

### 7.11 Reduced motion

Shared 10.6 and 10.9: no entrance, no row slide, no chart draw-in, no card dip; the lens and the scrubber cut; counts crossfade; open is a 120 ms fade, back a cut with the lens under the row for 900 ms on the phone (as built, pull request 410: back is a 120 ms fade of the page, 7.8); a press dims to .8 and does not scale.

### 7.12 Slow motion

The file's 5x control multiplies every duration and delay. A judging tool only.

## 8. Interactions and keys

### 8.1 Pointer and touch

| Gesture                               | Where                         | Result                                                                                   |
| ------------------------------------- | ----------------------------- | ---------------------------------------------------------------------------------------- |
| Tap                                   | Row, phone                    | Opens the client (7.7)                                                                   |
| Press and hold                        | Row, phone                    | The lens under it after 70 ms; a scroll cancels                                          |
| Click                                 | Row, desktop                  | Opens its page beside the list, or switches the open page in place (7.6; as built, O327) |
| Hover                                 | Row, desktop                  | `hover` fill (not on the open client's row)                                              |
| Tap                                   | The client page's back button | Back to the list (7.8)                                                                   |
| Tap                                   | Chip                          | Narrows; announces the count                                                             |
| Tap                                   | Order button                  | Switches the order                                                                       |
| Tap                                   | Clear search                  | Empties the search, keeps focus in it, announces the count                               |
| Tap                                   | "New client"                  | Opens the sheet (5.12)                                                                   |
| Drag the thumb, or press on the strip | Scrubber                      | Scrolls, or jumps then scrolls (shared 9.19)                                             |
| Tap                                   | A note's button               | "Clear search", "Show all {N}", "New client", "Try again"                                |
| Tap                                   | Dock item                     | Another screen (closes an open page at once)                                             |

### 8.2 Keyboard

| Key                                          | Result                                                                                                                                                                                                                                                                   |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `/` (not while typing in the search)         | Focuses the search and selects its text                                                                                                                                                                                                                                  |
| Down / Up arrow (also while in the search)   | Moves to the next or previous client, scrolling it into view (section 4). Desktop (as built, O327): moves focus only and opens nothing. Phone: the lens shows under it for 4000 ms and the name and status are announced. If focus was on a row, it moves to the new row |
| Enter, in the search or with nothing focused | Phone: the client under the lens, or, with no lens, the first result. Desktop (as built, O327): nothing; a row opens by its own Enter, Space or click                                                                                                                    |
| Enter or Space on a row                      | The row's click: opens the client (desktop and phone)                                                                                                                                                                                                                    |
| Escape                                       | In order: closes the sheet; else goes back from an open page; else clears the search; else leaves the search field                                                                                                                                                       |
| Tab / Shift-Tab                              | Normal order (9.3)                                                                                                                                                                                                                                                       |

Keys other than Escape are ignored while the sheet or a page is open, on another screen, or with Command, Control or Alt held.

**As built:** the screen listens in the capture phase, because react-native-web's text input stops a keydown from bubbling; so Down, Up and Escape work with focus in the search. Enter in the search is left to the field's own submit, so a client opens once. An arrow pressed on a focused row steps from that row, not from the selection. Until pull request 2 (2.3), opening (Enter, a click on the selected row, a tap on the phone) is plain navigation to `/clients/{id}`, today's client page (O270), with no move. Since pull request 397, opening plays 7.7's move first, and Escape does not go back from an open page (the open page is the real client page). Since pull request 410 (O327): on desktop, Down and Up move focus only, Enter in the search or with nothing focused does nothing, and a row's Enter, Space or click opens it; on the phone the keys are as above. With focus in the list the list's keys win; elsewhere the client page's keys apply (client page 8.2).

### 8.3 The page address

The file keeps search, chip and order in the address fragment. **As built (owner, 2026-12-25, B34):** they are query parameters, `/clients?show={attention|new|onTrack}&sort=name&q={query}`, each left out at its default and replaced in place, so a choice adds no Back step. A search is cut to 120 characters, the most the server takes; an unknown chip or order is ignored. This replaces O200's answer that the search stays out of the address. The selection is not kept.

- The parameters stay on the open client's address and its sections (`/clients/{id}/progress?show=attention`), so a refresh there keeps the list beside it. The list stays mounted as a client opens and closes (B35), so a choice made beside an open client is still there when it closes, by its Back button or the browser's Back, and focus returns to the row (7.8).
- Pressing Clients in the menu starts fresh, from another page, on the filtered list and with a client open (owner, 2026-12-25, B35); the browser's Back brings the choices back with the address. `clientsKeepsChoices` holds the rule: the list keeps its choices when a client closes by Back, and on a client address with none of its own; otherwise it follows the address.
- Web and phone use one hook, `useAddressParams` (`packages/app/src/lib`). On web it reads and writes the address. On the phone it reads and sets the route's own parameters, so `gymos://clients?show=attention` opens on that chip, also when the list is already open; leaving the tab keeps them, because the tab keeps its screen (O419).

An open client adds one history step, so the browser's Back closes it. On the phone apps the system back gesture closes an open client first. **On native (ruled, O409):** a row opens the client's hub by a system push, so the iOS edge swipe is the back move; the grow-from-row move (shared 9.20) waits for client page v2 on native (S05 PR D). Back from the Clients root goes to Today.

## 9. Accessibility

### 9.1 Names

| Element      | Name or role                                                                                                     |
| ------------ | ---------------------------------------------------------------------------------------------------------------- |
| Search       | `role="searchbox"`, label "Search clients by name", `aria-keyshortcuts="/"`, controls the list                   |
| Clear        | "Clear search"                                                                                                   |
| Chips        | group "Show", buttons with `aria-pressed`                                                                        |
| Order button | "Order: {current}. Change to {other}"                                                                            |
| List         | `role="list"`, "Clients, {N} shown"; rows `aria-posinset`, `aria-setsize`                                        |
| Row          | 5.4; `aria-current="true"` on the open client's row (desktop; on arrival none); waiting rows hidden and disabled |
| Stage        | `main`, `aria-live="off"`; as built not `main` (the shell's frame is the page's `main`, pull request 397)        |
| Card         | `article`, named by the client's name (not built since pull request 410)                                         |
| Chart        | `role="img"`, 5.6 (the no-data note is read as text)                                                             |
| Details      | `section` "Details"                                                                                              |
| Back         | "Back to clients"                                                                                                |
| Open client  | its words, `aria-keyshortcuts="Enter"` (not built since pull request 410)                                        |
| Scrubber     | hidden (keys move through the list instead)                                                                      |
| Dock         | navigation "Main"                                                                                                |
| Sheet        | dialog, modal, labelled by "New client"                                                                          |

### 9.2 Announcements (polite)

"{N} clients." / "{N} client." or "{N} matches for {query}." / "{N} match for {query}." (600 ms after typing, and on a chip or clear); "Order: {label}"; "{name}. {status line}." (selection, arrow keys); "{name}. Client page, stand-in." (open; the real page's words are S04's); "Back to clients."; "Stand-in: the intake flow would start here." As built (pull request 397), opening says nothing of its own: the client page takes over (7.7). As built (pull request 410): "No client selected" is said once when it first shows and again when a page closes.

The count is not announced on load; a filter restored from the address is shown by the pressed chip (WCAG 4.1.3: status messages are for changes; owner ruling, 2026-12-15). On desktop, "No client selected" is still said once when it first shows (above).

### 9.3 Focus order

Title row's "New client"; the search; the clear button (only with a value, `tabindex` 0, else −1); the order button; the four chips; the rows in list order; desktop: "Open client"; the dock. With a page open the column is `inert`; focus is on the back button. **As built (pull request 410):** no "Open client"; on desktop the list stays live beside the open page and focus stays in the list after a click; on the phone the column is `inert` under the page. With the sheet open the app is `inert`. Focus rings: shared 12; rows −2 px, clear −8 px, order button 2 px inside, back −6 px round, the search well −2 px on any focus. **As built (`clients-web-css.ts`, `gd-parts-web-css.ts`):** the column and the full-screen note carry these rings in place of the app's old global ring: the default 2 px `focus`, 3 px inside; a chip 2 px inside; a row 2 px inside on its 20 px radius (the row's own rule, shared 9.16, on Today too); the order button 2 px inside its well; the clear button 8 px inside, round; a note's lens button and "New client" `on-lens`, 4 px inside (O292). The dock keeps its own.

### 9.4 Contrast

The designer computed every pair against its worst backdrop (method in shared 12) for **v1**, where rows lay on the veiled sky without the tray. The owner's v2 put the rows on a far-glass tray over the veil; the pairs below that sit on the tray were not recomputed, nor was dark checked after his edits (16, "Not checked by anyone"). The designer's figures:

| Pair                                                                            | Light               | Dark                | Needs   |
| ------------------------------------------------------------------------------- | ------------------- | ------------------- | ------- |
| Row name, title, sort label, figure (v1: veiled sky)                            | 11.17               | 8.23                | 4.5     |
| Row status line, end line (v1: veiled sky)                                      | 6.27                | 5.61                | 4.5     |
| Red flag line and icon (v1: veiled sky)                                         | 4.71                | 5.54                | 4.5     |
| Overdue and off track line and icon (v1: veiled sky)                            | 5.19                | 6.14                | 4.5     |
| Scrubber thumb (non-text)                                                       | 4.05                | 4.24                | 3       |
| Row name on the lens                                                            | 15.39               | 5.79                | 4.5     |
| Status line and figure on the lens (`ink`)                                      | 15.39               | 5.41                | 4.5     |
| Red flag line on the lens (light) / its icon only (dark)                        | 6.48                | 3.90                | 4.5 / 3 |
| Overdue line on the lens (light) / its icon only (dark)                         | 7.15                | 4.32                | 4.5 / 3 |
| Initials, "New client" on far glass (as built: initials only)                   | 14.36               | 11.96               | 4.5     |
| Chip label, unselected, plate at rest                                           | 8.05                | 8.73                | 4.5     |
| Chip label, selected, on the thumb                                              | 16.31               | 7.96                | 4.5     |
| Search text / placeholder (before O256), plate at rest                          | 13.04 / 7.31        | 14.31 / 10.45       | 4.5     |
| Chip label, unselected, plate pinned (worst case)                               | 5.99                | 5.49                | 4.5     |
| Search placeholder (before O256), pinned                                        | 5.47                | 7.61                | 4.5     |
| Card name, figure / sentence, caption                                           | 12.65 / 7.10        | 7.36 / 5.37         | 4.5     |
| Card strip: red flag / overdue, off track / due, new                            | 5.33 / 5.88 / 5.85  | 5.30 / 5.89 / 5.86  | 4.5     |
| Well label / value                                                              | 6.46 / 11.52        | 7.50 / 10.27        | 4.5     |
| Plan chip text                                                                  | 15.49               | 7.74                | 4.5     |
| Scrubber bubble text                                                            | 10.68               | 7.53                | 4.5     |
| Sheet title / hint / error                                                      | 15.58 / 8.74 / 6.56 | 12.47 / 9.10 / 8.98 | 4.5     |
| Primary label (as built, "New client" on `lens`, O292)                          | 15.71               | 17.51               | 4.5     |
| Dock label, unselected, over a solid field of ink (cannot occur under its blur) | 3.62                | 4.27                | 4.5     |

As built, "New client" was measured on the screenshot's pixels at six sky hours (6, 9, 13, 17, 20, 23): 15.71:1 light and 17.51:1 dark at every hour, since the fill is solid (build log, fix round 4). Not computed: the chart caption and note pill on the card (both `ink-2`, 13 px), the dashed line (decorative), the lens's 1 px edges.

### 9.5 Other

Touch areas: rows 68 (phone) and 56 (desktop) tall, chips 44 with the overhang, order 44 × 84, clear 44, back 44, "New client" 44, dock 56. Status is always words, with an icon where the status needs the coach, never colour alone.

## 10. Data mapping and API changes

Rule (ruling O178): only what the database already holds; an API may change or be added; no new table or column.

### 10.1 What `GET /v1/roster` already gives

| Element                                       | Field                                                                                                   |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Initials, row name, card name                 | `name`                                                                                                  |
| Row status line, card strip, sentence, family | `status.code` (5.4 table)                                                                               |
| Row figure, card figure for overdue           | `status.daysOverdue`; the card's "since {date}" is `nextDueOn`                                          |
| "Next check-in {date}" (on track)             | `nextDueOn`                                                                                             |
| Card figure (others)                          | `weightKg`; its caption from `weightChangeKg` ("since the goal began")                                  |
| Goal                                          | `goalPreset`                                                                                            |
| Last check-in, Adherence                      | `lastCheckInOn`, `lastAdherence` (1 to 5, words in 5.7)                                                 |
| Next check-in row                             | `nextDueOn`                                                                                             |
| Plan row and chip                             | `plan.version`, `plan.status`                                                                           |
| Chips and counts                              | `status` = `attention`, `new`, `onTrack` (none for All); `counts.all`, `.attention`, `.new`, `.onTrack` |
| Order                                         | `sort=status` or `sort=name`, `dir=asc`                                                                 |
| Search                                        | `q`                                                                                                     |
| Pages, the list's full height                 | `nextCursor`; the height from the chip's count                                                          |

Unused by this design: `counts.redFlag`, `counts.overdue`, the other five sorts, `dir=desc`, `scope`.

### 10.2 Changes needed (no database change)

1. **The weigh-in series for the chart.** The roster row has only the latest weight (`roster.ts:260-275`). The chart needs up to the last 8 weights (`vitals.weight_kg`, `vitals.recorded_at`, rows not replaced, as `roster.ts:271`). Ruled (O200): read for the one client on the card from the existing per-client progress endpoint (5.6), so this item needs no API change. The options were: add them to the roster row, or read them for the one client on the card from `GET /v1/clients/{clientId}/vitals` (`apps/api/src/routes/vitals-goals.ts:20-39`, the history newest first, typed today only as an open object list) or from `GET /v1/clients/{clientId}/progress` (Today doc 8.3). The chart's empty states key off the series' length (shared 9.18).
2. **The scrubber's jump to a far page.** Pages are keyset only (`roster.ts:116-137`, `:367-371`): to show row 240 the client must walk every page before it. A jump needs a page that is not the next one: an offset, or "the page holding position N". The server already sorts the whole list in memory (`roster.ts:361-371`), so the cut is cheap. Without it the scrubber can only reach loaded pages. Ruled (O200): the scrubber stays and the API makes this change.
   **Owed API work (ruled, O200). None of it needs a database change.** (a) Item 35: the roster's `attention` chip and its count include CHECKIN_DUE (10.3). (b) Item 36: the `status` order ranks due today before new and sorts overdue by days, longest first (10.3). (c) Item 41: the roster can return the page holding a given position (item 2 above).

3. **The list moves to `/v1/roster`.** The shipped screen reads `GET /v1/clients` (2.1), which has no paging, no server chips and a 200-client cap. The build uses `useRoster` and the roster prefetch (2.2). This is an app change, not an API change.

### 10.3 Where the file and the API disagree

The file's demo data stands in for the API and gets two rules wrong against the code:

- **Due today.** The file puts a client who is due today in **Needs you** (`FILT.attention` includes `due`). The API counts and filters them under **On track** (`roster.ts:186-192`, `attention.ts:6`). Ruled (O200): the server's `attention` chip changes (CHECKIN_DUE counts as needing the coach); the file's chips stand.
- **Most urgent first.** The file orders red flag, overdue (longest first), off track, due, new, on track, then name. The API orders red flag, overdue, off track, then due and new **mixed by name**, then on track, with **no** longest-overdue-first (`roster.ts:77-90`). Ruled (O200): the file's order stands (red flag, overdue longest first, off track, due today, new, on track, then name A to Z), with the API change to the status rank and the days-overdue tie-break.

Smaller points: the file's chart test (a change figure exists) is a stand-in for "two or more weigh-ins" (shared 9.18); `weightChangeKg` is latest weight minus the active goal's start weight, so it is null when there is no active goal (or no weight, or no grant), not when there is only one weigh-in; neither the chart test nor the "first weigh-in" caption can be read from it; the caption follows the series' length (ruled, O200, 5.5).

## 11. What was left out, and why

| Left out                                                                                              | Why                                                                                                        |
| ----------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Client photos, tags, favourites, pins, bulk actions, last message, snooze                             | Not in the database (ruling O178)                                                                          |
| An archive view                                                                                       | Archived status is in the database (`packages/db/src/schema/enums.ts:20`); left out because of ruling O684 |
| The Mine / All coaches switch                                                                         | One coach for now (ruling O179)                                                                            |
| The S03 spec's table columns, row hover quick actions (Check-in, Log vitals), five of the seven sorts | Too many numbers; one thing in focus (the designer, kept by the owner)                                     |
| Red flag and Overdue as their own chips                                                               | Both lead "Needs you" in the default order                                                                 |
| Group headers by status                                                                               | They would say the chips' counts twice                                                                     |
| A card per row, a blur per row                                                                        | The rejected board look; cost                                                                              |
| A still of Today behind the Today dock item                                                           | Stand-in only                                                                                              |
| Adding the typed name to the list after "Start intake"                                                | Stand-in only                                                                                              |

## 12. His words, and the rulings this design records

On the first Clients prototype, in his words:

- "the list needs a background similar to the Today page client list. overall padding looks a bit too tight, specially on a mobile device"
- "make sure the updated padding since its app wide should apply to other pages too where needed"
- "the client open modal should contain a related suitable graph too"
- "need to have a state for when there is no or insufficient check-ins to show on a graph". Asked how, he picked "Short plot area with a note (Recommended)".

Approving it: "looks good to me. write the design docs. keep updating the shared/global design docs when needed. the design docs need to be very detailed down to pixel level and each animation and its values too so that any agent can quickly pick it up and implement the components and pages with minimal effort. review if that stands true for the existing and design docs for this client page."

What he changed on the designer's v1 (paraphrase of the main session's record, all in the file): the roster on one far-glass tray (28 corners, 8 px padding) as Today's desktop list; a 16 px phone gutter (was 8) and a 12 px top inset; the title on the gutter; 12 px under the title; a 52 px sort line with 12 px side padding; rows 68 px on the phone (were 64) and 56 on desktop; row text 12 px in on the left and 16 on the right; the weigh-in chart on the card, its caption and its no-data state; the "Weight" row dropped where the chart's caption says the weight.

Rulings this design follows: O178 (only what the database can back), O179 (one coach), O182 (the language), O184 (all screens designed before any is built), O186 (models; no reviewer agent for a mock). The rulings for this approval are recorded in [`../../rulings.md`](../../rulings.md) by the coordinating session.

## 13. Acceptance

Layout and type match the prototype to the pixel on each platform at 390x844 and 1440x1000 (and 1100x760 for the compact desktop). Motion matches the values here and recorded clips of the prototype. Glass is judged by eye per platform (ADR-0022). Android below 12 gets solid surfaces. The S03 spec's performance budgets apply (1,200 DOM nodes at most at any roster size; the file keeps about 21 to 27 rows in the page).

## 14. Notes on the file

### 14.1 Where the designer's v1 notes and the file disagree

The file wins in each case:

- Row height on the phone: notes 64, file 68. Row padding: notes `0 16px 0 8px`, file `0 16px 0 12px`.
- Phone gutter: notes 8 (implied by the v1 layout), file 16; the plate pins 8 below the safe area in the notes, 12 in the file.
- Title row: notes "48 + 8 px gap", file 48 with 12 below.
- Order line: notes 44 high, file 52 with 12 px side padding (the line is removed, 2026-12-14, 5.3).
- The list: notes "rows lie flat on the sky, no card"; file one far-glass tray (the owner's edit).
- The card: notes have no chart; the file has the weigh-in chart and its no-data state, and drops the "Weight" row where the chart's caption says the weight.
- Contrast: the notes' row figures are for rows on the veiled sky (9.4).
- The no-data sentence: the owner's option read "One weigh-in so far. The trend starts with the second"; the file says "One weigh-in so far".

### 14.2 Behaviours of the file to know before building

- The prototype's demo order and chips assume rules the API does not have (10.3).
- The file searches on every keystroke; the shipped screen debounces 300 ms; the designer's notes suggest about 150 ms and keeping the previous rows until the answer arrives. Ruled (O200): 250 ms, keeping the previous rows (7.3).
- The card's content height is measured by script on desktop (`--chc`) after every content change and on resize.
- The scrubber and the end-of-list control are fed by local pages; a real far jump needs 10.2 item 2.
- Opening a client during the 440 ms entrance starts the flight from wherever the card is; the file does not guard it (designer's notes).

## 15. React Native equivalents, in one place

From the designer's notes, kept where the file agrees: rows `@shopify/flash-list` (or a tuned `FlatList`) with fixed item sizes (ruled, O409: a tuned `FlatList` with fixed row sizes, no new dependency; 150 or more clients scroll in it); row entrance `entering` with `withDelay(i × 28, withSpring({stiffness: 260, damping: 28}))` for the first 16; re-flow `LinearTransition`, `FadeOut.duration(90)`, `FadeIn.delay(70)`; press `Pressable` with `unstable_pressDelay={70}` and `withSpring({stiffness: 380, damping: 32})`; the lens a shared `translateY` with the control spring; the plate `stickyHeaderIndices` or an `Animated.ScrollView` header with the `BlurView` mounted only while pinned; the card change `withTiming` opacity and `withSpring` height; the open-client move one `Animated.View` with animated `top/left/width/height` and `borderRadius` from `measure()`, `withSpring({stiffness: 260, damping: 28})`; the chart `strokeDashoffset` through `useAnimatedProps`; the scrubber a Gesture Handler `Pan` with `scrollToOffset({animated: false})`; counts two stacked `Animated.Text`; reduced motion `useReducedMotion()`. Web-only techniques and their stand-ins: `backdrop-filter` → expo-blur `BlurView`; `color-mix` → pre-mixed constants; `linear()` → a real spring; `clip-path` → `strokeDashoffset`; `:has()` focus styles → `onFocus` state; `inert` → `importantForAccessibility` and `pointerEvents`; the address fragment → router state.

## 16. Open points

For the owner. Each gives the prototype's current choice.

**The designer's nine questions (all ruled on 2026-12-05, O200):**

1. **Keep the scrubber?** Ruled (O200): kept, with the far-page API change (10.2).
2. **The four chips.** Ruled (O200): the file's chips; due today under Needs you; the API changes (10.2).
3. **"Next check-in {date}" on calm rows.** Ruled (O200): kept as the file has it.
4. **Adherence words.** Ruled (O200): kept as the file has them.
5. **"Off track" sentence.** Ruled (O200): kept as the file has it.
6. **Desktop: a click selects, a second click opens.** Ruled (O200): kept (a double click or Enter opens too).
7. **The 62% veil behind the roster.** Ruled (O200): kept under the tray.
8. **The dock over moving rows.** Ruled (O200): kept unchanged.
9. **Counts above 999 in the chips.** Ruled (O200): "1.2k" (5.2).

**Not checked by anyone:** Safari; a real phone; 768 to 1023 px; screen-reader audio; frame rate with 300 clients; the zero-weigh-in card on screen (it is in the 300 set, clients 28, 60, 72, 164; measured here headless, never looked at); the dark theme after the owner's edits.

**Raised while writing this doc:**

10. The default order: ruled (O200), the file's order with the API change (10.3).
11. Where the weigh-in series comes from: ruled (O200), the per-client progress endpoint (5.6).
12. The caption "first weigh-in": ruled (O200), from the series' length (5.5).
13. The search debounce: ruled (O200), 250 ms, keeping the previous rows (7.3).
14. A failed next page, `422 INVALID_CURSOR`, offline, null fields: ruled (O200), section 6 "Not drawn".
15. Haptics on opening a client and on scrubbing: ruled (O200), none on opening, a tick on the scrubber (shared 10.7).
16. The shared open points this screen raised (tray and lens, chart values, 2 to 7 weigh-ins, tabular figures, bar radius): all ruled (O200), see the shared doc. Still open there: the empty note's two title colours (shared 28) and the native points (shared 20 to 22, 24, 25, 27, 29, 30, 32, 33); shared 19, 23, 26 (dock and list) and 31 are ruled (O409).
17. **System back on the open page:** ruled (O200, 8.3): the system back gesture (and the browser's Back) closes an open client first. On native: ruled (O409), a system push and the system back, the back move waits for client page v2 on native; on web whether it plays the back move of shared 9.20 or cuts is not specified in the prototype.
18. **The soft keyboard over the list:** with the phone search focused, the scroller's bottom padding, the scrubber's bounds and the dock's place. Ruled (O409), on native: the dock goes away while the keyboard is open, the scroller's bottom padding is the keyboard's height plus 8, and the scrubber's bounds follow (shared 9.3, open point 26).
19. **Refresh and live changes:** pull to refresh, a refetch on returning to the screen, and the motion when a client's status changes while the list is shown. Ruled (O409), on native: pull to refresh with no haptic, a refetch when the tab regains focus, and a row whose status changes re-flows with the re-flow motion (7.4). On web the pulse's polling refreshes the roster, as before.
20. **The page address on the router:** ruled (O200), 8.3.
21. **The row text on the tray:** the file sets the row's name and figure in `ink-sky` though they sit on the far-glass tray (5.4; shared open point 33). The file does this; keep or change is the owner's call.
