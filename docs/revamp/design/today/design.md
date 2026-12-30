# Today (S02): Glass Deck design

**The prototype wins.** [`prototype.html`](prototype.html) in this folder is the locked design. Where this text and the file disagree, the file wins.
**The proto controls are not the design.** The dashed "proto" pill and its panel (theme, replay entrance, show loading, reset data, clear the day, many clients, slow motion, reduced motion, time of day) only exist to judge the prototype. Build none of it.

- **State:** locked 2026-12-05 (ruling O182), after five prototype rounds. Six picks on the way are ruling O181. One value changed after the lock, with the Clients approval: the desktop rail row's left inset, 8 → 12 px, the app-wide list row (12.3).
- **Shared parts:** colour, sky, glass, type, spacing, radii, icons, the segmented control, buttons and press, the dock, the avatar token, the week ring, the sheet, the empty note, skeletons, motion, breakpoints and accessibility are in [`../shared/design.md`](../shared/design.md). This file names them and adds only what is Today's.
- **How values were found:** read from the file's CSS and JavaScript. "Measured" means read from the file's layout in a browser at the stated size, fonts loaded. Anything the file does not give says "not specified in the prototype" and is listed under [Open points](#14-open-points).
- **Desktop shell (O281):** from 1024 px Today stands in the sidebar shell (shared 9.33); its desktop layout is 2.5, drawn in [`desktop-shell/prototype.html`](desktop-shell/prototype.html), and supersedes 2.2 and 2.3.
- **Superseded:** the old S02 spec's look and the approved S02 mock, where they conflict with this file (rulings O182, O184). The spec's routes, hand-offs and owned paths stay the record.

## 1. Purpose

Today is a coach's work queue, one client at a time. The client who is up sits on a glass card at the top of a stack; the rest wait behind it and in a row of tokens. The coach acts on the card (starts or reviews the check-in, reviews the draft), skips it to the back, or turns it over (phone) to see what the front does not say. A week ring shows how many owed check-ins are done this week. When nobody is left, the ring becomes the screen's hero.

The idea in one line, from the designers: the original Deck, unchanged in how it works and how it is laid out, with glass as its only material.

## 2. Layout

### 2.1 Phone, designed at 390x844

A five-row grid inside the phone column (max width 520, centred), with the dock floating over the bottom:

```
columns: 1fr auto
rows:    auto auto auto minmax(0,1fr) auto
areas:   "head  week"
         "chips chips"
         "rail  rail"
         "stage stage"
         "actions actions"
padding: safe-top 0 (safe-bottom + 84px)
```

Measured at 390x844 (no safe areas in the browser):

| Part                | x     | y   | Width | Height | Notes                                                                                                                                                |
| ------------------- | ----- | --- | ----- | ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Header (title)      | 0     | 0   | 266.7 | 56     | `min-height:56px`, left padding 16, gap 12; title box at x 16, y 14, 28 tall; date line (12/16) directly under the title, 28 + 16 = 44 inside the 56 |
| Week group          | 266.7 | 0   | 123.3 | 56     | Ring first, text after (`row-reverse`), gap 8, padding `0 16px 0 8px`                                                                                |
| Week ring           | 270.7 | 6   | 44    | 44     |                                                                                                                                                      |
| Week text           | 320.7 | 12  | 53.3  | 32     | "of 9" / "this week", two lines of 12/16                                                                                                             |
| Filter tabs         | 16    | 60  | 358   | 40     | Margin 4 above, 16 each side; padding 3; buttons 34 tall (first: 88 wide)                                                                            |
| Token row           | 0     | 100 | 390   | 68     | Padding 12 16, gap 12; tokens 44; scrolls sideways with no scroll bar                                                                                |
| Current-client ring | 10    | 106 | 56    | 56     | 6 px outside the current token                                                                                                                       |
| Stage               | 0     | 168 | 390   | 530    | Takes the rest of the height                                                                                                                         |
| Top card            | 16    | 248 | 358   | 442    | Deck inset `peek×2 + 8` (80) above, 16 each side, 8 below                                                                                            |
| Card one back       | 25.8  | 212 | 338.3 | 417.7  | 36 up, 94.5%                                                                                                                                         |
| Card two back       | 35.7  | 176 | 318.6 | 393.4  | 72 up, 89%                                                                                                                                           |
| Actions row         | 0     | 698 | 390   | 62     | Padding 8 16, gap 8                                                                                                                                  |
| Skip                | 16    | 706 | 84    | 46     | `flex: 0 0 84px`                                                                                                                                     |
| Primary             | 108   | 706 | 266   | 46     | Takes the rest                                                                                                                                       |
| Dock                | 16    | 768 | 358   | 64     | 12 above the bottom safe area                                                                                                                        |

On the top card's front at this size (measured): strip y 248, 36 tall; name y 292 (8 below the strip), 36 tall; reason y 336, two lines, 48 tall; figure row y 400 (16 below), 48 tall; trend y 464 (16 below), 150 tall (it takes the free height); last note y 626 (12 below), two lines, 40 tall; 24 padding at the bottom. Content is 310 wide (24 padding each side). The turn button sits at x 318, y 248, 44 by 44.

The file declares the phone actions row's padding as `6px 16px` in a media rule, but a later rule with the same weight sets `8px 16px`, so the rendered padding is 8 (measured). Build 8.

### 2.2 Desktop, designed at 1440x1000

Three parts: everyone on the left, the stage in the middle, the week and the client on the right. The dock floats on the left edge.

```
padding: 24px 32px 24px 136px      column-gap: 24px
columns: 372px minmax(0,1fr) 356px
rows:    auto auto minmax(0,1fr) auto
areas:   "head  stage week"
         "chips stage week"
         "rail  stage detail"
         "rail  actions detail"
--ring: 120px   --top: 136px   --ch: min(620px, 100dvh - 136px - 128px)
```

The stage and its light span all rows of the middle column (`grid-area: 1/2/-1/3`), are `top + ch` tall (756 at 1000 high), and the deck starts `top` (136) down. The actions sit under the card at the card's width.

Measured at 1440x1000:

| Part          | x     | y   | Width | Height  | Notes                                                                                                |
| ------------- | ----- | --- | ----- | ------- | ---------------------------------------------------------------------------------------------------- |
| Header        | 136   | 24  | 372   | 56      | Title 32/36 (36 tall) over the date 14/20; `justify-content: space-between`                          |
| Filter tabs   | 136   | 96  | 372   | 52      | 16 above; padding 4; buttons 44 tall (first: 91 wide)                                                |
| Rail tray     | 136   | 160 | 372   | content | 12 above; padding 8, radius 28, gap 4; rows 356 by 56; scrolls up and down; max height `100% - 12px` |
| Rail row disc | 156   | 176 | 40    | 40      | Row padding `8px 16px 8px 12px`, gap 12 (the app-wide list row, shared 9.16)                         |
| Stage         | 532   | 24  | 496   | 756     |                                                                                                      |
| Top card      | 560   | 160 | 440   | 620     | `width: min(440px, 100% - 48px)`, centred                                                            |
| Card one back | 572.1 | 124 | 415.8 | 585.9   |                                                                                                      |
| Card two back | 584.2 | 88  | 391.6 | 551.8   |                                                                                                      |
| Actions row   | 560   | 780 | 440   | 80      | 24 above; Skip 96 wide, primary 336 wide, both 56 tall                                               |
| Week group    | 1052  | 24  | 356   | 124     | Ring then text, gap 24; ring 120 at y 26; text at x 1196                                             |
| Detail pane   | 1052  | 160 | 356   | content | 12 above; padding 12, radius 28; wells 332 wide with 16 padding; max height `100% - 12px`, scrolls   |
| Dock          | 28    | 352 | 84    | 296     | Buttons 76 by 72; five items (O261): 28, 316, 84 × 368 (shared 9.3)                                  |

On the top card's front (measured): padding 32 each side and below; strip y 160, 36 tall; name y 204, 44 tall; reason y 256, 48 tall, max 36 characters wide; figure row y 320, 56 tall; trend y 392, 304 tall; note y 708, 40 tall. The three panes start on one line, 160 px down.

### 2.3 Compact desktop, 1024 to 1279

Same three parts, narrower: padding `24px 24px 24px 120px`, column gap 16, columns 272 / flexible / 256, ring 88, panes start 196 down (`--top: 196px`). The header stacks title over date (gap 8). Filter tab text 13 px, padding `0 2px`, gap 4. Week group gap 16, ring figure 40. Card side padding 24; name 32/39; figure 48/48. Skip and the primary keep their place; Skip is icon only, 56 wide (`font-size: 0`). The dock is 16 from the left; the sheet 300 wide. The designers looked at it once at 1100x760.

`--ch` at this size is `min(620px, 100dvh - 196px - 128px)`, 436 at 760 high. Measured at 1100x760 (headless Chromium, fonts loaded, after the entrance):

| Part          | x     | y   | Width | Height | Notes                                                               |
| ------------- | ----- | --- | ----- | ------ | ------------------------------------------------------------------- |
| Header        | 120   | 24  | 272   | 56     | Title 32/36 at y 24 over the date 14/20 at y 60                     |
| Filter tabs   | 120   | 96  | 272   | 52     | Buttons 44 tall (first: 65.2 wide)                                  |
| Rail tray     | 120   | 160 | 272   | 492    | Rows 256 by 56 from y 168; disc at 140, 176                         |
| Stage         | 408   | 24  | 396   | 632    | `top + ch`                                                          |
| Top card      | 432   | 220 | 348   | 436    | `width: min(440px, 100% - 48px)`; content 300 wide (24 padding)     |
| Card one back | 441.6 | 184 | 328.9 | 412    |                                                                     |
| Card two back | 451.1 | 148 | 309.7 | 388    |                                                                     |
| Actions row   | 432   | 656 | 348   | 80     | Skip 56 by 56 at x 432, primary 284 by 56 at x 496, y 680           |
| Week group    | 820   | 24  | 256   | 124    | Ring 88 at y 42; text at x 924, 152 by 64                           |
| Detail pane   | 820   | 160 | 256   | 512    | Wells 232 wide from x 832                                           |
| Dock          | 16    | 232 | 84    | 296    | Buttons 76 by 72; five items (O261): 16, 196, 84 × 368 (shared 9.3) |

On the top card's front (measured): strip y 220, 36 tall; name y 264, 36 tall; reason y 308, 48 tall; figure row y 372, 48 tall; trend y 436, 144 tall; last note y 592, 40 tall. The rail and the detail pane start at y 160 while the card starts at y 220 (`top` 196 below the stage's top).

### 2.4 768 to 1023

The phone layout, centred at 520 wide. Not designed separately.

### 2.5 Desktop in the sidebar shell, from 1024 (O281; supersedes 2.2 and 2.3)

