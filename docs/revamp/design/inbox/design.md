# Inbox and 404 (S12): Glass Deck design

**The prototype wins.** [`prototype.html`](prototype.html) in this folder is the approved design, a byte-for-byte copy of the v3 file (sha256 `41c0126db587ce2f8754f6aabef09d2b91892906feb20d0b66b6acc7a5dc7c96`; the same file is [`../../screens/inbox.html`](../../screens/inbox.html)). Where this text and the file disagree, the file wins. Open it with `#404` or `#404-out` in the address to start on a 404.
**The proto controls are not the design.** The dashed "proto" pill and its panel (screen, theme, replay entrance, the states, long list, long text, a new notice arriving, dock count 120, slow motion, reduced motion, reset, time of day) and the dashed "glass" pill (the glass tuner, which scales the glass tints, blur and saturation and keeps its setting in the browser under `glass-tuning`; at its default every multiplier is x1.00) only exist to judge the prototype. Build none of it. The stand-in screens behind the dock items, a notice's link and the 404's buttons, with their "Back to Inbox" and "Back to the 404" buttons, are not the design either.

- **State:** approved 2026-12-09 by the owner: v1 "Approve as drawn" (O257), v2 "Approve as drawn" (O261) with O258 to O260 and O262 to O264, and v3 "Final, go on" (O267).
- **Shared parts:** colour (with `veil`), sky, glass, type, spacing, radii, icons, the segmented control, buttons and press, the dock and its count (9.3), the avatar token's initials rule (9.4), the empty note (9.7), skeletons (9.8), the list tray, row and lens (9.16), the search plate (9.17, here without its search well), the round header button's seat (9.21), the notice row, unread mark and swipe (9.28), the offline pill (9.29), motion (10, with 10.12 for the Inbox moments), breakpoints and accessibility are in [`../shared/design.md`](../shared/design.md) ("shared" below). This file names them and adds only what is the Inbox's and the 404's.
- **How values were found:** read from the file's CSS and JavaScript. "Measured" means read from the file's layout in headless Chromium (Playwright from `apps/web`) at the stated size, after the fonts had loaded (`document.fonts.check` true for Onest and Schibsted Grotesk), with no safe areas, on 2026-12-09 by the docs writer unless a figure is credited to the designer's notes. "Computed" means worked out from the file's own CSS or script. Anything the file does not give says "not specified in the prototype" and is listed under [Open points](#16-open-points).
- **Superseded:** the S12 spec's look and its Inbox rules 1 and 4 ([`../../screens/s12-inbox-404.md`](../../screens/s12-inbox-404.md): the Inbox reached from the bell inside Today's stack, opening it clearing the bell's count, one sentence per row, the F8 illustrations, and "Back to Today" and "View clients" on the signed-out 404), where they conflict with this file and the rulings (O182, O184, O257 to O264, O267). The spec's routes, owned paths, tests and performance budget stay the record.
- **Glass.** Every value and contrast figure here is at the approved glass tokens as they stood before O265 (shared 4.1). O265's multipliers (opacity x0.50, blur x0.25, saturation x1.00) are applied by their own pull request, which recomputes the contrast table; this doc does not apply them.
- **Desktop shell.** O266: the owner asked for other desktop shells; until he picks one, the Inbox keeps the left dock and the column of 3.2, and a later shell pull request may replace O263's column.

## 1. Purpose

The Inbox is the coach's list of things that need doing: a red flag, an overdue or due check-in, a blocked plan, a client off track. It is read in a glance and cleared calmly. It is one of the five dock screens (O258), not a page pushed from Today, so it has no back button.

The idea, from the designer's notes and kept by the owner: one far-glass tray of notices, as the Clients roster lies in one tray (shared 9.16), cut into day groups. A notice row says who, what, the one thing to do, and when; an unread notice is louder (a bold name, the state in its colour, a dot) and a read one quiet. The dot is also the way to mark one notice read without opening it. One count, every unread notice, is shown on the "Needs action" chip and on the dock (O259, O262).

The 404 is the deck with its top card missing: two far-glass cards behind an empty, dashed place holding "404", one sentence and the ways back. Built on web (pull request 399, merged `3a76abaf`); native is not built, and the build log's entry "the 404 on web" lists where the build departs from this text.

## 2. The real flow today (code on `main`)

Line references are to `main` at 42257a8d. **As built (pull request 398, `7b028299`, O310):** the Inbox is built on web; 2.1 and 2.2 record the code before it, with its changes noted.

### 2.1 The shipped screens

- **Inbox route:** web `apps/web/app/(coach)/notifications/page.tsx` renders the notifications screen (`packages/app/src/features/notifications/index.tsx`, 105 lines). It reads `useNotifications()` (`index.tsx:33`), shows an `ErrorState` "Could not load alerts." with retry (`:48`), a "Mark all read" ghost button (`:61`), an `EmptyState` "No alerts" (`:68`), and orders rows with HIGH priority first (`:74`); a row with a `deepLink` is a link (`:93`). No groups and no filters. **As built (pull request 398):** web's route renders the Glass Deck Inbox (`packages/app/src/features/inbox/inbox-screen.tsx`) in the sidebar shell; native still renders the old screen, which `apps/mobile` imports.
- **The bell (removed: web in pull request 391, native in pull request 541, with `native-bell.tsx`, `use-bell.ts` and `bell.ts` deleted):** the shell's bell (`packages/app/src/features/shell/app-shell.tsx:51`, `shell-bell`) opened the Inbox. Its count was unread notices beyond those seen when the Inbox was last open, kept per account on the device (O72). O258 replaces the bell with the fifth dock item, and O262 replaces that count rule with every unread notice, narrowed by O309 to every unread notice of a kind the Inbox shows.
- **404:** web `apps/web/app/not-found.tsx` renders `NotFoundScreen` (`packages/app/src/features/not-found/index.tsx`), with "This screen isn't on the roster" (`:134`) and "View clients" (`:148`); native `apps/mobile/app/+not-found.tsx`. The shipped code draws one 404 for signed in and signed out (the designer's notes).

### 2.2 The notifications API the design is built on

- **Table** `notifications` (`packages/db/src/schema/ops.ts:17-31`): `id`, `recipient_user_id`, `type`, `priority` (`HIGH` or `NORMAL`), `payload` (jsonb), `deep_link`, `read_at`, `created_at`.
- **Types** (`packages/modules/src/notifications/index.ts:4-12`): `CHECKIN_DUE`, `CHECKIN_OVERDUE`, `OFF_TRACK`, `RED_FLAG`, `PLAN_NEEDS_REVIEW`, `PLAN_PUBLISHED`, `MILESTONE`, `SYSTEM`.
- **Writers and their payloads:**
  - `CHECKIN_OVERDUE`, HIGH, by the daily check-in roll (`packages/modules/src/maintenance/checkins-roll.ts:157-168`): `checkInId`, `clientId`, `clientName`, `overdueDays` (the count on the day it was written); link `/clients/{id}/check-in`. One per check-in and recipient.
  - `RED_FLAG`, HIGH, at check-in (`packages/modules/src/coaching/checkins.ts:284-290`): `clientId`, `clientName`, `flags`; link `/clients/{id}`.
  - `OFF_TRACK`, NORMAL, at check-in (`checkins.ts:292-297`): `clientId`, `clientName`, `verdict` (`ADJUST_TARGETS` or `ADHERENCE_FOCUS`); link `/clients/{id}`.
  - `PLAN_NEEDS_REVIEW`, HIGH (`packages/modules/src/nutrition/dietary.ts:214-219`): `clientId`, `planId`, `violation` (`code`, `foodId`, `allergen`, the allergen a code without its `allergen:` prefix, `dietary.ts:257-261`); link `/clients/{id}/plan`. **No client name.**
  - `CHECKIN_DUE`: in the enum; **nothing writes it** today. As built (pull request 398): the daily check-in roll writes it (`checkins-roll.ts`).
- **Routes** (`apps/api/src/routes/notifications.ts`): `GET /v1/notifications` (the latest 50 for the user, newest first, `index.ts:33-39`; typed in the contract only as an open object list), `GET /v1/notifications/unread-count` (`{count}`), `POST /v1/notifications/{id}/read`, `POST /v1/notifications/read-all`. The pulse (`GET /v1/pulse`, `apps/api/src/routes/today.ts:70-83`) carries `unreadCount`. **As built (pull request 398):** the list is typed in the contract (`Notification`) and each item carries `clientName` (the payload's, or the client row's for a plan-blocked notice) and `overdueDays` (today's count for an overdue check-in, clamped at 0; null for other kinds). The list, the unread count and "Mark all read" cover only the kinds the Inbox shows (`INBOX_NOTIFICATION_TYPES`, O309). No schema change.

## 3. Layout

### 3.1 Phone, designed at 390x844

One column that scrolls, inside the phone frame (max width 520, centred). The title scrolls away with the content; the filter plate pins; the dock floats over the bottom.

```
.col     position:absolute; inset: (safe-t + 12px) 16px 0       (16 px gutter, 12 px under the safe area)
#scroll  position:absolute; inset:0; overflow: hidden auto; no scroll bar; overscroll-behavior: contain;
         padding-bottom: safe-b + 96px; border-radius: 24px 24px 0 0
  head (title, min-height 52, 12 below) → offline pill (folds) → filter plate (sticky) → tray (12 below the plate)
  → "The latest 50 notices" → note slot (in the flow)
```

The head is 52 tall (40 of `min-height` would do for the title alone): v3 set 52, the height Clients' head has with its button in it, so the title does not move on a dock switch (measured: Inbox and Clients titles both at 16, 18).

Measured at 390x844, the file's 7 notices, "Needs action" on (4 unread):

| Part                      | x     | y   | Width | Height | Notes                                                                 |
| ------------------------- | ----- | --- | ----- | ------ | --------------------------------------------------------------------- |
| Column / scroller         | 16    | 12  | 358   | 832    |                                                                       |
| Head                      | 16    | 12  | 358   | 52     | `min-height: 52px`, `padding-bottom: 12px`                            |
| Title "Inbox"             | 16    | 18  | 65.5  | 28     | screen title 24/28 (shared 5), `ink-sky`, on the gutter               |
| Filter plate              | 16    | 64  | 358   | 44     | 5.3                                                                   |
| Chips                     | 20    | 68  | 171.1 | 36     | "Needs action 4" 119.7, "All 7" 51.5                                  |
| "Mark all read"           | 249.7 | 68  | 120.3 | 36     | ends 4 from the plate's right edge                                    |
| Tray                      | 16    | 120 | 358   | 456    | 12 below the plate; `2 × 36 + 4 × 92 + 16`                            |
| Group label "Today"       | 24    | 128 | 342   | 36     | its text at x 36, y 142                                               |
| First notice row          | 24    | 164 | 342   | 92     | 8 in from the tray on each side                                       |
| Its disc                  | 36    | 178 | 40    | 40     | 20 in from the tray, 14 down                                          |
| Its name                  | 88    | 178 | —     | 20     | width up to the time                                                  |
| Its time ("2 h ago" etc.) | —     | 178 | —     | 20     | right edge 350, 24 from the tray's edge                               |
| Its status line           | 88    | 198 | 262   | 20     | wraps; `padding-right: 20px`                                          |
| Its action line           | 88    | 222 | —     | 20     | 4 above it                                                            |
| Its mark button           | 324   | 186 | 44    | 44     | the 8 px dot centred at 346, 208 (on the status line), right edge 350 |
| Second group label        | 24    | 440 | 342   | 36     | "This week"                                                           |
| Dock                      | 16    | 768 | 358   | 64     | shared 9.3; five items 70 × 56                                        |
| Dock count                | 197   | 775 | 18    | 18     | "4"; 30.1 wide at "99+"                                               |

A notice row is as tall as what it says: 92 with one status line (`14 + 20 + 20 + 4 + 20 + 14`), 20 more for each extra status line (measured 132 for a three-line status in the long-text state). A long name stays one line with an ellipsis.

### 3.2 Desktop, designed at 1440x1000

**To be re-laid for the sidebar shell (O281).** The Inbox's desktop layout (3.2 and 3.3) is to be re-laid for the desktop sidebar shell (shared 9.33) under ruling O281, in a later pass; until then the measurements below describe the icon-rail layout.

**As built in the sidebar shell (pull request 398, measured at 1440x1000).** Built as Clients: the column at the shell's content edge, x 248, y 24, `min(680px, 100% - 264px)` wide (`inbox-layout.ts`), under the shell's 76 px page header with the 48/52 title (shared 9.33), so the plate is at y 100 and the tray at 156; the pinned plate stands at y 12. Everything inside the column keeps this section's values (measured: chips 130.6 and 57.1 wide; "Mark all read" 130.3 wide, ending 4 from the plate; rows 664 × 56). The figures below that place the column at 144, the 64 px head and the 32/36 title describe the icon rail.

The dock at the left edge and one column that starts where Clients' column starts (O263): left 144, top 24, as Clients (`docs/revamp/screens/clients.html`, measured by the designer: title at 144, 38 on both).

```
.col    position:absolute; top 24; left 144; width min(680px, 100% - 176px); bottom 0   (#scroll padding-bottom 24)
head    min-height 64, no bottom padding; title 32/36
```

680 is the designer's width (O263 left it to the designer): a desktop row is one line (name and status, action, time, dot) and needs the room (v3 notes, choice 2). From 1024 px up the rule always gives 680 (computed: `100% - 176` is 848 at 1024).

Measured at 1440x1000:

| Part              | x          | y         | Width       | Height  | Notes                                                           |
| ----------------- | ---------- | --------- | ----------- | ------- | --------------------------------------------------------------- |
| Column / scroller | 144        | 24        | 680         | 976     |                                                                 |
| Head              | 144        | 24        | 680         | 64      |                                                                 |
| Title             | 144        | 38        | 87.3        | 36      | 32/36                                                           |
| Filter plate      | 144        | 88        | 680         | 44      |                                                                 |
| Chips             | 148        | 92        | 187.7       | 36      | 130.6, 57.1 wide; 14 px                                         |
| "Mark all read"   | 689.7      | 92        | 130.3       | 36      |                                                                 |
| Tray              | 144        | 144       | 680         | 312     | `2 × 36 + 4 × 56 + 16`                                          |
| Group label       | 152        | 152       | 664         | 36      |                                                                 |
| First row         | 152        | 188       | 664         | 56      | one line of columns, 5.5                                        |
| Its disc          | 164        | 196       | 40          | 40      | centred                                                         |
| Its name / status | 216        | 196 / 216 | 325 to 345  | 20 / 20 | the action column's width sets theirs                           |
| Its action        | 565 to 585 | 206       | 95.2 to 115 | 20      | right edge 680; "Start check-in" 115 wide, "Open client" 95.2   |
| Its time          | 696        | 206       | 104         | 20      | right-aligned with 24 of right padding, so its text ends at 776 |
| Its mark button   | 774        | 194       | 44          | 44      | dot centred at 796, 216, right edge 800 (16 in from the row)    |
| Dock              | 28         | 316       | 84          | 368     | shared 9.3, five items 76 × 72                                  |
| Dock count        | 72         | 475       | 18          | 18      |                                                                 |

### 3.3 Compact desktop, 1024 to 1279 (measured at 1100x760)

`.col { left: 128px; width: min(680px, 100% - 152px) }`; dock 16 from the left; chips and "Mark all read" 13 px. Everything else as 3.2, moved 16 left. **As built (pull request 398):** the column starts at 248 here too, `min(680px, 100% - 264px)` wide; not measured at 1100x760.

| Part            | x     | y   | Width | Height | Notes                  |
| --------------- | ----- | --- | ----- | ------ | ---------------------- |
| Column          | 128   | 24  | 680   | 736    |                        |
| Title           | 128   | 38  | 87.3  | 36     |                        |
| Filter plate    | 128   | 88  | 680   | 44     | chips 123.7, 55.5 wide |
| "Mark all read" | 679.7 | 92  | 124.3 | 36     |                        |
| First row       | 136   | 188 | 664   | 56     | name at 200            |
| Dock            | 16    | 196 | 84    | 368    | top 166 at 1024x700    |

At 1280x800 the column is 144, 680 wide and the dock 28, 216 (measured).

### 3.4 768 to 1023

The phone layout, centred at 520 wide (measured at 768x1024: column 140, 12, 488 wide; the dock 204, 948, 360 × 64, items 70.4 wide).

### 3.5 Under 360 px

Chips 12 px, padding `0 8px`, gap 4; "Mark all read" 12 px, padding `0 8px 0 6px`, gap 4 (the file's `max-width: 359px` rule). Measured at 320x700: column 288 wide; chips 102.8 and 44 wide; "Mark all read" 193.7, 68, 106.3 × 36; the status lines of most notices wrap to two lines, so rows are 112 (the due-today row stays 92); dock items 56 × 56. At 360x780 the rule does not apply (chips 119.7 wide; dock items 64).

### 3.6 The sky and the veil

The shared sky (shared 3) with the Clients `veil` layer (Clients doc 3.6), carried to this column:

- Phone: the veil covers the whole screen.
- Desktop: `linear-gradient(90deg, veil 0, veil 864px, transparent 1144px)` (40 px past the column's right edge, then fading over 280, as Clients does); 1024 to 1279: `veil 848px`, `transparent 1028px` (a 180 px fade, as Clients has there). **As built (pull request 398):** the same rule from the column's new edge: the veil runs to 40 px past the column's right edge (968 at 1440x1000), then fades over 280 px, 180 px from 1024 to 1279.
- On the 404 the page veil fades out (opacity over 240 ms) and the 404's own round veil shows (5.12).

### 3.7 z-order

Back to front: sky (0, with the veil and grain inside it); the app (1): the column, and inside its scroller the plate at `z-index: 5`; the 404 (2); the signed-out wordmark and theme button (3); the dock (20). Inside the tray: the lens is the list's first item, under every row; inside a row, the swipe's seat lies behind the moving content, and the mark button (`z-index: 1`) above the row's main button. The stand-in screen (5), the glass tuner (60) and the proto controls (80) are not the design.

## 4. Scrolling and pinning

- The title scrolls away with the content. The plate is `position: sticky; top: 0` inside the scroller, so it pins at the column's top (12 below the safe area on the phone, 24 from the top on desktop).
- The plate changes from far glass to near glass, and takes `shadow`, when `scrollTop > head height + offline pill height - 1` (shared 9.17; measured pinned at 360x780: plate at y 12, `blur(40px) saturate(1.7)`).
- The bottom of the list stays clear of the dock: the scroller's bottom padding is `safe-b + 96px` on the phone, 24 on desktop. A row scrolled into view by focus keeps `scroll-margin: 64px 0 20px`; with the shared scroller's 84 (shared 9.33) that is the prototype's 104 on the phone, and from 1024 the row keeps the 104 itself.
- A filter change returns a scrolled list to its top with the plate still pinned: if `scrollTop` is past the head, it is set to the head's height plus the offline pill's.
- The list never holds more than 50 rows (the API's limit), so every row is in the page; there is no windowing and no paging.

## 5. Parts

### 5.1 Title

"Inbox" (shared type: screen title, `ink-sky`), alone in the head. No button, no back button (O258), no date.

### 5.2 Offline pill

The shared offline pill (shared 9.29), between the head and the plate, with 12 px under it on the phone and 8 on desktop. Measured: the pill 16, 64, 238.5 × 24 at 390 wide, with the plate moved to y 100; at 1440x1000 the pill 144, 88 and the plate at y 120. While it shows, "Mark all read" and every mark button sit at opacity .4 and take no input, and the swipe does not start.

### 5.3 The filter plate

The shared search plate (shared 9.17) without its search well: one row, `display: flex`, `justify-content: space-between`, items centred, gap 4, padding 4, radius 24, height 44 (36 + 8). Far glass at rest with no drop shadow; near glass with `shadow` once rows pass beneath (4). While loading it is `aria-busy="true"` and its counts are hidden.

- **Chips** (shared 9.1, inside the plate with no glass of their own), the group named "Show": **Needs action** {count} and **All** {count}, each count rolling (shared 10.4). Buttons `min-height: 36px`, `min-width: 44px`, padding `0 12px` (desktop ≥ 1024 `0 14px`), 13 px (14 at 1280 and up, 13 from 1024 to 1279, 12 under 360), radius 20, thumb radius 20; a transparent 4 px overhang above and below (44 to touch). "Needs action" is on by default.
  - Needs action: the unread notices (O259). Its count is the unread count (O259, O262), of the kinds the Inbox shows (O309).
  - All: every notice in the list. Its count is the list's length (at most 50).
- **"Mark all read"**: a text button at the plate's right end: flex, gap 6, `min-height: 36px`, padding `0 12px 0 8px` (desktop `0 14px 0 10px`; under 360 `0 8px 0 6px`, gap 4), radius 20, 13 px (14 at 1280 and up, 13 from 1024 to 1279, 12 under 360) weight 500 `ink`, line height 1, no wrap; the `check` icon 16 px, stroke 2.2; the same 4 px overhang. It presses like every control. Shown only while there is an unread notice and the list has loaded; otherwise opacity 0 over 240 ms and hidden. Offline: opacity .4, no input. Focus ring offset −2 px.

### 5.4 The tray and its group labels

The shared list tray (shared 9.16, Clients' version: far glass, no drop shadow, radius 28, 8 px top and bottom padding, rows 8 in from each side, 12 below the plate). Its height is the sum of its rows plus 16, and it moves over 240 ms on `out` after 70 ms when that sum changes. A tray with no rows is not drawn. The list is a `ul` with `role="list"`, named "Notices, {N} shown"; the lens is its first item (`role="presentation"`, hidden).

**Groups**, in this order: **Today** (created today), **This week** (1 to 6 days back, counted by calendar day; not the calendar week), **Earlier**. Inside a group, newest first (v1 choice 6, approved by O257: the shipped HIGH-first order is dropped). A group with no notices is not drawn.

**Group label**: a row 36 tall, padding `14px 12px 6px`, holding a heading 12/16 500 `ink-2` (shared type: small label); `role="presentation"` on its list item. It moves with the rows in a re-flow.

### 5.5 The notice row

The shared notice row (shared 9.28): the list row of 9.16 with an action line, a time and an unread mark. One row per notice; the whole row is one button that opens the notice, and the mark button is a separate button beside it (not nested).

| `type`            | Icon (14 px) | Family  | Status line                                                                                                 | Action           | Opens (`deep_link`)      |
| ----------------- | ------------ | ------- | ----------------------------------------------------------------------------------------------------------- | ---------------- | ------------------------ |
| RED_FLAG          | `flag`       | flag    | "Red flag raised at check-in"                                                                               | "Open client"    | `/clients/{id}`          |
| CHECKIN_OVERDUE   | `clock`      | overdue | "Check-in {N} day overdue" / "Check-in {N} days overdue"                                                    | "Start check-in" | `/clients/{id}/check-in` |
| PLAN_NEEDS_REVIEW | `alert`      | overdue | "Plan blocked: {allergen} restriction"                                                                      | "Review plan"    | `/clients/{id}/plan`     |
| OFF_TRACK         | `se`         | overdue | "Off track: targets need adjusting" (ADJUST_TARGETS) / "Off track: adherence needs focus" (ADHERENCE_FOCUS) | "Open client"    | `/clients/{id}`          |
| CHECKIN_DUE       | `clock`      | draft   | "Check-in due today"                                                                                        | "Start check-in" | `/clients/{id}/check-in` |

Every action ends in the `right` icon (14 px, stroke 2.2). `PLAN_PUBLISHED`, `MILESTONE` and `SYSTEM` are not shown (11).

| Look        | Unread                                                                  | Read                                                 |
| ----------- | ----------------------------------------------------------------------- | ---------------------------------------------------- |
| Name        | `ink-sky`, 650                                                          | `ink-2`, 500                                         |
| Status line | red flag: `flag`, 500; overdue family: `over`, 500; draft: `ink-2`, 400 | `ink-2` (500 kept for the flag and overdue families) |
| Action line | `ink`, 500                                                              | `ink-2`, 500                                         |
| Time        | `ink-2`, 400                                                            | the same                                             |
| Mark        | the 8 px `lens` dot                                                     | hidden (opacity 0, scale .4, no input)               |

On the lens (phone, 5.8) every text turns `ink`; an unread red flag or overdue-family status line keeps its colour in light, and in dark the words turn `ink` and only the icon keeps the colour (shared 9.16's rule).

**Time:** "Just now" (under a minute), "{N} min ago" (under an hour), "{N} h ago" (same day), "Yesterday", "{N} d ago" (2 to 6 days back), else "9 Dec". The full time, "9 Dec, 12:25 pm", is its tooltip (`title`) and is in the row's name; the element is a `time` with the ISO `datetime`.

**Initials:** shared 9.4's rule, on a 40 px far-glass disc with no drop shadow (9.16). No photos (O178).

### 5.6 The unread mark and the mark button

Shared 9.28. On the phone the 44 px button sits at `right: -2px; top: 22px` of the row (its dot centred on the status line); on desktop it is centred on the row. Named "Mark as read: {name}, {status line}". A press marks that one notice read (7.4) and moves focus to the row's own button. Under a pointer (`(hover: hover)`) or keyboard focus it becomes the round header button's seat (shared 9.21) with a 16 px `check`: the seat's fill and edge over 240 ms; the dot out (opacity 240 ms, scale to .4 over 390 ms on the control spring curve) as the check comes in (opacity 240 ms, scale .4 to 1 over 390 ms). Focus ring offset −6 px, round. Disabled when read or offline.

### 5.7 Swipe to mark read

Shared 9.28, on unread rows, under a finger or a pen only (never a mouse), leftward. Off while offline, while loading, and when the press starts on the mark button.

### 5.8 The lens (phone only)

The shared lens (shared 9.16) with its height following the row it sits under (`height` moves with `transform`, 390 ms on the control spring curve). On when a row is pressed under a finger (after the 70 ms wait) until release, cancel or scroll; for 4000 ms after an arrow key moves to a row. Never on desktop: the Inbox has no selection there.

### 5.9 "The latest 50 notices"

After the last row, centred, 13/20 `ink-2`, `padding-top: 16px`. Shown only when 50 rows show (the API's limit; there is no paging).

### 5.10 The notes

The shared empty note (shared 9.7), placed in the column's flow under the head (or under the plate) rather than over the screen: `min-height: 300px`, padding 24 on every width (the file sets no 32 for desktop), column, centred; title `ink-sky`.

| When                               | Disc    | Title                   | Line                                                        | Button                         | Plate  |
| ---------------------------------- | ------- | ----------------------- | ----------------------------------------------------------- | ------------------------------ | ------ |
| No notices at all                  | `check` | "Inbox clear"           | "Overdue check-ins, red flags and blocked plans land here." | "Go to Today" (to Today, O264) | hidden |
| "Needs action" with nothing unread | `check` | "Nothing needs action"  | "Every notice has been read."                               | "Show all {N}" (to All)        | shown  |
| The list failed to load            | `alert` | "Can't load your inbox" | "Check your connection, then try again."                    | "Try again" (back to loading)  | hidden |

Measured at 390x844: "Inbox clear" note 16, 64, 358 × 300, disc 167, 106, title y 178, line 45.4, 210, 299.3 × 44 (two lines), button 124.3, 274, 141.5 × 48. "Nothing needs action": note 16, 108; button "Show all 7" 132.2, 307, 125.6 × 48. Error: note 16, 64; button "Try again" 135.4, 263, 119.3 × 48. At 1440x1000 the notes are 680 wide at x 144 (y 88, or 132 under the plate).

### 5.11 The dock

The shared five-item dock (shared 9.3, O261), Inbox current (`aria-current="page"`), with the count (shared 9.3, "The Inbox count"): every unread notice of a kind the Inbox shows (O262, O309), shown on the Inbox too (v3 choice 1, O267), so on the Inbox the same number is on the chip and on the dock. Selecting Inbox from another dock screen slides the thumb and the rows arrive (7.1); selecting it on the Inbox does nothing.

### 5.12 The 404, signed in

Inside the shell: the dock stays, with no current item (its thumb at opacity 0) and the count if any. The page veil fades out.

```
.nf     position:absolute; inset: safe-t 0 (safe-b + 84px); z-index 2; display:flex; overflow: clip auto; no scroll bar; padding 24
        desktop ≥ 1280: inset 0 32px 0 136px;  1024 to 1279: inset 0 24px 0 116px      (centred in the space right of the dock)
.nf-in  margin:auto; column; centred; centred text; max-width 100%
```

Parts, top to bottom:

- **Round veil** behind the content (`::before`): `inset: -30% -45%`, round, `z-index: -1`, `radial-gradient(closest-side, vig 30%, transparent)`, no pointer events (as the day-cleared hero's).
- **The deck**, hidden from assistive technology: 200 × 128, margin `20px 0 28px` (desktop ≥ 1024: 264 × 168, margin `24px 0 36px`).
  - Back card: radius 24, far glass on `gd2` (`linear-gradient(180deg, sheen, transparent 42%), gd2`, `inset 0 0 0 1px edge`), `transform-origin: 50% 0`, `translateY(-20px) scale(.89)`, clipped to its top 11.2 px (`clip-path: inset(0 0 calc(100% - 11.2px) 0)`).
  - Middle card: the same on `g1`, `translateY(-10px) scale(.945)`, clipped to its top 10.6 px.
  - The empty place: radius 24, a 1.5 px dashed `ink-2` border at opacity .45, holding "404", 650 48/48 display, `−.03em`, `ink-sky` (desktop 56/56).
- **Title** "This screen isn't on the roster": 22/28 display 650, `−.02em`, `ink-sky`, wraps anywhere, balanced (desktop ≥ 1024: 32/36).
- **Line** "The page doesn't exist, or it was moved.": 15/22 `ink-sky`, 4 below, at most 30 characters wide, `text-wrap: pretty` (desktop: 16/24, 8 below, 36 characters).
- **Buttons**, a wrapping, centred row, gap 8, 20 below (desktop 24): **"Back to Today"** (`btn2`, shared 9.2) and **"View clients"** (quiet: `min-height: 48px`, padding `0 24px`, radius 16, weight 500, on far glass `g1`).

Measured: at 390x844 the area is 0, 0, 390 × 760; deck 95, 251; title 45.4, 407, 299.3 × 28; line 54.6, 439, 280.8 × 22; "Back to Today" 42.3, 481, 157.9 × 48 and "View clients" 208.2, 481, 139.5 × 48. At 1440x1000: area 136, 0, 1272 × 1000; deck 640, 340, 264 × 168; title 554.3, 544, 435.3 × 36; line 622.3, 588, 299.5 × 24; buttons at y 636 (619.3 and 785.2). At 1100x760: area 116, 0, 960 × 760; deck 464, 220; title y 424; buttons y 516. At 320x700 the title wraps to two lines (56) and the buttons stack (y 406 and 462).

### 5.13 The 404, signed out

The public layout: no dock, the area fills the screen (`bottom: 0`), with `padding-top: 76px` (desktop 92; `inset: 0`). The deck, title and line as 5.12; one button, **"Go to sign in"** (`btn2`), because a signed-out visitor cannot reach Today or Clients (v1 choice 12, O257).

- **Wordmark** "GymOS": 650 24/28 display, `−.02em`, `ink-sky`, at 24, `safe-t + 24` (desktop: 20/24 at 32, 42), as on the sign-in screens.
- **Theme button** at the top right (O252): 44 round, the whole 44 px disc far glass `g1`, a sun and a moon (20 px, stroke 1.75) stacked in it, the one not in use at opacity 0; `right: 16px; top: safe-t + 16px` (desktop 32, 32). Named "Switch to dark theme" or "Switch to light theme". The swap is shared auth's (O252): the old icon turns out to `rotate(60deg) scale(.6)` and opacity 0, the new one in from `rotate(-60deg) scale(.6)`, 240 ms `cubic-bezier(.16,1,.3,1)`. It is the built `GdIconButton` with a 44 px seat (`packages/app/src/glass-deck/gd-icon-button.tsx`) as the auth theme toggle uses it.

Measured at 390x844: deck 95, 319; title y 475; line y 507; "Go to sign in" 122.9, 549, 144.2 × 48; wordmark 24, 24, 84.9 × 28; theme button 330, 16. At 1440x1000: deck 588, 374; title y 578; button 647.9, 670; wordmark 32, 42, 70.8 × 24; theme button 1364, 32. At 1100x760: deck 418, 254; button y 550; theme button 1024, 32.

### 5.14 Where a notice and the buttons lead

Opening a notice marks it read and goes to its `deep_link` (5.5), a pushed screen with its own back. "Go to Today", "Back to Today", "View clients" and "Go to sign in" go to Today, Clients and sign in. The file shows stand-ins for all of them (not the design).

## 6. States

| #   | State                       | What shows                                                                                                                                                                                                                                           |
| --- | --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Loading                     | The plate with its chips (counts hidden, `aria-busy`), no "Mark all read". The tray holds the list's own waiting rows (shared 9.28): one waiting group label and 6 waiting rows on the phone, 7 on desktop. No spinner. The file's load lasts 700 ms |
| 2   | Needs action (default)      | The unread notices in their groups (3.1, 3.2)                                                                                                                                                                                                        |
| 3   | All                         | Every notice, read ones quiet                                                                                                                                                                                                                        |
| 4   | Nothing needs action        | "Needs action" on with nothing unread: the plate (chip count 0, no "Mark all read"), no tray, the note of 5.10                                                                                                                                       |
| 5   | All read, on All            | Every row quiet; no dots; no "Mark all read"; no dock count                                                                                                                                                                                          |
| 6   | Inbox clear (no notices)    | Title, no plate, the note "Inbox clear" with "Go to Today" (5.10). Centred in the page's note box (shared 9.7, 2026-12-23)                                                                                                                           |
| 7   | Error                       | Title, no plate, the error note (5.10). Centred in the page's note box (shared 9.7, 2026-12-23)                                                                                                                                                      |
| 8   | Offline, with the last data | The offline pill (5.2); rows stay and can be opened; "Mark all read", the mark buttons and the swipe are off. Live region: "Offline. Showing the last update." and, when it returns, "Back online."                                                  |
| 9   | Long list (50)              | 50 rows; "The latest 50 notices" after them; the plate pins while scrolling                                                                                                                                                                          |
| 10  | Long text                   | A long name: one line, ellipsis, the full name in `title`. A long status (a long allergen list): wraps, the row grows (measured 132 on the phone, 76 on desktop)                                                                                     |
| 11  | A new notice arrives        | 7.6                                                                                                                                                                                                                                                  |
| 12  | Plate pinned                | Near glass and `shadow` (4)                                                                                                                                                                                                                          |
| 13  | Swiping                     | The row pulled left, the seat behind it; armed past 72 px (shared 9.28)                                                                                                                                                                              |
| 14  | Dock count above 99         | "99+" (shared 9.3)                                                                                                                                                                                                                                   |
| 15  | 404 signed in               | 5.12                                                                                                                                                                                                                                                 |
| 16  | 404 signed out              | 5.13                                                                                                                                                                                                                                                 |
| 17  | Reduced motion; dark theme  | 7.10; the shared dark tokens                                                                                                                                                                                                                         |

**Waiting rows**, measured: phone rows 92 tall, name bar 88, +17, 145 × 14 (58%), status bar 94.3 × 12 (36%), action bar 73.4 × 12 (28%), the group label bar 48 × 12 at 36, 144; desktop rows 56 tall, name bar 199.5 × 14, status bar 123.8 × 12, the action bar 96 × 12 in the action column (at x 584).

**Not drawn:**

- Offline with nothing loaded. Not specified in the prototype (open point 3). As built (pull request 398): the error note stands, as Clients' (O200).
- The dock count while the pulse is pending or failing. Not specified in the prototype (open point 5).
- A notice whose check-in is already done or plan already fixed (a resolved notice). Not drawn; v1 question 15 recommended an API change for it, and O257 approved the file as drawn, without it (open point 9).
- More than 50 notices: the list ends at 50 with its end line (9).

## 7. Motion, moment by moment

Values at normal speed (`k = 1`). Shared springs and easings: shared 10; the Inbox moments are listed in shared 10.12 and ordered here.

### 7.1 First entrance, and arriving from another dock item

1. Loading (state 1). Controls jump to place on first layout (no transition); transitions return on the next frame.
2. On data: every count is set to 0, then to its value, so it rolls up (shared 10.4).
3. The waiting rows are removed at once and the first 16 real rows (group labels count as rows) enter in list order, 28 ms apart, from opacity 0, `translate: 0 8px`, `scale: .96`, on the layout spring (492 ms) (shared 10.9). The title and the plate have no entrance of their own.
4. The dock rises (shared 9.3), 120 ms in, on the first load only.

Arriving from another dock item: the dock's thumb slides to Inbox (390 ms, control spring curve) and the rows arrive as in step 3. v1's 12 px rise of the head, plate and tray is gone (v2).

### 7.2 Press

Shared 9.2 on every control; rows press to .98 and, under a finger, after 70 ms (shared 9.16); on the phone the lens comes under the pressed row.

### 7.3 Changing the filter

The chip thumb slides (390 ms, control spring curve); label colours 140 ms `linear`; if the list was scrolled past the head it returns to its top with the plate pinned; then the re-flow (shared 9.28): rows that leave out by 90 ms, rows that stay slide 240 ms on `out` after 70 ms, new rows fade in over 260 ms `OUT` after **150 ms**, the tray's height 240 ms on `out` after 70 ms. If the result is empty the rows and the tray leave together (160 ms) and the note arrives (7.5). Live region: "{N} notices." or "1 notice.".

### 7.4 Marking one notice read

(The mark button, the swipe, or opening the notice.) In one frame: the dot goes (opacity 240 ms, scale to .4 over 240 ms), the name turns `ink-2` and 500, the status and action lines turn `ink-2`, each over 240 ms on the default `ease`; the chip count and the dock count roll down together (shared 10.4). Live region: "Marked as read. {N} unread.". Under "Needs action" the row then leaves by the re-flow, 240 ms after the mark; under "All" it stays, quiet.

### 7.5 Mark all read

As 7.4 for every unread row on screen, 28 ms apart from the top (the first 16; the rest with the 16th): each row's colour, weight and dot transitions wait `min(i, 15) × 28` ms. "Mark all read" fades out over 240 ms. Under "Needs action", `240 + min(n − 1, 15) × 28` ms after the press the rows leave by the re-flow and the tray with them (opacity to 0 over 160 ms `ease-out`, then height 0), and 160 ms later the note "Nothing needs action" arrives (opacity 240 ms, scale .96 to 1 over 440 ms on the card spring, shared 9.7). If focus was on "Mark all read" it moves to the pressed chip. Live region: "{N} notices marked as read." (one notice: "Marked as read. 0 unread.").

### 7.6 A new notice arrives

The pulse's unread count changes, the list is fetched again, and the re-flow places the new notice: rows below it slide down (240 ms on `out` after 70 ms), the new row fades in from scale .96 over 260 ms `OUT` after 150 ms, the tray grows; the counts roll up and the dock count pops (shared 9.3). Into an empty Inbox: the note fades out (240 ms) while the plate and the tray fade in (opacity over 240 ms each) and the new row arrives as above. Away from the Inbox only the dock count changes. Live region (on the Inbox): "New notice. {name}. {status line}.".

### 7.7 Swipe

Shared 9.28: the row follows the finger after an 8 px dead zone, 1 to 1 up to 96 px, then a third as fast; the seat behind shows from 28 px and is whole at 56; at 72 px it turns to the lens and pops; on release the row returns over 440 ms on the card spring, and past 72 px the notice is marked read (7.4). A tap right after a swipe (within 400 ms) is ignored.

### 7.8 Offline pill

It folds open: its row's height from 0 on the layout spring (492 ms), opacity over 240 ms (shared 9.29). It folds shut the same way; it is hidden after the fold.

### 7.9 The 404's entrance

The deal of the client page's steps (shared 10.11), as one Web Animation per part (so its opacity rides the same curve, unlike 10.11's separate 240 ms opacity): the back card from `translateY(46%) scale(.94)` and opacity 0 to its place on the card spring (440 ms `cubic-bezier(.3,1.4,.5,1)`), 80 ms in; the middle card at 150 ms; the empty place at 220 ms. Then the title, the line and the buttons rise from 12 px and opacity 0 on the layout spring (492 ms) at 300, 340 and 380 ms. Signed out, the wordmark rises at 0 and the theme button at 60 ms. It plays on arrival and on coming back from a stand-in. The theme swap: 5.13.

### 7.10 Reduced motion

Shared 10.6 and 10.9: no entrance, no slide, no pop, no fold; rows that leave go at once and new rows fade in over 120 ms; counts crossfade; the lens and the thumbs cut; the swipe still follows the finger but its return is a cut; colour changes on marking read fade over 120 ms with no stagger, and under "Needs action" the row leaves 120 ms after the mark; the 404 fades in as one block (120 ms `linear`); a press dims to .8. Nothing is left hidden and no animation is left running (designer's notes, checked by script).

### 7.11 Haptics

None. Shared 10.7 lists the only five moments; marking a notice read by a swipe is not one of them.

### 7.12 Slow motion

The file's 5x control multiplies every duration and delay. A judging tool only.

## 8. Interactions and keys

### 8.1 Pointer and touch

| Gesture        | Where                             | Result                                          |
| -------------- | --------------------------------- | ----------------------------------------------- |
| Tap / click    | A notice row                      | Marks it read and opens its link (5.14)         |
| Press and hold | A row, phone, finger              | The lens under it after 70 ms; a scroll cancels |
| Tap / click    | The mark button                   | Marks it read; focus to the row                 |
| Hover          | The mark button, `(hover: hover)` | The seat with a check (5.6)                     |
| Hover          | A row, at 1024 px and up          | `hover` fill, a cut (width-bound, as Clients)   |
| Swipe left     | An unread row, finger or pen      | Marks it read past 72 px (5.7)                  |
| Tap            | A chip                            | Changes the filter; announces the count         |
| Tap            | "Mark all read"                   | 7.5                                             |
| Tap            | A note's button                   | "Go to Today", "Show all {N}", "Try again"      |
| Tap            | Dock item                         | Another screen; Inbox on the Inbox does nothing |
| Tap            | 404 buttons, theme button         | 5.12, 5.13                                      |

### 8.2 Keyboard

| Key                      | Result                                                                                                                                                                                        |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Down / Up arrow          | On the Inbox (not with Command, Control or Alt): focus to the next or previous notice row (the first if none has focus), scrolled into view; on the phone the lens shows under it for 4000 ms |
| Enter or Space on a row  | Opens it                                                                                                                                                                                      |
| Enter or Space on a mark | Marks it read                                                                                                                                                                                 |
| Tab / Shift-Tab          | Normal order (9.3)                                                                                                                                                                            |
| Escape                   | Nothing on the Inbox or the 404 (in the file it leaves a stand-in)                                                                                                                            |

### 8.3 The page address

Web `/notifications` (the URL stays, named Inbox: S12 spec). The file keeps the filter in memory only. **As built (owner, 2026-12-25, B34):** "All" is `/notifications?show=all`, replaced in place, so a refresh or the browser's Back keeps it; "Needs action" is the default and is left out, and the menu always opens on it, also when pressed on the Inbox itself (B35). The same hook as Clients (Clients doc 8.3). The 404 is whatever address did not match.

## 9. Accessibility

### 9.1 Names

| Element         | Name or role                                                                                                                           |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Column          | `main`, labelled by the title                                                                                                          |
| Offline pill    | `role="status"`                                                                                                                        |
| Chips           | group "Show", buttons with `aria-pressed`                                                                                              |
| "Mark all read" | its words                                                                                                                              |
| List            | `role="list"`, "Notices, {N} shown"; rows `aria-posinset`, `aria-setsize`; group labels presentation                                   |
| Row             | "{name}. {status line}. {time}, {full time}. Unread. {action}." ("Unread. " only when unread)                                          |
| Mark button     | "Mark as read: {name}, {status line}"                                                                                                  |
| Waiting rows    | hidden from assistive technology                                                                                                       |
| Dock            | navigation "Main"; the Inbox item "Inbox", "Inbox, {N} unread" or "Inbox, more than 99 unread" (the badge and the visible word hidden) |
| 404             | a `section` labelled by its title; the deck hidden                                                                                     |
| Theme button    | "Switch to dark theme" / "Switch to light theme"                                                                                       |

### 9.2 Announcements (polite)

"{N} notices." / "1 notice." (filter); "Marked as read. {N} unread."; "{N} notices marked as read."; "New notice. {name}. {status line}."; "Offline. Showing the last update."; "Back online.".

### 9.3 Focus order

The chips; "Mark all read" (when shown); each notice row, then its mark button (when unread and online), in list order; the dock. When a row leaves, focus goes to the row that took its place, else the last row, else the note's button, else the pressed chip. When "Mark all read" goes while focused, focus goes to the pressed chip. Focus rings: shared 12; rows −2 px, chips and "Mark all read" −2 px, the mark button −6 px round, `btn2` in `on-lens` at −4 px.

### 9.4 Contrast

Measured by the designer on real pixels (text hidden, its colour compared with the worst pixel behind it), at the glass values before O265:

| Where                                                                                                                                                          | Lowest                                 |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| v1, every text, both themes, 390x844 and 1440x1000, at 05:00, 09:00, 13:00, 17:00 and the evening sky, the pinned plate, the lens and the armed swipe included | 6.04:1 (a red flag status line, light) |
| v3, the moved desktop column at 1024, 1280 and 1440, both themes, 05:00, 13:00 and 20:00, populated, offline and empty                                         | 6.53:1 light, 5.82:1 dark              |
| The dock count's number on its badge (v2)                                                                                                                      | 15.71:1 light, 17.51:1 dark            |

Disabled controls (offline) are exempt. Not measured: text mid-fade or mid-swipe; the 404 in v3 (unchanged from v1). Recomputed by the O265 pull request.

### 9.5 Other

Touch areas: rows 92 (phone, at least) and 56 (desktop) tall, chips and "Mark all read" 44 with their overhang, the mark button 44, dock items 56 (the narrowest, at 320), the theme button 44, buttons 48. A swipe always has three other ways: the mark button, opening the notice, "Mark all read". State is words with an icon, never colour alone.

## 10. Data mapping and API changes

Rule (O178): only what the database already holds; an API may change or be added; no new table or column.

### 10.1 Element to column or API field

| Element                                  | Source                                                                                                                                                                                                                                                                                                                 |
| ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The list (latest 50, newest first)       | `GET /v1/notifications`                                                                                                                                                                                                                                                                                                |
| Kind: icon, words, colour, action        | `notifications.type` (5.5)                                                                                                                                                                                                                                                                                             |
| Client name, initials                    | `payload.clientName` (overdue, red flag, off track). **Plan blocked: API change only**: its payload has `clientId` and no name, so the list joins `clients.name` (built, pull request 398: `clientName`)                                                                                                               |
| "Check-in {N} days overdue"              | **API change only**: today's count from `check_ins.scheduled_for` through `payload.checkInId`. `payload.overdueDays` is the count on the day the notice was written, and one notice is written per check-in, so it goes stale (v1 question 4, approved by O257). Built (pull request 398): `overdueDays`, clamped at 0 |
| "Check-in due today" rows                | **API change only** (O260): the daily job writes a `CHECKIN_DUE` notification (the type exists; nothing writes it), carrying the client's name as the overdue notice does and the link `/clients/{id}/check-in` that the row's action opens. Without it these rows never appear. Built (pull request 398)              |
| "Off track: …"                           | `payload.verdict` (`ADJUST_TARGETS`, `ADHERENCE_FOCUS`)                                                                                                                                                                                                                                                                |
| "Plan blocked: {allergen} restriction"   | `payload.violation.allergen` (a code; its words are open point 1)                                                                                                                                                                                                                                                      |
| Time, full time, groups                  | `notifications.created_at`, grouped on the device in the coach's time zone                                                                                                                                                                                                                                             |
| Unread look, mark, "Needs action" filter | `notifications.read_at` is null                                                                                                                                                                                                                                                                                        |
| "Needs action" count and the dock count  | `Pulse.unreadCount` (or `GET /v1/notifications/unread-count`); both always the same number (O262); only the kinds the Inbox shows (O309)                                                                                                                                                                               |
| "All" count, "Show all {N}"              | the list's length (at most 50)                                                                                                                                                                                                                                                                                         |
| Where a row goes                         | `notifications.deep_link`                                                                                                                                                                                                                                                                                              |
| Mark one read (button, swipe, opening)   | `POST /v1/notifications/{id}/read`                                                                                                                                                                                                                                                                                     |
| "Mark all read"                          | `POST /v1/notifications/read-all`                                                                                                                                                                                                                                                                                      |
| A new notice arriving                    | the pulse's `unreadCount` changes, then the list is fetched again; no other polling (S12 spec)                                                                                                                                                                                                                         |
| A resolved notice                        | not drawn; would be **API change only** (whether its check-in is still due, from `check_ins.status`) (open point 9)                                                                                                                                                                                                    |
| 404 signed in or out                     | the session; no data                                                                                                                                                                                                                                                                                                   |

Unused by this design: `priority` (the order is by time), `payload.flags` (the red flag's codes; the client page shows them), `payload.violation.foodId`, `PLAN_PUBLISHED`, `MILESTONE`, `SYSTEM`. Since O309 those three kinds are not listed, counted or marked by "Mark all read"; they stay unread in the table.

### 10.2 Changes needed (no database change)

1. The list response carries the plan-blocked notice's client name (join `clients.name` on `payload.clientId`).
2. The list response carries today's overdue count for an overdue notice (from its check-in's date).
3. The daily check-in job writes `CHECKIN_DUE` (O260).
4. The app's bell count rule (`bell.ts`, `use-bell.ts`) is replaced by the plain unread count on the dock (O262); the seen number kept on the device goes.
5. The list response is typed in the contract (today an open object list), so the rows' fields are checked at the boundary. A contract change for the contracts lane.

**As built (pull request 398):** items 1, 2, 3 and 5 are done. Item 4: on web the bell is gone (pull request 391); on native the bell went with the system tab bar when the Glass Deck shell's dock took the Inbox as its fifth item (native S1, O409), and its count rule and seen number (`bell.ts`, `use-bell.ts`) were deleted in that pull request.

## 11. What was left out, and why

| Left out                                             | Why                                                                                                                       |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Drafts awaiting publish (in the S12 spec's contents) | No notification type for it; a new enum value is a database change (O178)                                                 |
| Plan published, milestones, system notices           | The spec keeps coach-initiated events out of the Inbox; nothing writes `MILESTONE` or `SYSTEM`                            |
| Delete, archive, snooze, mark unread                 | No route and no column                                                                                                    |
| The red flag's details (`payload.flags`)             | Codes with no approved words here; the client page shows them                                                             |
| The food behind a blocked plan                       | The payload has `foodId` only; the allergen is enough for one line                                                        |
| More than 50 notices, paging                         | The route has a fixed limit and no cursor; the list ends with "The latest 50 notices"                                     |
| Client photos                                        | Not in the database (O178)                                                                                                |
| Search, a Mine / All coaches switch                  | Not in the spec; one coach (O179)                                                                                         |
| A bell on Today                                      | O258 chose the fifth dock item                                                                                            |
| The F8 Inbox-clear and 404 illustrations             | Drawn in this language instead: the empty note's disc and the deck with its top card missing (v1 choices 11 and 13, O257) |

## 12. His words, and the rulings this design records

- v1, asked for his verdict: "Approve as drawn" (O257). The designer's choices stand as drawn: the roster's row shape with an action line and a time (not one sentence per row), newest first in day groups, "Mark all read" in the filter plate, a new row waiting 150 ms, the mark button's hover look, the deck as the 404's picture, one button on the signed-out 404, the empty note for "Inbox clear", Today's offline pill with the controls off, the overdue count from the check-in's date; the way in replaced by O258.
- The way in: "Fifth dock item" (O258). "Needs action": "Unread (Recommended)" (O259). The due-today notice: "Keep it" (O260).
- v2: "Approve as drawn" (O261): five dock items, Today, Clients, Inbox, Tools, Account, a tray icon and the word "Inbox", a number on the item, the phone dock's width unchanged, no back button.
- The dock count: "Every unread notice" (O262), replacing O72's clear-on-open for the dock. The desktop column: "Start where Clients starts (Recommended)" (O263). The empty Inbox: "Keep a button" (O264).
- v3, asked whether it is final: "Final, go on" (O267). The designer's five v3 choices stand as drawn: the badge shows on the Inbox too; the column 680 wide; "Go to Today"; the name says "unread"; the phone head 52 tall.

Rulings this design also follows: O178, O179, O182, O184, O186, O252 (the theme button). Not applied here: O265 (glass multipliers) and O266 (the desktop shell); see the header.

## 13. Acceptance

Layout and type match the prototype to the pixel on each platform at 390x844 and 1440x1000 (and 1100x760 for the compact desktop), in every state of section 6, light and dark. Motion matches the values here and recorded clips of the prototype (the re-flow, mark one, mark all, the swipe and the 404's deal judged frame by frame in its 5x slow motion). Glass is judged by eye per platform (ADR-0022). Android below 12 gets solid surfaces. The S12 spec's budget applies: cold phone LCP 2.5 s or less, and no polling except the pulse.

## 14. Notes on the file

### 14.1 Where the designer's notes and the file disagree

The file wins:

- v1's notes describe the entrance as the head, plate and tray rising 12 px: v2 replaced it with the dock switch's row arrival (7.1); the v1 file's 12 px rise is not in v3.
- v1's notes name a "Back to Today" button on "Inbox clear": v2 removed it, v3 has "Go to Today" (O264).
- v2's notes give the count's rule as "new since the Inbox was last open" and its name as "new notices": v3 counts every unread notice and says "unread" (O262).
- v1's notes say the 404 deals "on the card spring" with the client page's values: the file runs opacity on the same curve (one Web Animation), where shared 10.11 gives the steps' opacity its own 240 ms (7.9).

### 14.2 Behaviours of the file to know before building

- Rows keep their elements across a re-flow; each row is placed at the sum of the heights above it by `translateY`.
- A row marked read under "Needs action" is held on screen (a `hold` flag) until its leave; a filter change drops every hold.
- Opening a notice while offline opens it without marking it read (the mark is refused offline) (open point 4).
- On coming back from an opened notice the file sends focus to the first row (open point 6).
- The swipe uses a registered custom property (`@property --x`); a browser without it still moves the row but returns it as a cut (designer's notes).
- At 320 wide a "99+" count reaches 4 px past its own dock item into the gap before Tools; it touches nothing (v2 notes).

## 15. React Native equivalents, in one place

The list: at most 50 rows of varying height, so a plain `ScrollView` or a `FlatList` without windowing; row entrance `entering` with `withDelay(i × 28, withSpring({stiffness: 260, damping: 28}))` for the first 16; re-flow `LinearTransition` (240 ms), `FadeOut.duration(90)`, `FadeIn.delay(150).duration(260)`; the tray's height an animated `height`; press `Pressable` with `unstable_pressDelay={70}` and `withSpring({stiffness: 380, damping: 32})`; the lens a shared `translateY` and `height` with the control spring; the plate a sticky header with the `BlurView` mounted only while pinned; the swipe a Gesture Handler `Pan` with `activeOffsetX(-8)` and `failOffsetY([-8, 8])`, the row's `translateX` a shared value, the return `withTiming(0, {duration: 440, easing: Easing.bezier(.3, 1.4, .5, 1)})`, the seat's opacity and scale interpolated from it; the mark's dot and check `withTiming` opacity and `withSpring` scale; the offline pill an animated height on the layout spring; counts two stacked `Animated.Text`; the dock count's pop `withSequence` of two `withTiming` steps (147 and 273 ms) on the control curve; the 404's deal `withDelay` per card, `withTiming(440, Easing.bezier(.3, 1.4, .5, 1))`; reduced motion `useReducedMotion()`. A font-weight change cannot animate on native (open point 7). Web-only techniques and their stand-ins: `backdrop-filter` → expo-blur `BlurView`; `color-mix` → pre-mixed constants; `linear()` → a real spring; `@property` → a shared value; `mask` (the pulled row's fade at the tray's edge) → a `MaskedView` or a `LinearGradient` overlay; `inert` → `importantForAccessibility` and `pointerEvents`.

## 16. Open points

For the owner or a designer. Each gives the prototype's current choice.

1. **The allergen's words.** `payload.violation.allergen` is a code (the restriction code without `allergen:`). How a code reads in "Plan blocked: {allergen} restriction" (for example a two-word allergen) is not specified in the prototype; the file shows plain words ("peanut").
2. **Counts above the list's 50.** The "Needs action" count and the dock count are every unread notice of a shown kind (O309), but the list holds the latest 50, so with older unread notices the count is higher than the rows "Needs action" shows. Not specified in the prototype.
3. **Offline with nothing loaded.** Not drawn. Clients' ruled answer (O200, Clients doc 6) is the error note; whether the Inbox does the same is not specified in the prototype. As built (pull request 398): the error note; not ruled.
4. **Opening a notice offline.** The file opens it and leaves it unread. Whether a read is queued for when the connection returns is not specified in the prototype (v1 choice 14 kept the mark controls off offline).
5. **The dock count while the pulse is pending or failing.** Not drawn; the shipped bell shows no badge then.
6. **Focus after coming back from an opened notice.** The file sends focus to the first row; under "Needs action" the opened row has left the list. Not specified for the product.
7. **The name's weight change on native.** The file animates 650 to 500 over 240 ms (a variable font on the web); native cannot animate a weight. Cut at the start or at the end is not specified in the prototype.
8. **Today's and Clients' screens with five dock items** were not re-opened; Today's title sits 8 px left of the Inbox's on desktop (Today's column 136, Clients' and the Inbox's 144) and Today's phone header is 56 tall, so a switch between Today and the Inbox moves the title (v3 notes). Measuring and, if the owner wants, aligning them is not specified.
9. **Resolved notices.** Not drawn: a notice stays after its check-in is done, still offering "Start check-in". v1 question 15 recommended "Check-in done" with "Open client", an API change only. Not ruled.
10. **Refresh and live changes.** Pull to refresh and a refetch on returning to the screen are not specified in the prototype; the arrival of a new notice is (7.6).
11. **The desktop shell** (O266) may replace the column of 3.2 and 3.3.

**Not checked by anyone:** a real phone or tablet (touch was Chromium's emulation: the swipe, the 70 ms wait and the blur were not judged in the hand); Safari and Firefox; a screen reader's speech; safe areas; 200% zoom and system text size; the native side.