**Ruled (O281, O282, O283).** The owner approved Today drawn in the sidebar shell: "Approve, apply app-wide". From that ruling this section is Today's desktop layout, and the measurements of 2.2 and 2.3 (the icon rail, the 136 px left edge, the 32/36 header, the centred card) are superseded; they stay above, unchanged, until the build pull request moves the code that is checked against them. The shell itself (the sidebar, the brand, the page header's type, the content's edges and the wide-window rule) is shared 9.33; this section gives only what is Today's. Under 1024 nothing changes (2.1, 2.4).

**Source.** [`desktop-shell/prototype.html`](desktop-shell/prototype.html), the approved drawing, wins where this section and the file disagree. Set its "proto" switch "Wide window" to "leave sky" (O283) before comparing a window 1524 px or wider; it opens on "fill", which was not taken. Its phone layout is the approved [`prototype.html`](prototype.html)'s, with the five-item dock (O261); it hides the phone's date, which this doc does not (3.1, O254: the doc and O254 stand; do not copy the drawing there). Measured values below: the docs writer, 2026-12-10, headless Chromium, fonts loaded, after the entrance, header 48 and "leave sky". Ranges are computed from the track rules and checked at their ends.

**Was and becomes, at 1440x1000:**

| Part           | Was (2.2)                                                 | Becomes                                                                                |
| -------------- | --------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| Navigation     | Icon rail, 28, 316, 84 × 368 (five items)                 | The sidebar, 16, 16, 216 × 968, with the brand at 42, 44 (shared 9.33)                 |
| Page padding   | `24px 32px 24px 136px`                                    | `24px 16px 24px 248px`                                                                 |
| Columns        | 372 / flexible (496) / 356, gap 24                        | 352 / 440 / 336, gap 24; every column starts at the one before it, none centred        |
| Header         | Title 32/36 over the date 14/20; 372 × 56 at 136, 24      | Title 48/52 over the date 16/24, 76 tall, at 248, 24 (shared 9.33, O282)               |
| Filter tabs    | 136, 96, 372 × 52                                         | 248, 116, 352 × 52                                                                     |
| Rail tray      | 136, 160, 372 wide                                        | 248, 180, 352 wide                                                                     |
| Stage          | 532, 24, 496 × 756; the card centred in it                | The card's own column, 440 wide; the card starts at its left edge                      |
| Top card       | 560, 160, 440 × 620                                       | 624, 180, 440 × 620                                                                    |
| Skip, primary  | x 560 and 664, y 804, 96 and 336 wide (actions row y 780) | x 624 and 728, y 824, 96 and 336 wide (actions row y 800)                              |
| Week group     | 1052, 24, 356 wide; ring 120                              | 1088, 24; ring 120 at 1088, 24; text at 1232, 62                                       |
| Detail pane    | 1052, 160, 356 wide                                       | 1088, 180, 336 × 456                                                                   |
| `--top`        | 136                                                       | 156 (`--hh` 76 + 80: 16, tabs 52, 12)                                                  |
| Right edge     | 32 px from the window                                     | 16 px from the window; from 1524 wide the detail stops at 400 and the rest is open sky |
| Keyboard order | Tabs, rail rows, Skip, primary, then the dock last        | The sidebar first, then the tabs, rail rows, Skip, primary (6.2 below)                 |

The panes start 20 px lower than before (180, was 160), so in a 760 px window the card is 476 tall (was 496 at the same `--ch` rule); the card's own height rules (3.7) handle it.

**The grid** (from 1024; `--ch` is the card's height):

```
padding: 24px 16px 24px 248px     justify-content: start     column-gap: var(--gap)
--gap: 16px (24px from 1440)      --hh: 76px     --top: calc(var(--hh) + 80px) = 156px
--ch: min(620px, 100dvh - var(--top) - 128px)
1024 to 1167:  columns: var(--rail) 440px
               --rail: clamp(272px, 100vw - 704px - var(--gap), 372px)
               areas: "head stage" "chips stage" "rail stage" "rail actions"
from 1168:     --cw: 100vw - 264px - 2 * var(--gap)
               --cardw: clamp(344px, var(--cw) - 528px, 440px)
               --rail: clamp(272px, (var(--cw) - 968px) / 2 + 272px, 372px)
               columns: var(--rail) var(--cardw) minmax(0, 400px)      (O283; the drawing's "fill" was minmax(0, 880px))
               areas: "head stage week" "chips stage week" "rail stage detail" "rail actions detail"
```

The stage and its light span the card's column (`grid-area: 1/2/-1/3`), `top + ch` tall; the deck starts `top` down, so the card's top is at 180. The actions sit under the card (`margin-top: top + ch`, padding-top 24), at the card's width. Rail and detail: `margin-top: 12px`, so both start at 180, level with the card.

**Width bands:**

| Window       | Panes                                                                         | Queue                       | Card                                                                           | Detail                           | Gutter | Ring                 |
| ------------ | ----------------------------------------------------------------------------- | --------------------------- | ------------------------------------------------------------------------------ | -------------------------------- | ------ | -------------------- |
| 1024 to 1167 | Two: the queue and the card. The card turns over for the detail, as the phone | 304 at 1024 to 372 at 1092+ | 440                                                                            | On the card's back (3.7)         | 16     | 52, beside the title |
| 1168 to 1263 | Three                                                                         | 272                         | 344 to 439: the compact card (padding 24, name 32/39, figure 48, Skip icon 56) | 256                              | 16     | 88                   |
| 1264 to 1439 | Three                                                                         | 272 to 359.5                | 440                                                                            | 256 to 343.5                     | 16     | 88                   |
| 1440 to 1523 | Three                                                                         | 352 to 372 (372 from 1480)  | 440                                                                            | 336 to 399                       | 24     | 120                  |
| 1524 and up  | Three                                                                         | 372                         | 440                                                                            | 400, then open sky (shared 9.33) | 24     | 120                  |

From 1024 to 1167 and from 1264 the card's front is 2.2's desktop front: padding `0 32px 32px`, name 40/48, figure 56/56. Why two panes at 1024 (the designer's note): the sidebar takes 112 px more than the icon rail did, and three panes beside it would leave a card 264 wide at 1024, narrower than the phone's; the approved turn-over already carries the detail. The 1024 to 1167 band replaces the shared rule that the card turn is off at 1024 and up (shared 11): in this band the turn button, the tap on the card and the turn motion are the phone's (3.8, 5.6, 6.1), and Skip is the 96 px button with words. When the window crosses 1024 or 1168 a turned card is turned back.

**Measured boxes** (x, y, width × height):

| Part            | 1024x768                            | 1280x800             | 1440x1000            | 1920x1080            | 1440x760             |
| --------------- | ----------------------------------- | -------------------- | -------------------- | -------------------- | -------------------- |
| Title, 48/52    | 248, 24, 164.7 × 52                 | same                 | same                 | same                 | same                 |
| Date, 16/24     | 248, 76, 164.7 × 24                 | same                 | same                 | same                 | same                 |
| Week ring       | 438.4, 24, 52                       | 1000, 24, 88         | 1088, 24, 120        | 1108, 24, 120        | 1088, 24, 120        |
| Week text       | 498.4, 34, 53.6 × 32                | 1104, 36, 160 × 64   | 1232, 62, 167.3 × 44 | 1252, 62, 167.3 × 44 | 1232, 62, 167.3 × 44 |
| Filter tabs     | 248, 116, 304 × 52                  | 248, 116, 280 × 52   | 248, 116, 352 × 52   | 248, 116, 372 × 52   | 248, 116, 352 × 52   |
| Rail tray       | 248, 180, 304 × 492 (eight clients) | 248, 180, 280 × 492  | 248, 180, 352 × 492  | 248, 180, 372 × 492  | 248, 180, 352 × 492  |
| First rail row  | 256, 188, 288 × 56                  | 256, 188, 264 × 56   | 256, 188, 336 × 56   | 256, 188, 356 × 56   | 256, 188, 336 × 56   |
| Top card        | 568, 180, 440 × 484                 | 544, 180, 440 × 516  | 624, 180, 440 × 620  | 644, 180, 440 × 620  | 624, 180, 440 × 476  |
| Turn button     | 944, 180, 44 × 44                   | none                 | none                 | none                 | none                 |
| Skip; primary   | 568 and 672, 688; 96 and 336 × 56   | 544 and 648, 720     | 624 and 728, 824     | 644 and 748, 824     | 624 and 728, 680     |
| Detail pane     | none (the card's back)              | 1000, 180, 264 × 492 | 1088, 180, 336 × 456 | 1108, 180, 400 × 456 | 1088, 180, 336 × 456 |
| Detail wells    | none                                | 240 wide from x 1012 | 312 wide from x 1100 | 376 wide from x 1120 | 312 wide from x 1100 |
| Open sky, right | none                                | none                 | none                 | 412 px (from x 1508) | none                 |

Also measured: 1100x760 (two panes: queue 372, card 636, 180, 440 × 476, ring 506.4, 24); 1168x800 (queue 272, card 536, 180, 344 × 516, Skip 56 wide, detail 896, 180, 256 × 512, ring 88 at 896, 24); 1264x800 (card 440, detail 256); 1524x900 (detail 400); 2560x1300 (detail 400, 1052 px of open sky). At 1024x640 the card is 356 tall; at 1024x480, 196; below 640 tall Today was not checked by the designer (shared open point 45).

**The week ring and its words.** The shared ring (shared 9.5) in three sizes here; shared 9.5's "Medium 1024 to 1279" and "Large ≥ 1280" bands describe the rail layout until the build:

- 1024 to 1167: 52 px, in the header row at the queue column's right end (`grid-area: head; justify-self: end`), top-aligned with the title, 52 tall, gap 8; stroke 3 in 44 units (computed 3.5 px); figure 20 px display 650, 16 px with −.02em for three characters, 13 px with −.02em for four ("1.0k"); the phone's short words at 12/16: "of **N**", then "this week".
- 1168 to 1439: 88 px, in the detail column (`grid-area: week; justify-self: start`), top-aligned with the title (y 24), ring then words, gap 16; figure 40 px, −.03em; words 14/20, the total display 650 20/24, then "check-ins done this week" (3.2).
- 1440 and up: 120 px, gap 24, figure 56 px, −.03em; otherwise as 88.
- The digit rule for 88 and 120 stays shared 9.5's. On an empty filter the whole group fades out (3.2), in every band.

**Filter tabs.** Over the queue, 16 under the header, the queue's width. The compact tabs (13 px, padding `0 2px`, gap 4) now follow the tabs' own width, not the window's: under 340 px wide (`@container (max-width: 339px)`), which is 1024 to 1059, and 1168 to 1399.

**States in the shell.** Loading, empty filter, day cleared and many clients are 4.1 to 4.4 in the new columns: a cleared day drops the filters, the queue (on the phone, the tokens) and the detail pane, and the hero is centred in the whole content area beside the sidebar, with the title and date at its top left, however the day was cleared (owner ruling, 2026-12-23: "In case there is no content, no client, there is no need to show the client list ... and ... filters"; it replaces `grid-column: 2/-1`); the empty-filter note sits in the card's column; while loading the detail pane is at least 336 tall. Error (4.7) spans the whole content (`grid-column: 1/-1`) under the title and date. The drawing puts a round veil behind the error note (visible in dark); the build has none yet (issue 395, O303). Offline (4.7): on desktop the pill sits level with the title over the card's column (`position: absolute; left: 248px + queue + gutter; top: 24px`, computed 568 at 1024 and 624 at 1440 wide), not under the date as 4.7 words it, so going offline moves nothing (the designer's choice, which stands as drawn: a reading of the coordinator). On the phone it stays under the title.

**Keyboard order on desktop** (replaces 6.2's desktop line): the sidebar's five items (Today, Clients, Inbox, Tools, Account); the four filter tabs; the rail rows in order (done rows skipped); from 1024 to 1167 the card's turn button; the empty note's or the hero's button when shown; Skip; the primary. The header holds no control; the detail pane holds none. The designer tabbed through it at 1440 and 1024 in both themes; Up arrow skipped, Right arrow opened the form, Escape closed it.

**Contrast in the shell** (the designer's measurements on real pixels at the shipping glass values, lowest reading per pair, light / dark): week words 12.02 / 10.32; tabs, current 14.78 / 9.60, others 7.83 / 8.30; card name 14.86 / 9.85; detail weight 10.41 / 11.80; card back (two panes) note 12.56 / 14.73; error note heading 12.34 / 9.53. One pair under 4.5:1: the empty-filter heading ("No red flags left", 22 px 650, `ink` on open sky) reads 4.26:1 in dark at the noon light (median 4.82); at 22 px bold it passes the 3:1 large-text rule. The designer proposed giving the note the day-cleared hero's round veil (measured 9.74 with it) and did not apply it, since the note is an approved part (open point 19). The error note in the drawing has that veil (it is new there).

**Not to copy from the drawing.** The phone's date is hidden there (3.1 and O254 stand). The "proto" pill and the glass tab are review tools. At 390 the "+2 more" token reaches a few px past the right edge when focused; the approved file does the same, and it is not a design choice.

## 3. Parts

### 3.1 Header

- Title "Today" (shared type table: screen title). On the sky, `ink-sky`.
- Date (both layouts, O254): 14/20 `ink-sky` on desktop, 12/16 on the phone (owner's pick "12/16, smaller"), no wrap, under the title: weekday, day, month in full ("Saturday 5 December").
- Phone: the week ring sits in the header row's right cell (3.2).
- Under 400 px the header gap is 8.
- In the sidebar shell (2.5, O282) the desktop title is 48/52 and the date 16/24 (shared 9.33). The phone keeps 12/16 for the date (O254); the desktop-shell drawing hides the phone's date, and this doc and O254 stand.

### 3.2 Week ring and text

The shared week ring (shared 9.5). Ring first, then the text.

- Phone: 44 px ring; text 12/16 `ink-sky`, left-aligned: "of **N**" then, on a second line, "this week". The total is a rolling number at 650. Under 375 px "this week" is hidden.
- Desktop: 120 px ring (88 at 1024 to 1279); text 14/20: "of **N**" with the total in display 650 20/24, then "check-ins done this week" on a second line.
- The figure is the number of owed check-ins done this week; it moves only when an owed check-in is done. Reviewing a red flag or a draft does not move it.
- Phone digit rule (ruling O181, "Shrink the digits"): shared 9.5.
- Empty filter on desktop: the whole week group fades out (opacity 0 over 240 ms, no pointer events) so only the centred note shows (ruling O181, "Hide the ring on an empty filter"). On the phone it stays.
- Day cleared: the ring moves to the stage (5.5).
- No week to show (ruled, O200): when `week` is null (the role may read no check-in) or its total is 0, the ring and its "of N this week" text are hidden and nothing takes their place; never "0 of 0". If the day is also clear, the stage shows the shared empty note in place of the hero ring: check disc, "Today is clear.", then "Next check-in {date}." when a next due date exists, and the "Open Clients" button (proposed default, O200; no approved file draws it).

### 3.3 Filter tabs

A shared segmented control on far glass, named "Narrow the queue", four buttons sharing the width: **All**, **Overdue**, **Drafts**, **Flags**, each followed by a rolling count in `ink-2` 500. The pressed one is `aria-pressed=true`. Choosing one narrows the token row and the stack.

- Phone variant (a quieter, shorter bar so the card gets the room): 4 above; padding 3; radius 17; buttons 34 tall, 13 px, radius 14, padding `0 6px`, thumb radius 14; a 6 px transparent overhang above and below each button keeps a 46 px touch area. The bar has only its 1 px `edge` ring, no drop shadow.
- Desktop: the shared control at full size (padding 4, radius 22, buttons 44 tall, 14 px, padding `0 6px` as each shares the width), 16 above.
- No scope switch (Mine / All coaches): ruling O179.

### 3.4 Token row (phone) and rail (desktop)

One token per client, in the deck's order. Each is the shared avatar token.

**Phone:** a row of 44 px tokens, 12 apart, padding `12px 16px`, scrolling sideways with no scroll bar and no tray (the row's glass is switched off). It shows the **next six**, then a "+N" token (ruling O181, "Show the next few, then a count"): to-do tokens come before done ones, the current client first; the seventh and later are hidden and counted. "+N" counts the hidden to-do clients, is a 44 px far-glass disc with "+N" at 13 px, is named "N more clients. Open Clients", and opens Clients. It is hidden when there is nothing to count and never shown on desktop. The count is redone when the width crosses 1024 px.

**Current client, phone:** a disc 6 px outside the token (so 56 px), filled with the `g1` tint only (no sheen, no `edge` ring, no drop shadow: not the far-glass recipe) with a 2 px `lens` ring at its outer edge (`box-shadow: inset 0 0 0 2px lens`). It sits under the token (`z-index: 0`; tokens are `z-index: 1`), so it shows as a 6 px band around the token's own far-glass disc. It slides to the current token on the control spring curve (390 ms; size and place) and fades over 240 ms. The row scrolls so the current token's centre sits at the row's middle (`scrollLeft = token left - row width / 2 + 22`; smooth, instant under reduced motion).

**Desktop, as built (ruled, O200):** the rail is the shared list of shared 9.16, Clients' version: the tray with no drop shadow, rows edge to edge (no gap), 40 px discs on far glass `g1`, and the lens with its lift shadow (`0 10px 24px -14px lift-sh`) under the current row in place of the flat cursor. **The Today prototype file still draws the older rail**, described in the rest of this paragraph; where they differ, the shared list part wins. **As built (2026-12-10, O291, O292):** the rail's cursor is the shared lens with its own fill (`rgba(255,255,255,.6)` light, `rgba(255,255,255,.104)` dark) and a `rule` ring in place of `edge` (shared 9.16), the same lens the Clients roster draws, neutral with no accent tint; and a rail row carries the row's own focus ring, 2 px `focus`, 2 px inside, radius 20, in place of the app's old ring (2 px outside, square, the brand colour). Today's own primary still draws the app's old ring.

**Desktop, as the file draws it:** one far-glass tray, radius 28, padding 8, rows 4 apart, scrolling up and down. Each row is the shared list row (shared 9.16): `min-height:56px`, padding `8px 16px 8px 12px` (12 px in on the left, 16 on the right), radius 20, gap 12: the 40 px disc; the name (16/20, 500; 650 on the current row) over a status line (14/20 `ink-2`: the kind's words, "Red flag", "Check-in overdue", "Draft plan", or "Done"); then on the right the days waiting, "N d" (14/20, 500, `ink-2`). The current row has the shared thumb as its cursor (radius 20) and its status and days turn to `ink` (secondary ink on the thumb would drop under 4.5 in dark). Done rows show their name in `ink-2`. No badges on desktop. The status line is words only, with no icon (unlike the Clients row, shared 9.16), and every row shows its "N d", a done row too, except in day cleared (4.3) and while loading. When the current row is out of view the tray scrolls so the row's top edge sits at the tray's middle (`scrollTop = row top - tray height / 2`; smooth, instant under reduced motion). The rows have no hover look in this file.

**States of a token:** to do (initials; badge for flag or draft on the phone); current (ring or thumb, `aria-current="true"`); done (lens disc with a check, disabled, label "Done"). A done token pops (shared 9.4).

**Name of a token:** "{name}. {status}, waiting {days} days" while to do; "{name}. Done" when done.

**Tap a token:** that client comes up (5.9).

### 3.5 The stack

Up to four cards are kept: the top card and three behind. Each step back is one `peek` (36 px) up and 5.5% smaller, scaled from the top centre (`transform-origin: 50% 0`): `translateY(-36px × d) scale(1 - .055 × d)`. Depth changes move on the card spring (440 ms `cubic-bezier(.3,1.4,.5,1)`), opacity over 240 ms.

| Depth | Glass                            | Shows                          | Interactive              |
| ----- | -------------------------------- | ------------------------------ | ------------------------ |
| 0     | Mid glass, blurred, lit edge     | The whole front                | Yes (drag, tap, buttons) |
| 1     | Far glass `g1`                   | Its strip only, as a peek      | Tap brings it up         |
| 2     | Far glass `gd2` (a step fainter) | Its strip only, as a peek      | Tap brings it up         |
| 3     | Hidden (opacity 0)               | Nothing, ready to step forward | No                       |

A peeking card's strip shows the client's name (bold) on the left and its short status on the right ("Red flag", "Overdue 109 d", "Draft v2"), in place of the kind label. Its body is hidden. Back cards are hidden from assistive technology and their turn buttons are disabled. Pointer: the top card shows `cursor: grab` (desktop too, where a tap does nothing) and `grabbing` while dragged; a peeking card shows `pointer`. No card has a hover look.

**The stage light:** behind the top card a radial pool of its kind's light (`pcm`), at `need-a` strength, larger than the card (inset −14% top, −34% sides, −24% bottom on the phone; 10% top, 0 sides, −10% bottom on desktop). It is one round layer per kind (`border-radius: 50%`, `radial-gradient(closest-side, pcm, transparent)`), all stacked, the kind showing at `need-a` and the others at 0. It changes colour by crossfading over 500 ms `linear`. While the card is dragged it follows at 60% of the card's travel, and returns on the card spring. When the day is cleared it is the clear light at 70% of `need-a`.

### 3.6 The card, front

Radius 28, mid glass, `overflow:hidden`. Text cannot be selected. The card is a size container so short cards drop lines (below). Padding `0 24px 24px` (desktop `0 32px 32px`; 24 at 1024 to 1279).

In order, each fact once: the strip says the kind, the figure says how much, the caption says since when, the sentence says what is missing.

1. **Strip**, 36 tall: the kind's icon (16 px, stroke 2.2) and words in the kind's colour, 14/20 650, gap 8. On the phone, the turn button at the top right (3.8).
2. **Name**, 8 below the strip (shared type: card name).
3. **Reason**, 8 below, 16/24 `ink-2`, at most 36 characters wide, `text-wrap: pretty`.
4. **Figure row**, 16 below, baseline-aligned, gap 8: the figure (shared: card figure), the unit (display 650 20/24), the caption (14/20 `ink-2`).
5. **Trend**, 16 below, takes the free height (at least 48): the chart's caption line, then the chart (both shared 9.18, Today's column).
6. **Last note**, 12 below, 14/20: "Last note, {date}." in `ink-2` on its own line, then one line of the note in `ink`, cut with an ellipsis. Bold, italic and lists show as on the client's page (shared 9.26). A link is plain words here, because the card is dragged. (Owner, 2026-12-25: "A: one line", "Open in Earlier notes (Recommended)".)

**Copy per kind** (from the file):

| Kind     | Strip                       | Figure, unit                          | Caption              | Reason                                                                             | Peek status   | Primary action    |
| -------- | --------------------------- | ------------------------------------- | -------------------- | ---------------------------------------------------------------------------------- | ------------- | ----------------- |
| Red flag | `flag`, "Red flag"          | Weight change, "kg" (e.g. −3.1)       | "in 7 days"          | "Rapid weight loss at the {date} check-in. Nobody has reviewed it yet." (see 12.2) | "Red flag"    | "Review check-in" |
| Overdue  | `clock`, "Check-in overdue" | Days overdue, "day" or "days"         | "since {date}"       | "The check-in has not been started.", with "Long overdue. " in front past 30 days  | "Overdue N d" | "Start check-in"  |
| Draft    | `doc`, "Draft plan"         | Days since the draft was made, "days" | "waiting to publish" | "Plan v{n} is ready. The client cannot see it until you publish."                  | "Draft v{n}"  | "Review draft"    |

Two more kinds (ruled, O200; they appear under All only, no new filter tab), with the shared tokens and no new colour:

| Kind         | Strip                                    | Figure, unit                                    | Caption                   | Reason                                                                                           | Peek status    | Primary action   | Light           |
| ------------ | ---------------------------------------- | ----------------------------------------------- | ------------------------- | ------------------------------------------------------------------------------------------------ | -------------- | ---------------- | --------------- |
| Due today    | `clock`, "Check-in due today" in `ink-2` | latest weight, "kg" (no figure row without one) | "latest weigh-in"         | "The check-in is due today."                                                                     | "Due today"    | "Start check-in" | draft (teal)    |
| Plan blocked | `alert`, "Plan blocked" in `over`        | number of clashes, "clash" or "clashes"         | "with their restrictions" | "Plan v{n} includes {item}, which clashes with {restriction}.", plus " and {N} more" when needed | "Blocked v{n}" | "Review plan"    | overdue (amber) |

Every word, colour and light in these two rows is (proposed default, O200; no approved file draws it); the `alert` symbol is the Clients one (shared 8).

Dates read as day and short month ("18 Aug").

**The chart:** the shared weigh-in chart (shared 9.18), built with the values in the Today column of its table (area, baseline, plot height, caption, accessible name). The end dot takes the card's kind colour. It draws in when the card becomes the top card (5.4). Full axes with ticks (ruled, O313; shared 9.18): kg ticks on the left and a date under every weigh-in, taken out of the trend's own space, so the card keeps its height; on the phone card not every date fits, and the first and the last always show with the rest thinned evenly. Each weigh-in keeps its date from `GET /v1/today` (the `recordedOn` of each weight, its day at the client's outlet). The axes do not draw in; the line draws into them. A client with fewer than two weigh-ins shows the chart's no-data state, filling the trend's space (shared 9.18, ruled O200).

**The unit (O696).** On the web every weight on Today is in the unit the coach chose: the figure and its unit's name, the earlier weigh-ins, the chart's axis, caption and name. Where this file writes "kg", a coach who chose pounds reads "lb". A change is worked out in kg and rounded once, in the shown unit. The phone app stays in kg.

**Short cards** (container queries on the card's height):

| Card height ≤ | Change                                                         |
| ------------- | -------------------------------------------------------------- |
| 340 px        | Last note hidden; name 24/28; figure row 8 below; figure 40/40 |
| 260 px        | Reason hidden                                                  |

**A window too short for the card** (web, issue 700: 200% zoom, a phone in landscape). On the phone layout things give way in this order. First the chart gets shorter, until the card is 288 tall (the plot at its 48 minimum, with its dates). Then the second card behind goes and the deck starts 36 higher, then the first. That covers windows down to 618 px. The owner, 2026-12-24 (O672), on the cards behind going away one by one, so that the card, its graph and both buttons are whole and the bottom bar can be read: "Yes, this look (Recommended)". Shorter than that, and from 1024 wide when the card would be under 261, the card is 340 tall, the cards behind stay and the whole screen scrolls to it. At opening the two buttons are then below the dock, never behind it. The name, the reading and the reason are never cut; a two-line name or a three-line reason can cut the bottom of the chart in a card under 340. The dock and the sidebar stay where they are. While it scrolls, a finger or a mouse drag moving up or down on the card, and the Up and Down keys, scroll the screen, so Skip is by its button; the swipe to act stays. Skip names the Up key (`aria-keyshortcuts`, 7) only while that key skips: not here, and not with one client left. That is every phone window under 618 px. The owner, 2026-12-24 (O657, asked when the line was at 663 px), on swiping up scrolling there and only the Skip button skipping: "Yes, scroll there (Recommended)". A cleared day and an error note do not scroll. On the phone layout a button that takes keyboard focus stops above the dock (84 px and the safe area; WCAG 2.4.11, technique C43). A window of 690 px or more is drawn as measured here.

**Drag stamps** (3.9) and the **done stamp and sweep** (5.6) are layers of the card.

### 3.7 The card, back (phone only) and the detail pane (desktop)

One design, two places: the back of the card on a phone, the right pane on desktop (ruling O181, "No flip on desktop" and "Recessed glass sections"). Only what the front does not say. Three recessed wells (shared 4), 8 apart:

1. **Earlier weigh-ins** (`scale` icon): four rows, newest first, each against the week before: the date (`ink-2`, pushed left), a mark, the weight ("83.6 kg", 500, at least 7 characters wide, right-aligned). Rows at least 32 tall (30 on the card back), 14/20, gap 8, a 1 px `rule` between rows. The mark is a direction glyph (12 px, stroke 2.75: `ne` up, `se` down, `flat` level), then a 20 by 3 px bar (radius 2) after it (the bar has `order: 1`) filled in `ink-2` by how far it moved against the largest move shown (the rest in `rule`), gap 4. The direction is also said in words for screen readers ("up on the week before", "down on the week before", "level with the week before"). No second column of figures.
2. **Earlier notes** (`note` icon): a dated rail: a 1 px line (`rule`, fading out at 70%) 3 px from the left, a 7 px `ink-2` dot per note, the date 12/16 500 `ink-2`, the text 14/20, 2 below. Gap 8, 20 px text inset. The note keeps its formatting (shared 9.26): on the web the first press on a link shows its address under the note and the second opens it, and pressing a link neither drags nor turns the card. When a long note runs past the card, the address stays 12 px above the card's edge. It sits on a solid label (`solid-mid-near`, radius 8, padding 2 8), so it reads over the note, and lets a press through to a link under it. Keyboard focus on a link past the card scrolls the wells, not the name or the turn button, until the card turns back. The phone app shows the note's words without formatting for now.
3. **Plan** (`doc` icon): one line, 14/20, and the raised chip (shared 4): "Live" with a 6 px filled dot, or "Not live" with a hollow dot (1.5 px ring). The chip's text is `ink` (inherited) and the dot draws in the text's colour (`currentColor`), so the dot and the ring are `ink` in both themes. The line reads "Plan v{n}, published {date}"; for a first draft with no earlier version, "No earlier version" and "Not live".

Well headings: 12/16 500 `ink-2`, the icon 14 px stroke 2.2, gap 6, 4 above the content.

**An empty well (ruled, O255):** all three wells always show; a well with nothing in it keeps its heading and says so in one line, 14/20 `ink-2`, padding `6px 0` (the shared empty well, shared 4): "No earlier weigh-ins yet." (fewer than three weigh-ins), "No earlier notes yet.", "No plan yet." (no live plan). A well the card's height drops (table below) stays hidden. The desktop pane shows for every top client, with the same empty wells.

**Desktop pane:** far glass, radius 28, padding 12 (so the wells' 16 radius is concentric), wells padded 16. It holds four weigh-ins, two notes and the plan. When the client changes, its content fades toward 0 (opacity, 240 ms, default `ease`); 120 ms in, when it has reached about .2 (computed), it is replaced, and the new content shows at once at full opacity: it is inserted new, and a new element does not transition, so there is no fade in. With nobody up it is not shown.

**Card back:** padding `0 12px 12px`; its strip (margin `0 12px`) carries the client's name (display 650 16/20, `−.01em`) and the turn button. The notes well takes the free height. A note has no line clamp: the well keeps its content's height (it never shrinks below it), so a long note pushes the plan well down and the card's edge clips both (`overflow: hidden`), with no fade. Only the card's height drops parts (table below). The desktop pane scrolls instead (`overflow: auto`); the front's last note is clamped to one line. At 390x844 (card 442 tall) it holds four weigh-ins, one note and the plan. A shorter card drops parts:

| Card height ≤ | Hidden on the back  |
| ------------- | ------------------- |
| 500 px        | The second note     |
| 410 px        | The fourth weigh-in |
| 390 px        | The plan            |
| 310 px        | The notes           |

### 3.8 The turn button (phone)

A real button on each side, named "Turn the card over: earlier weigh-ins, notes and plan for {name}" on the front and "Turn back to the summary for {name}" on the back. A 44 by 44 target at the strip's top right (12 px past the content edge), holding a 28 px round seat on `field` (thumb recipe edges) with the `turn` glyph (16 px, stroke 2.2) in `ink-2`, 4 from the top. Shown only on the top card. Focus follows it to the other side. Hidden on desktop. A tap anywhere on the card does the same (6.1).

### 3.9 Drag stamps

Pills on the card that fade in with drag progress: padding `8px 12px`, radius 12, 16/20 650, gap 8, the `g3` tint as a flat fill with the `edge` ring and `shadow`. A stamp has no blur of its own (no backdrop filter on a blurred card). Text `ink` unless the stamp says otherwise. Their opacity has no transition: it follows progress frame by frame and cuts to 0 when the drag ends.

- **Act** stamp: `lens` fill, `on-lens` text, the kind's action words and a `right` arrow, 16 from the left (24 on desktop), 56 from the top, tilted −7°. Opacity = act progress.
- **Skip** stamp: an `up` arrow and "Skip" in `ink`, centred, 24 from the bottom. Opacity = skip progress.

### 3.10 Actions

Two buttons under the stack, sharing one left and right edge with the card on the phone, at the card's width under it on desktop:

- **Skip** (quiet, far glass): `up` icon and "Skip", 84 wide (96 desktop; 56 and icon only at 1024 to 1279). Named "Skip: send this client to the back of the queue", shortcut Up arrow. Swells to `1 + .07 × skip progress` during an upward drag.
- **Primary** (lens): the kind's action words ("Start check-in", "Review check-in", "Review draft") and a `right` arrow; takes the rest. Shortcuts Right arrow and Enter. Swells to `1 + .035 × act progress` during a rightward drag.
- Phone: 46 tall, radius 14, 15 px. Desktop: 56 tall, radius 16, 16 px.
- With nobody up (empty filter, day cleared) the row fades out and takes no input. While loading it sits at opacity .4 with no input. Skip does nothing when only one client is left. The swells ride the press transition (`transform` 420 ms on the control spring curve), so they trail the finger slightly and settle back over 420 ms when the drag ends.

### 3.11 Dock

The shared dock (shared 9.3), with Today selected. From 1024 px it is the sidebar of the desktop shell (shared 9.33, O281; 2.5).

## 4. States

| State         | Drawn by the prototype? | What it shows    |
| ------------- | ----------------------- | ---------------- |
| Loading       | Yes                     | 4.1              |
| Populated     | Yes                     | Sections 2 and 3 |
| Empty filter  | Yes                     | 4.2              |
| Day cleared   | Yes                     | 4.3              |
| Many clients  | Yes                     | 4.4              |
| Long names    | No                      | 4.5              |
| Large numbers | Partly (the ring)       | 4.6              |
| Error         | No                      | 4.7              |
| Offline       | No                      | 4.7              |

### 4.1 Loading

The screen's own blocks breathe (shared 9.8); no spinner.

- **Card skeleton**, in the deck's place: far glass, radius 28, padding `10px 24px 24px` (`10px 32px 32px` desktop), a column of bars: 30% × 16; 64% × 32, 20 above; 92% × 16, 14 above; 60% × 16, 8 above; 40% × 44, 20 above; a bar taking the free height, 24 above; 84% × 14, 16 above.
- **Tokens** (phone): discs on `field` with an `edge` ring, no initials, icons or badge; no current-client ring.
- **Rail rows** (desktop): the disc as above; a name bar 60% × 16 (2 above and below) and a status bar 40% × 12 (6 above, 2 below); days hidden. As built (O200), the rail's loading row is the shared waiting row (shared 9.16: 58% × 14 and 36% × 12, radius 8).
- **Detail pane** (desktop): an empty far-glass pane, at least 336 tall, with no bars: its content is hidden (on first load it has none yet).
- **How many:** the file draws one waiting token or row per client it already holds (the twelve demo clients on first load, plus the "+N" disc on the phone, whose six-and-count is applied only once data arrives; on a replay the previous count stays). A fixed number of waiting tokens and rows before the data is known is not specified in the prototype (open point 17).
- Hidden: the cards, the empty note, every count, the ring's figure and arc, the week text.
- The actions sit at opacity .4 with no input.
- The prototype's loading lasts a timed 700 ms (650 on replay). **Ruled (O200):** the skeleton shows only if data has not arrived after 150 ms, and goes the moment data arrives, with no minimum time (changed 2026-12-12 by the owner: "Drop the minimum on first visit"; it was a proposed default of at least 400 ms, O200; no approved file draws it). Waiting 150 ms before it shows is what keeps a fast answer from flashing it. It fades out over 240 ms while the normal entrance (the deal, 5.1) plays. No answer after 10 s (proposed default, O200; no approved file draws it): the error state (4.7). Refresh: quietly when the coach returns to the screen or the app, never with the skeleton (it may bring back work after a cleared day: 4.3, open point 16); changes use the filter re-deal motion (5.3) and counts roll. The top card is never swapped while a finger is on it or it is turned. No pull to refresh (the deck does not scroll unless the window is too short, 3.6).

### 4.2 Empty filter

A filter with nothing left in it while other clients still wait. The shared empty note (shared 9.7), centred in the deck's place:

- Title: "No overdue check-ins left", "No drafts left" or "No red flags left".
- Line: "{N} other still needs you." or "{N} others still need you."
- Button: "Show all {N}", which returns to All.
- The actions fade out. The detail pane is not shown.
- Phone: the token row is hidden (its space stays).
- Desktop: the rail stays; the week ring fades out (ruling O181).

### 4.3 Day cleared

Nobody left to do (ruling O181, "Ring becomes the hero"). The week ring itself, the same element, moves from the header into the centre of the stage and grows (5.7), so nothing is shown twice.

- The hero ring: shared 9.5 (hero rows). Its text sits inside the ring under the figure: "of **N** this week", 14/20 `ink-2` with the total in `ink` 650, centred, in a band `ring × .36` tall pulled up by the same amount.
- Under it, 24 below: "Today is clear." (hero line, `ink-sky`), padding `0 16px`, centred.
- 24 below that, one quiet far-glass button, 56 tall, padding `0 20px`: "Open Clients" with a `right` arrow. It opens Clients. Ruled (O302, "56, fix the doc (Recommended)"): both approved drawings render it 56 tall, because their `.act` height wins over `.hero-go`'s 48; this line said 48.
- A round veil of the page colour behind the hero (`min(560px, 150%)` across, `radial-gradient(closest-side, vig 35%, transparent)`, fading in over 500 ms `linear`) keeps the line readable on open sky.
- Placement: the hero is a flex column filling the stage, centred both ways, holding the ring group (ring and its inner text band) then the line and the button. The whole group is centred, not the ring: the line and button take their space even while they are still transparent.
- The clear light pools behind it.
- The actions fade out.
- Once the ring lands on the stage, the filters, the tokens (phone) and the queue (desktop) are not drawn (owner ruling, 2026-12-23, 2.5).
- Desktop: the detail pane goes away and the stage and its light take the whole content area (2.5, ruling 2026-12-23); the hero centres in it. Order after the last done moment (5.7 times): at 480 ms the pane's content starts its fade (3.7) and the clear light starts its 500 ms crossfade; at 600 ms the pane is emptied and disappears (a cut); at 940 ms (480 + the 460 ms wait of 5.8) the stage and its light jump to the wide columns (a cut; the grid change has no transition) and the ring's flight starts from the header to that stage's centre.
- The live region adds "Today is clear."
- When there is work again, the ring goes back to the header. The file reaches this only through Reset, which reruns the whole entrance with the ring cut back into the header (no flight). Its script also holds the reverse flight, which no control in the prototype reaches: the ring flies from the hero to its header slot on the layout spring (492 ms) with its text hidden for the first 70%, its stroke widens back to 3 units over 390 ms, the line and button fall back (opacity 240 ms, transform 390 ms), the veil fades out (500 ms `linear`) and the stage narrows as a cut. What triggers it in the product (new work arriving while the screen is open) is not specified in the prototype (open point 16); the quiet refresh on return (4.1, O200) is the likely trigger.

### 4.4 Many clients

- Phone token row: the next six, then "+N" (3.4).
- Week ring figure: the phone digit rule (shared 9.5). The prototype's "Many clients" control previews 125 more done and 236 more in total.
- Desktop rail: all rows, the tray scrolls.

### 4.5 Long names (not drawn)

What the file does: the card name wraps; the peek strip and the tab labels never wrap and are clipped by their card; desktop rail names wrap. **Ruled (O200), the Clients file's approved rule:** the card name takes two lines, then an ellipsis; the name on a peeking card and on the card's back one line, then an ellipsis, with the short status on the right always keeping its space; a desktop rail row one line, then an ellipsis. Assistive technology always gets the full name. The filter tabs hold fixed words and never shorten. Initials always take two letters, so the token is safe.

### 4.6 Large numbers (partly drawn)

- Week ring (phone): specified (shared 9.5).
- Ruled (O200): days (the card figure and the rail's "N d") in full up to 999, then "999+" (proposed default, O200; no approved file draws it). A weight change has one decimal and never more than five characters ("−12.5"); from 100 up, in kg or in lb, it drops the decimal ("−110" for −110.2 lb, O696). Type never shrinks in these places. The demo data reaches 109 days, which fits at 48 px.
- Filter counts (ruled, O200): in full up to 999, then "1.2k", as the ring writes thousands; assistive technology gets the exact number.

### 4.7 Error and offline (not drawn)

Not drawn by the prototype. **Ruled (O200):**

- **Cannot load:** the title and date stay; the ring, tabs, tokens and buttons are hidden; centred on the screen, the shared note (shared 9.7) with the `alert` disc: "Can't load today" (proposed default, O200; no approved file draws it), "Check your connection, then try again.", button "Try again". If the server answered with a fault, the line reads "GymOS is having trouble. Try again in a minute." (auth's notice words).
- **Offline, or a failed refresh with data on screen:** everything stays, and the status toast says it (shared 9.62; owner, 2026-12-25, O769). It replaces the quiet pill under the date that this line named as a proposed default (O200). On the phone the toasts sit 8 above "Skip" and "Review check-in" (shared 9.59), so both buttons and the dock stay free. Nothing on the screen moves. Until the toast is built, the live pill still says "Offline. Showing the last update."

## 5. Motion, moment by moment

Values at normal speed (`k = 1`). Shared springs and easings: shared section 10.

### 5.1 Entrance

1. The skeleton shows while data loads (4.1).
2. On data: counts are set to 0, then to their values, so they roll up (shared 10.4). The ring's arc draws to its value (620 ms).
3. Cards are dealt from below, back to front: each starts at `translateY(46%) scale(.94)` and opacity 0 and moves to its depth on the card spring; the card three back starts at 0 ms, two back at 70, one back at 140, the top card at 210.
4. Tokens rise from `translateY(8px) scale(.7)` and opacity 0 on the layout spring, 28 ms apart, from 0 ms (with the first card of the deal), in the row's markup order. Hidden tokens keep their slot in the count, so on the phone the "+N" token, last in the markup, starts at `index × 28` (336 ms with the demo's twelve clients). On desktop the rail rows are the tokens and rise the same way.
5. The dock slides in (shared 9.3), 120 ms in.
6. The top card's chart wipes in (5.4).
7. Phone only, once per entrance, 1000 ms after it starts: the **nudge**. The top card rocks about its vertical axis so the turn is found without a label: `rotateY` 0 → −15° at 40% → 3° at 80% → 0, over 760 ms `cubic-bezier(.45,0,.25,1)` (one curve over the whole rock, shared 10.10). The nudge puts the card in its turning state, so it has the turn's `perspective: 1100px`, rocks about its centre (`transform-origin: 50% 50%`) and wears the turn's frozen glass, shadow layer and rims while it moves (5.6). Not under reduced motion, not on desktop, not if a drag, turn, sheet or other screen is in the way.

Controls jump to place on first layout (no transition), and their transitions return on the next frame.

**Everything else has no entrance of its own.** The title, the date, the filter tabs and their thumb, the ring's glass disc, the rail tray and the dock's place are on screen from the first frame of loading. When data arrives, the counts, the ring's figure and arc and the week text go from hidden to shown as a cut (no fade), then roll or draw (step 2); the actions go from .4 to 1 over 240 ms (default `ease`); the desktop detail pane's content appears at once 120 ms in (3.7).

**Opening on a day already cleared.** The ring starts in the header and flies into the stage at once (no 460 ms wait): the flight of 5.8 on the layout spring, its text hidden for the first 70%, while its arc draws from 0 and its figure rolls up; on landing the line and button rise and one hero pulse runs. The deal has no cards to deal.

### 5.2 Press

Shared 10.3, on every pressable: tokens, tabs, buttons, the turn button, the dock.

### 5.3 Filter change

1. The thumb slides (shared 9.1).
2. Tokens that stay move to their new places on the layout spring; tokens that appear fade in from scale .5 over 300 ms (`OUT`); hidden ones go at once (`display: none`, no fade).
3. The stack re-deals: cards no longer in the first four fade out where they stand (opacity 240 ms, default `ease`) and are removed after 300 ms; a new card starts one step behind its depth (`d + 1`: 36 px higher per step and 5.5% smaller) at opacity 0 and moves to its depth on the card spring (440 ms) while its opacity rises over 240 ms. Cards that stay move to their new depth on the card spring.
4. Counts roll; the ring and total update.
5. The stage light crossfades to the new top card's kind over 500 ms.
6. The current-client ring or thumb slides to the new current token.

### 5.4 Chart wipe

When a card becomes the top card its chart draws in: shared 9.18 (520 ms after 120 ms; none under reduced motion).

### 5.5 Drag and throw

Right acts, up skips. Left and down are not actions: they rubber-band at 22% of the finger's travel.

- **Start:** a press on the top card (not on a button or a link). Under 8 px of travel it is still a tap. Past 8 px it becomes a drag; a turn in progress lands at once so the card can be thrown.
- **While dragging:** the card follows the finger 1:1 (after rubber-banding), grows to 1.02 at once (the face's transitions are off while dragged, so the growth is a cut at the 8 px mark), and tilts `clamp(dx / 16, −11°, 11°)`, the other way if the press started in the card's bottom 40% (rotation origin 50% 80%). It keeps its blur. The stage light follows at 60%. Progress is `dx / 96` (right) or `−dy / 96` (up), clamped to 0..1; the matching stamp's opacity and button swell follow it. Direction is horizontal when `|dx| ≥ |dy|`. `will-change: transform` only while dragging.
- **Release:** speed is measured over the last five pointer samples. A throw commits when progress ≥ 1 (96 px), or when the speed along the throw is above .55 px/ms and progress is above .25 (24 px). A cancelled pointer never commits.
  - **Right, committed:** the card snaps back on the card spring and the sheet opens (act).
  - **Up, committed, with one client left:** no throw: the card snaps back like an uncommitted drag; the Skip stamp and Skip's swell followed the drag and reset.
  - **Up, committed (and more than one client left):** the card is flung to `y = −60%` of the window height, carrying its sideways drift (the release slope, clamped to ±.6), rotated 4° clockwise (always +4°, whatever the drift), and fades out; the next card comes up in the same frame the fling starts (the stack re-deals at once, as in 5.3 step 3).
  - **Not committed:** the card snaps back on the card spring (440 ms): its place, tilt and the 1.02 growth all return on that curve; the stamps cut to 0 (no transition); the swells return over 420 ms on the control spring curve; the stage light returns on the card spring.
- **Fling timing:** distance `dist` from where the card is; `v` the release speed. Default 300 ms on `cubic-bezier(.4,0,.9,.6)`, opacity on `ease-in` over the same time. With `v > .05`: `s = v × 300 / dist`. If `s ≥ 1` the card leaves at the finger's speed: `max(110, dist / v)` ms, `linear`. If `s < 1` the curve starts at the finger's speed and accelerates: 300 ms on `cubic-bezier(.4, .4 × s, .9, .6)`. Buttons and keys throw from rest. The card is removed 30 ms after.
- React Native (designers' notes): Gesture Handler `Gesture.Pan` with shared values on the UI thread, the card one `BlurView` in an `Animated.View`; the throw by `withDecay` or `withSpring({velocity})` from the pan's velocity.

### 5.6 Turn over (phone only)

**Tap against drag.** A press that does not travel 8 px and lifts within 400 ms turns the card. A press that did start a drag but lifts within 300 ms having travelled under 24 px also turns it (it never throws). The card turns away from the half that was tapped: right half `dir = +1`, left half `dir = −1`. React Native: `Gesture.Exclusive(pan.minDistance(8), tap.maxDuration(400))`; the tap's x against the card's half picks `dir`.

**The turn.** One spring drives everything: stiffness 240, damping 24, 512 ms (computed), one overshoot of about 2% and no second. Every keyframe is in the spring's progress, so .5 is exactly edge-on (computed about 96 ms in).

- While turning the card has `perspective: 1100px`; at rest it has none.
- The face rotates about its vertical axis from 0 (or 180 if showing the back) to `from + dir × 180`.
- Lift: scale 1 → 1.05 at .5 → 1.
- Shadow: the resting shadow (`shadow-near`) narrows to `scaleX(.14)`, drops 14 px and shifts 10 px to the leaving side at .5, then returns; a larger softer shadow (`0 44px 90px -24px lift-sh`) fades in to 1 at .5 and out.
- Light: a band 60% of the card wide (`linear-gradient(100deg, transparent, edge-hi 50%, transparent)`) crosses the leaving side from −120% to 60% (fading in) by .5, and carries on across the arriving side from 60% to 240%, gone by .9 (mirrored for `dir = −1`: 240%, 60%, −120%).
- Thickness: the two sides sit 2 px either side of the middle (`translateZ(2px)`; the back also `rotateY(180deg)`), hide their backfaces, and two 4 px rims in `edge-hi` (fading at their ends, 26 px in from top and bottom) stand at the long edges at 90°, so edge-on shows a lit 4 px edge.
- The stack behind dips 5 px and to 98.5% at .5 and recovers.
- While turning, the card's live glass is switched off and each side wears frozen glass (`g2f` with the sheen and `edge` ring, no blur), because backdrop blur and 3D do not mix. At rest one side is simply not shown.
- Focus, if it was on the card, moves to the other side's turn button. On the web the button's focus ring is round: 2 px `focus`, 2 px outside the 28 px seat, whole inside the card. It shows on the keyboard, not after a touch on the card or the button (B40, owner, 2026-12-25). The live region says "{name}: summary." or "{name}: earlier weigh-ins, notes and plan."
- The card can be thrown from either side. A drag that starts during a turn lands the turn at once.
- When the width crosses to desktop, any turned card turns back.

**Reduced motion:** the two sides crossfade over 120 ms; nothing rotates.

**React Native** (designers' notes): one shared value `p` from `withSpring(1, {stiffness: 240, damping: 24})`; two stacked `Animated.View` faces with `backfaceVisibility: 'hidden'`, `perspective: 1100` first in each face's transform, `rotateY: p × 180 × dir` (the back plus 180); lift `interpolate(p, [0, .5, 1], [1, 1.05, 1])`; the shadow a separate view with `scaleX` and `translateY` from `p` (Android: an image or Skia shadow; which one, and its values for the narrowing and the lift shadows, are not specified in the prototype, open point 15); the light a `LinearGradient` moved across each face; the rims two thin views rotated 90°, or a 1 px bright border peaking at `p = .5`. Do not rotate a live `BlurView`: swap it for a frozen backdrop (a snapshot or a tinted solid; the prototype uses the tinted solid) and swap the blur back on settle.

### 5.7 The done moment

After the coach finishes the action (the prototype's stand-in sheet: Done), the sheet closes (180 ms) and, 200 ms after the Done press, the moment runs:

| Time   | What happens                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0 ms   | A 96 px `lens` disc stamps the card's centre (scale .3 → 1 on the card curve over 300 ms, opacity in 80 ms) with a 48 px check drawing itself (`stroke-dashoffset` 30 → 0 over 240 ms `cubic-bezier(.16,1,.3,1)`, starting at 60 ms). A band of light 55% wide sweeps the glass (`translateX(-110%)` → `290%`, opacity .9, 520 ms `cubic-bezier(.4,0,.2,1)`). The card's content dims to .25 (both sides' content layers: strip, name, reason, figure, chart, note; opacity over 240 ms, default `ease`); the glass, the stamp and the sweep stay at full. |
| 260 ms | The card shrinks and flies into the week ring: it moves so its point at 50% across and 80% down lands on the ring's centre, scales to .1 and turns 14°, over 360 ms `cubic-bezier(.55,-.15,.75,.3)`, fading on `cubic-bezier(.7,0,1,1)` over 360 ms.                                                                                                                                                                                                                                                                                                       |
| 480 ms | The client is done: the token fills with a check and pops; the ring advances (620 ms), bumps and blooms green (shared 9.5); counts roll; the stack springs forward; the next chart wipes in; the live region says "{name} done. Next: {next}."                                                                                                                                                                                                                                                                                                             |
| 700 ms | The card is removed. Everything settles by about 920 ms.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |

Input is blocked from the start of the moment until 480 ms. React Native (designers' notes): `withSequence` and `withDelay`, `measure()` for the ring, a moved `LinearGradient` for the sweep.

Reduced motion: no stamp, no flight; the card fades, the state updates at once, the ring's figure changes without the bump.

### 5.8 The ring's flight (day cleared)

When the last card is done:

1. The done moment runs in the header as usual, except that the week's final step is held back.
2. 460 ms after the update (so the bump in the header finishes first), the ring is moved into the stage and flown there from where it was (first, last, invert, play): `translate` and `scale` from its old box to its new one, on the layout spring (492 ms). Its text is hidden for the first 70% of the flight, then fades in. Its stroke thins from 3 to 1.1 units (390 ms).
3. On landing: the held step lands: the arc closes (620 ms), the figure rolls, one pulse (scale 1.04 at 30% over 700 ms, bloom 1400 ms). The line and button rise 8 px and fade in (opacity 240 ms, transform 390 ms on the control spring).

Reduced motion: a cut with a fade. React Native (designers' notes): keep one ring component in an overlay above the screen; `measure()` its header slot and stage slot; animate `translateX`, `translateY` and `scale` with `withSpring({stiffness: 260, damping: 28})`; `strokeWidth` and `strokeDashoffset` through `useAnimatedProps`; hold the last count until the spring's completion callback, then the arc, the roll and one `withSequence` pulse.

### 5.9 Jump, skip, back

- Tap a token or a peeking card: that client comes up; the stack re-orders on the card spring; the cursor slides. Live region: "{name} is up."
- Skip (button, key, or upward throw): the card flies up (5.5); the next comes up. Live region: "Skipped. Next: {name}."
- Back (Down arrow): the client at the end of the queue comes back to the top. Live region: "Back to {name}." Motion: the returning client's card is made new one step behind the top (depth 1's place: 36 px up, 94.5%) at opacity 0 and moves to the top on the card spring (440 ms) while it fades in (240 ms); the old top card and the cards behind it each step back one depth on the card spring, so the card that was two back reaches depth 3 and fades out (240 ms); the card that was already hidden at depth 3 is removed at 300 ms. The stage light crossfades (500 ms), the cursor slides, the new top card's chart wipes in and the detail pane swaps (3.7). Nothing comes from off screen.

### 5.10 Count roll and ring

Shared 10.4 and 9.5.

## 6. Interactions and keys

### 6.1 Pointer and touch

| Gesture                                                  | Where             | Result                                |
| -------------------------------------------------------- | ----------------- | ------------------------------------- |
| Tap (< 8 px, < 400 ms)                                   | Top card, phone   | Turn over, away from the tapped half  |
| Short press (< 300 ms, < 24 px of drag)                  | Top card, phone   | Turn over, never a throw              |
| Tap                                                      | Top card, desktop | Nothing (no turn on desktop)          |
| Drag right, past 96 px or a flick > .55 px/ms past 24 px | Top card          | Act (opens the sheet)                 |
| Drag up, same thresholds                                 | Top card          | Skip                                  |
| Drag left or down                                        | Top card          | Rubber-band (22%), snaps back         |
| Tap                                                      | Peeking card      | That client comes up                  |
| Tap                                                      | Token or rail row | That client comes up (not a done one) |
| Tap                                                      | "+N" token        | Opens Clients                         |
| Tap                                                      | Turn button       | Turn over                             |
| Tap                                                      | Filter tab        | Narrow                                |
| Tap                                                      | Primary / Skip    | Act / Skip                            |
| Tap                                                      | "Show all N"      | Back to All                           |
| Tap                                                      | "Open Clients"    | Opens Clients                         |

### 6.2 Keyboard

| Key                           | Result                                         |
| ----------------------------- | ---------------------------------------------- |
| Right arrow                   | Act                                            |
| Enter (focus not on a button) | Act                                            |
| Up arrow                      | Skip; scrolls while the screen scrolls (3.6)   |
| Down arrow                    | Back one; scrolls the same way                 |
| Escape                        | Close the sheet                                |
| Tab / Shift-Tab               | Normal focus order (below)                     |
| Space                         | Nothing beyond the focused button's own action |

Keys are ignored while the sheet is open, on another screen, in a text field, or with Command, Control or Alt held.

**Focus order** (the markup's order; nothing sets `tabindex`):

- Phone: the four filter tabs; the tokens in the row's order, then "+N" (hidden and done tokens are skipped); the top card's turn button (the back's when turned), or, with nobody up, the empty note's "Show all N" or the hero's "Open Clients"; Skip and the primary, only with a client up; the four dock items. The week group and the cards themselves are not focusable.
- Desktop: the four filter tabs; the rail rows in order (done rows are disabled and skipped); the empty note's or the hero's button when shown; Skip and the primary, only with a client up; the four dock items. The detail pane holds no control. The dock comes last in the order though it stands on the left edge. In the sidebar shell the sidebar comes first instead (2.5, O281).
- The sheet: its fields, Cancel, the primary; the screen behind is `inert`.

## 7. Accessibility names and announcements

| Element          | Name or role                                                                     |
| ---------------- | -------------------------------------------------------------------------------- |
| Week group       | `role="img"`, "{done} of {total} check-ins done this week"                       |
| Filter tabs      | group "Narrow the queue", buttons with `aria-pressed`                            |
| Token row / rail | navigation "Today's clients, in order"                                           |
| Token            | "{name}. {status}, waiting {days} days", or "{name}. Done" (disabled)            |
| "+N" token       | "{N} more clients. Open Clients"                                                 |
| Turn buttons     | 3.8                                                                              |
| Trend            | `role="img"`, 3.6                                                                |
| Weigh-in mark    | words for the direction, 3.7                                                     |
| Detail pane      | complementary "Client detail"                                                    |
| Skip             | "Skip: send this client to the back of the queue", `aria-keyshortcuts="ArrowUp"` |
| Primary          | its words, `aria-keyshortcuts="ArrowRight Enter"`                                |
| Dock             | navigation "Main"                                                                |

Announcements (polite): "{name} done. Next: {next}." (or "Today is clear."), "Skipped. Next: {name}.", "Back to {name}.", "{name} is up.", and the turn's two phrases (5.6).

## 8. Data mapping

Rule (ruling O178): only what the database already holds. An API may change or be added; no new table, column or feature. Line references are to `main` at the time of writing.

### 8.1 What `GET /v1/today` already gives

The contract is `packages/contracts/src/types.ts:512-587`.

| Element                                               | Field                                                                                                                                                                                       |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Card kind, strip words, icon, colour, action words    | `reason.kind` (`types.ts:512-517`): `RED_FLAG` → red flag; `CHECKIN_OVERDUE` → overdue; `DRAFT_AWAITING_PUBLISH` → draft                                                                    |
| Client name, token initials                           | `clientName` (`types.ts:533`)                                                                                                                                                               |
| Overdue figure and caption                            | `reason.daysOverdue`, `reason.scheduledFor`                                                                                                                                                 |
| Draft version ("Plan v{n}", "Draft v{n}")             | `reason.planVersion`                                                                                                                                                                        |
| Red flag date in the reason, "Review check-in" target | `detail.scheduledFor`, `detail.checkInId` (`types.ts:527-529`, `RED_FLAG`)                                                                                                                  |
| Red flag since (rail days)                            | `reason.since`                                                                                                                                                                              |
| "latest X kg"                                         | `lastWeight.kg` (`types.ts:535`)                                                                                                                                                            |
| Week ring figure and total                            | `week.done`, `week.total` (`types.ts:544`)                                                                                                                                                  |
| Filter counts                                         | `counts.overdue`, `counts.drafts`, `counts.redFlags` (`types.ts:587`); All is the number of to-do cards in the deck                                                                         |
| Deck order                                            | `groups` come in urgency order, overdue by days, most first (`types.ts:562`). Ruled (O200): the deck takes this order: red flags, blocked plans, overdue (longest first), due today, drafts |

`coach` (`types.ts:538`) is not shown: one coach for now (ruling O179).

### 8.2 In the database, needing an API change

| Element                                                                                 | Table and columns                                                    | Change needed                                                                                                                                                                          |
| --------------------------------------------------------------------------------------- | -------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The chart (last 8 weigh-ins) and the earlier weigh-ins (4, each against the one before) | `vitals.weight_kg`, `vitals.recorded_at`                             | `lastWeight` holds only the latest. Either add the last eight weights to each Today item, or read `GET /v1/clients/{id}/progress` per card (below). Ruled (O200): the first, see below |
| Red flag figure and caption ("−3.1 kg", "in 7 days")                                    | `vitals` through the flagged check-in (`check_ins.vitals_id`)        | Add the flagged check-in's change in weight and the days it covers to the `RED_FLAG` detail. `ProgressCheckIn.changeKg` already computes the change (`types.ts:454-471`)               |
| Last note on the front; two earlier notes on the back and pane                          | `coach_notes.body`, `coalesce(written_at, created_at)`               | Add the latest notes to each Today item, or read `GET /v1/clients/{id}/notes` per card (below). Ruled (O200): the first, see below                                                     |
| Plan line and chip ("Plan v3, published 8 Oct", Live)                                   | `meal_plans.version`, `meal_plans.status`, `meal_plans.published_at` | Add the live plan's version and published date to each Today item                                                                                                                      |
| Draft figure ("3 days waiting to publish") and the draft's rail days                    | `meal_plans.created_at`                                              | Add when the draft version was made to the `DRAFT_AWAITING_PUBLISH` reason                                                                                                             |

**Owed API work (ruled, O200). None of it needs a database change.**

- Item 23: `GET /v1/today` carries, for every card, the last 8 weights, the latest 3 notes, the live plan's version and publish date, when a draft was made, and the flagged reading. Nothing loads per card, so cards arrive whole.
- Item 21: the `RED_FLAG` detail carries the flagged reading (blood pressure, resting heart rate or the weight change) that the card's figure shows (12.2).

### 8.3 The two points that were not verified, and what the code says

**The progress and notes endpoints' fields.**

- `GET /v1/clients/{clientId}/progress` returns `ProgressSeries` (`packages/contracts/src/types.ts:493-499`): `today`, `goal`, and `events` oldest first. Events are `CHECK_IN` (`types.ts:454-471`: `date`, `status`, `completedAt`, `weightKg`, `changeKg`, `adherenceRating`, `verdict`, `verdictReasons`, `coachNotes`), `VITALS` (`types.ts:474`: every `Vitals` field but `recordedOn` (`Omit<Vitals, 'recordedOn'>`), including `weightKg` and `recordedAt`, plus `date`) and `PLAN_PUBLISHED` (`types.ts:477-485`: `version`, `status`, `publishedAt`, `date`). So it holds the weigh-in series and the plan's publish history. It is per client.
- `GET /v1/clients/{clientId}/notes` (`apps/api/src/routes/clients.ts:305-318`) returns `{ items }`, the rows of `coach_notes` newest first, at most 100 (`packages/modules/src/coaching/notes.ts:4-10`). A row is `id`, `clientId`, `outletId`, `coachId`, `body`, `createdAt`, `updatedAt`, `deletedAt` (`packages/db/src/schema/tenancy.ts:179-200`). The contract types each item only as an open object (`packages/contracts/openapi/openapi.v1.json`, path `/v1/clients/{clientId}/notes`, `additionalProperties: {}`), so a typed field list would be part of the API change. It is per client.

**Whether a red flag leaves Today once reviewed.** There is no "reviewed" state for a red flag. Today lists a client as a red flag while the client's attention row has a `RED_FLAG` reason (`packages/modules/src/coaching/today.ts:309-312`, through `attentionStatus` in `packages/modules/src/coaching/attention.ts:18-24`). That row is replaced, never marked reviewed, in three places:

- when the client's next check-in is completed (`packages/modules/src/coaching/checkins.ts:271`, writing through `upsertAttention` at `checkins.ts:133-147`, whose reasons come from the new verdict at `checkins.ts:126-131`);
- when the check-in completed last is edited and re-run (an edit of an older one leaves the row as it is);
- by the nightly job, which overwrites the reasons of any client with a due or overdue check-in (`packages/modules/src/maintenance/checkins-roll.ts:174-201`).

So the card's sentence "Nobody has reviewed it yet." has no data behind it today. The owner keeps it and has asked for a reviewed state for red flags, to be scheduled by him (O187). Until that lands the line is not backed by data; ruled again in the 44 decisions (O200): it stays on every red flag card exactly as drawn, and nothing more is built for it now.

### 8.4 In the API but not yet placed

- **Due today** (`groups.dueToday`, reason `CHECKIN_DUE`) and **plans blocked** (`groups.plansBlocked`, reason `PLAN_NEEDS_REVIEW` with `detail.conflicts`). Ruled (O188): they are two more kinds of card in the one deck, ordered by urgency, each with its own tint and action; no new filter tabs unless the owner asks. Their strip words, icon, colour, light colour, figure and action are ruled (O200) in 3.6 as proposed defaults; both groups and their details are already in the API.
- **The coach's intake drafts** (`groups.intakeDrafts`), **the next due date** (`nextDueOn`), **recent activity** (`activity`) and the **unread count** (`GET /v1/pulse`). Ruled (O200): the next due date shows as one quiet line on a cleared day under "Today is clear.": "Next check-in {date}." (proposed default, O200; no approved file draws it). Intake drafts are not on Today; they belong in the New client sheet on Clients as a "Continue" row, drawn when that flow is designed. Recent activity is not shown (O177). The unread count is not shown and the dock has no badge until a screen exists that it would open.

### 8.5 Where the actions go

The prototype's primary action opens a stand-in form ("Stand-in form, nothing is saved."). The real destinations are the existing hand-offs (`docs/revamp/screens/README.md`, "Hand-offs between screens"): "Start check-in" opens the client's check-in with `from=today` and `next`; "Review check-in" opens the flagged check-in (`detail.checkInId`); "Review draft" opens the plan editor on `reason.planId`. Those screens are not designed yet. The done moment plays when the coach comes back to Today with the item finished. In the file the stand-in sheet closes (180 ms) and the moment starts 200 ms after the Done press. The route transition out of Today and back, and when the moment starts on return (on focus, or after a wait), are not specified in the prototype (open point 14).

## 9. What was removed, and why

| Removed                                                                                                                          | Why                                                         |
| -------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| Snooze ("Later"): the button, the left throw, the Left arrow key, the outlined clock token, "N wait for tomorrow" under the hero | Not in the database (ruling O178). Left now rubber-bands    |
| Client photo avatars                                                                                                             | Not in the database (ruling O178). Initials only            |
| The Mine / All coaches switch, and the coach tag on the card                                                                     | One coach for now (ruling O179)                             |
| The card turn on desktop                                                                                                         | The right pane already holds the detail (ruling O181)       |
| The "Details" text button                                                                                                        | The whole card turns on a tap (round 5)                     |
| A slab for an empty filter                                                                                                       | A quiet centred note instead (round 6)                      |
| The change column in the detail                                                                                                  | It repeated the card's figure (round 4)                     |
| Key-hint chips in the buttons                                                                                                    | Shortcuts are named, not drawn (round 4)                    |
| The sky's arc line, hour dots and "now" marker                                                                                   | They showed through the back cards as stray lines (round 4) |
| Tabular figures                                                                                                                  | They opened gaps in "12" and "19 Nov" (round 4)             |
| Recent activity and the progress bar from the shipped Today                                                                      | Not in this design (ruling O177)                            |

The prototype's script still carries leftovers of removed parts that nothing reaches: a `later()` function and its stamp, `.a-later` and `.tok.later` styles, a picture-avatar hook (`PIC`, empty), a coach tag and scope-button code. Build none of them.

## 10. Rulings this design records

- O177: the shipped Today is rejected.
- O178: only what the database can back.
- O179: one coach for now.
- O180: mock first, spike after.
- O181: the six picks: "Shrink the digits"; "Show the next few, then a count (Recommended)"; "Hide the ring on an empty filter"; "Ring becomes the hero (Recommended)"; "No flip on desktop (Recommended)"; "Recessed glass sections (Recommended)".
- O182: the lock.
- O185: the device spike after all screens are designed.
- O281: Today drawn in the sidebar shell is approved and the shell applies app-wide: "Approve, apply app-wide" (2.5, shared 9.33).
- O282: the desktop header: "48 px title, 16 px date (Recommended)".
- O283: a very wide window: "Leave open sky"; the detail pane stops at 400 px.
- O302: the cleared day's "Open Clients" is 56 tall: "56, fix the doc (Recommended)" (4.3).
- O303: the error note's missing veil is tracked as issue 395: "File an issue (Recommended)" (2.5).

## 11. Acceptance

Layout and type match the prototype to the pixel on each platform at 390x844 and 1440x1000. In the sidebar shell (2.5) the desktop is compared with `desktop-shell/prototype.html` at 1024x768, 1280x800, 1440x1000, 1920x1080 ("leave sky") and 1440x760. Motion matches the values here and recorded clips of the prototype. Glass is judged by eye against the prototype, per platform; it is never pixel-identical across platforms (ADR-0022). Android below 12 gets solid surfaces.

## 12. Notes on the file

### 12.1 Where the notes and the file disagree

The file wins in each case:

- Empty note title: the v5 notes say 24/28; the file has 22/28.
- Layout spring: the v5 notes say about 440 ms; the file's function computes 492 ms.
- Control spring: the v4 notes say about 390 ms; the file's function computes 416 ms, and CSS applies the curve over 390 ms (thumbs) and 420 ms (press release).
- Name on the card back: the v4 notes list 20 px; the file has 16/20.
- Phone action buttons: the v4 notes say 56 tall and three buttons; the file has two, 46 tall on the phone.
- Phone actions row padding: the file's media rule says 6, a later rule renders 8 (2.1).
- Turn: the v4 notes' 150 ms turn was replaced in v5 by the spring turn the file has.

### 12.2 The red flag's figure

The prototype's red flag card always shows a weight loss ("−3.1 kg in 7 days", "Rapid weight loss at the {date} check-in."). A real red flag carries `detail.flags` (strings from the check-in engine) that may not be about weight. **Ruled (O200)** (proposed default, O200; no approved file draws it): rapid weight loss as drawn. Very high blood pressure: figure "182/121" style, unit "mmHg", sentence "Very high blood pressure at the {date} check-in." Raised blood pressure with a medical condition: the same figure, "Raised blood pressure with a medical condition on file, at the {date} check-in." A resting heart rate jump: figure in bpm, unit "bpm", caption "resting", "Resting heart rate jumped at the {date} check-in." Several flags at once: the most serious leads (blood pressure first) and the sentence ends "and {N} more flag(s)". A value not available: no figure row, the sentence only. The chart stays the weight chart. Needs the API work in 8.2.

### 12.3 The one change after the lock

When he approved Clients, the owner asked that its roomier spacing reach other screens, in his words: "make sure the updated padding since its app wide should apply to other pages too where needed". On Today that is one value: the desktop rail row (`.tok` at 1024 px and up) is padded `8px 16px 8px 12px`, was `8px 16px 8px 8px`, so its disc sits 12 px in from the row's edge as a Clients roster row's does (shared 9.16). The prototype in this folder is that changed file (sha256 `3ad50d5395f067c9154375f40621ae3f0a305df8fbf3124ecaf89e63b34fb919`); the only other difference from the locked file is a CSS comment on that line. The phone layout is unchanged: its 16 px gutter and its title on the gutter already match the app-wide rule (shared 6).

## 13. React Native equivalents, in one place

From the designers' notes, kept where the file agrees: controls `withSpring({stiffness: 380, damping: 32})`; layout `withSpring({stiffness: 260, damping: 28})`; card: the designers' `withSpring({stiffness: 220, damping: 18})` is not the file's motion (shared 10.1); the file's curve is `withTiming` over 440 ms with `Easing.bezier(.3, 1.4, .5, 1)`; turn `withSpring(1, {stiffness: 240, damping: 24})`; fades `withTiming`; press `Pressable` plus `withSpring`; filter re-flow `LinearTransition.springify()`; counts two stacked `Animated.Text`; entrance Reanimated `entering` with delays and `strokeDashoffset` through `useAnimatedProps`; reduced motion `useReducedMotion()`. Web-only techniques and their stand-ins: `backdrop-filter` → expo-blur `BlurView`; the CSS mask light edge → a 1 px `LinearGradient` ring; `color-mix` → pre-mixed constants; the chart's `clip-path` wipe → `strokeDashoffset`; container queries → `onLayout`; `linear()` → a real spring; `inert` for the sheet → a Modal; Web Animations → layout transitions; SVG grain → a tiled PNG.

## 14. Open points

For the owner. Each says what is missing and, where there is one, the proposal.

1. **Due today and plans blocked.** Ruled (O188, O200): words, icon, colour and action in 3.6.
2. **"Nobody has reviewed it yet."** Ruled (O187, O200): the line stays (8.3).
3. **The red flag's figure for flags that are not weight.** Ruled (O200), 12.2; API work in 8.2.
4. **The API for the chart and the notes.** Ruled (O200): `GET /v1/today` carries them (8.2).
5. **Deck order.** Ruled (O200): the API's urgency order (8.1).
6. **Intake drafts, the next due date, recent activity, the unread count.** Ruled (O200), 8.4.
7. **Error and offline states.** Ruled (O200), 4.7.
8. **Long names.** Ruled (O200), 4.5.
9. **Large numbers.** Ruled (O200), 4.6.
10. **No week to show.** Ruled (O200), 3.2.
11. **Loading hand-over and refresh.** Ruled (O200), 4.1.
12. **The shared open points that touch Today** (haptics, ring digits, solid fallback, the rail against the Clients list, the chart): all ruled (O200), see the shared doc. Today's rail takes the Clients list (3.4).
13. **The chart's no-data state on the card.** Ruled (O200), shared 9.18.
14. **Leaving to an action and coming back:** the route transition out of Today to the check-in or plan editor and back, and when the done moment starts on return (8.5). **Settled for moves into panel routes (O400, 2026-12-18):** Today to the plan editor and back takes motion.md §4.2's route transition, each frame entering and leaving by the navigation's type. **Plan moved into the viewport frame (PR 440):** Today → plan and check-in → plan are now moves inside that frame and run no route transition; only the classic editor route is a panel route. Still open: the move to the check-in (a Glass Deck route, which runs no route transition) and back, and when the done moment starts on return.
15. **The turn's shadows on Android:** an image or a Skia shadow, with values, for the narrowing shadow and the lift shadow (5.6; shared open point 23).
16. **Work returning after the day is cleared:** what triggers the ring's way back in the product (new work while the screen is open); the file's script holds the reverse flight (4.3).
17. **Skeleton counts:** how many waiting tokens (phone) and rail rows (desktop) show before the client count is known (4.1). The file also keeps the previous count when the entrance is replayed; keep or change is the owner's call.
18. **The token stagger counts hidden tokens:** the file staggers the tokens by their place in the markup, hidden ones included, so on the phone the "+N" token rises 336 ms in with twelve clients (5.1). The file does this; keep or change is the owner's call.
19. **The empty-filter heading in dark on open sky** (2.5): 4.26:1 at the noon light in the desktop-shell drawing, under 4.5:1 (it passes 3:1 as large text). The designer's proposed fix, the day-cleared hero's round veil behind the note (measured 9.74:1), is not applied; keep or apply is the owner's call.
