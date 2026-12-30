# Account (S11): Glass Deck design

**The prototype wins.** [`prototype.html`](prototype.html) in this folder is the approved design, a byte-for-byte copy of the v2 file (sha256 `5b51d3442af96192599bfabd6d7f2b39df01c7fb6d9b0940c7b43fdf325a0552`; the same file is [`../../screens/account.html`](../../screens/account.html)). Where this text and the file disagree, the file wins.
**The proto controls are not the design.** The dashed "proto" pill and its panel (theme, replay entrance, loading, error, offline, saving takes 3 s, the next save fails, long text, open the sign-out-all sheet, the three photo buttons, open the change-password form, the password answer, slow motion, reduced motion, reset, time of day) and the dashed "glass" pill (the glass tuner, which keeps its setting in the browser under `glass-tuning-account-v2`) only exist to judge the prototype. Build none of it. The stand-in screens (another dock item, "Meal naming instructions", the sign-in screen after signing out) with their "Back to Account" button, the made-up demo photo and the timed answers that stand in for the server (a save in 500 ms, a sign-out in 700 ms, an upload in 1300 ms, a password answer in 900 ms) are not the design either.

**"Connected accounts" has its own file.** [`connected-accounts/prototype.html`](connected-accounts/prototype.html) is the approved design for the "Connected accounts" well, its sheets, and the Security row of a coach who signs in with Google only (O585, O586, section 12), a byte-for-byte copy. It is this folder's prototype with those parts added, and for those parts it wins over this text. Its proto controls are not the design. Two things in it are out of date: see 14.3.

- **State:** approved 2026-12-09 by the owner: v1 "Looks good just need to add the ui ux for allowing users to upload their avatar photo" (O271), then v2 "Approve as drawn" (O278), with O273, O279 and O280.
- **Shared parts:** colour (with `veil`), sky, glass at the values that ship (4.2), type, spacing, radii, icons, the segmented control (9.1), buttons and press (9.2), the dock and its count (9.3), the avatar token's initials rule (9.4), the week ring's track and arc (9.5), the sheet (9.6), the empty note (9.7) in the flow (9.27), the field well (9.11), the password reveal (9.12), the primary that waits and succeeds (9.14), the shake (9.15), the menu (9.25), the well heading and the page quiet button (9.27), the status toast (9.62), and the parts Account adds: the photo button (9.30), the position step (9.31) and the link row in a well (9.32); motion (10, with 10.13 for the photo), breakpoints and accessibility are in [`../shared/design.md`](../shared/design.md) ("shared" below). This file names them and adds only what is Account's.
- **How values were found:** read from the file's CSS and JavaScript. "Measured" means read from the file's layout in headless Chromium (Playwright from `apps/web`) at the stated size, after the fonts had loaded (`document.fonts.check` true for Onest and Schibsted Grotesk), with no safe areas, on 2026-12-09 by the docs writer, with the file's demo account ("Demo Coach") unless a figure is credited to the designer's notes. "Computed" means worked out from the file's own CSS or script. Anything the file does not give says "not specified in the prototype" and is listed under [Open points](#16-open-points).
- **Superseded:** the S11 spec's look ([`../../screens/s11-account.md`](../../screens/s11-account.md): inset groups, a Material list, a "Solid bars" switch, a toast for saving, a confirm dialog), where it conflicts with this file and the rulings (O182, O184, O271, O278). The spec's routes, owned paths, tests and budget stay the record.
- **Glass.** The file opens with its tuner at the owner's values, opacity x0.50, blur x0.25, saturation x1.00 (O265), which are the app's own values (shared 4.2) except top glass, which the app draws at its full strength (O549). Its CSS holds the glass tokens before the multipliers; the tuner applies them on load, as the app does. Every contrast figure here is at those values.
- **Desktop shell.** O274 and O275: the desktop shell becomes a sidebar with words, app-wide, but no screen moves to it before the owner approves Today drawn in it. Until then Account keeps the left dock and the column of 3.2, and a later shell pull request moves it. **As built (pull request 411, merged as `1dfecede`, O324):** Account stands in the sidebar shell (shared 9.33), 3.2.
- **Built (pull request 411, O322, O324), web.** Left out on purpose and drawing nothing: the photo upload (5.5 to 5.9: the disc is the no-photo state, initials, no button, no camera badge, no ring), the change-password form (5.16 item 1, 5.17) and the Profile well's Phone row (`/v1/me` does not return the phone, 10.2), so Profile is two rows and the Security well starts with "Sign out" under its heading. The 3.1 table's rows for the photo button, badge and ring, "Row Change password", and the Profile, Security and About well heights are the file's; the build's About well is taller (5.19). Loading (state 1) and error (state 3) are built but show only on a cold client-side move: on a hard load the sign-in gate waits for `/v1/me` and answers its failure itself.
- **Owed, not built (read this before building).** Three parts of this design have no server behind them yet:
  - **The photo upload.** The `users.avatar_key` column exists; no API route reads or writes it, `/v1/me` does not return it, and no file storage is wired into the API. Owed: a route that stores the photo and sets `avatar_key`, a route that clears it, the storage itself, and a photo address in `/v1/me`. Which storage service is used is the owner's choice at build time (O271).
  - **The change-password form.** Owed: a new API route that checks the current password, limits attempts as the sign-in routes do, and on success ends the coach's other sessions while keeping this one (O279). It gets a security review before it is built (O273).
  - Also owed, API only: `/v1/me` does not return the phone (10.2). None of this needs a database change.
  - **Connected accounts** (5.18a to 5.19b; O585, O586). Owed as ADR-0031 describes it, with its database change.

## 1. Purpose

Account is where the coach sees who is signed in, sets the units and the look of the app, reaches the meal naming instructions, changes the password and signs out. It is calm and short: one pane, read top to bottom, with the safe actions easy and the one that ends every session set apart.

The idea, from the designers' notes and kept by the owner: one pane of mid glass holding recessed wells, the client page's shape, in the column that starts where Clients' starts. The coach's own photo sits at the top in a round button that says it can be changed; a password change is a row in a "Security" well that opens the sign-in screens' form parts in a sheet.

## 2. The real flow today (code on `main`)

Line references are to `main` at f4cced36.

### 2.1 The shipped screen

- **Route:** web `apps/web/app/(coach)/settings/page.tsx` renders the settings screen (`packages/app/src/features/settings/index.tsx`, 249 lines), titled "Settings" with the subtitle "Workspace, appearance, units" (`index.tsx:55`). Its groups: Appearance with a "Dark mode" switch, kept on the device (`:57-72`); Units; the meal planner link; Account with "Sign out" and a red "Sign out of all devices" button that asks "Tap again to confirm" on its first press (`:183-215`). `settings/meal-planner/page.tsx` is the meal naming editor (`packages/app/src/features/settings/meal-instructions/`).
- **Must keep working:** sign out (`POST /v1/auth/logout`, `apps/api/src/routes/auth.ts:112`), sign out of all devices (`POST /v1/auth/logout-all`, `apps/api/src/routes/me.ts:86`), the unit preferences (`PATCH /v1/me { unitPrefs }`, `me.ts:50-84`), the meal naming editor's route, and the theme preference kept on the device.

### 2.2 The API the design is built on

- `GET /v1/me` (`me.ts:36-48`) returns the signed-in principal: `name`, `email`, `orgName`, `roles`, `unitPrefs` and the tenant's preferences. It does not return `phone` or `avatar_key`.
- `PATCH /v1/me` (`me.ts:50-84`) changes `locale`, `currencyPref`, `unitPrefs` and `defaultCountry`, and nothing else; no route changes a name, an email, a phone, a photo or a password while signed in.
- The `users` table (`packages/db/src/schema/tenancy.ts:45-74`) has `phone`, `password_hash`, `unit_prefs` and `avatar_key`. It has no column for when a password was last changed.
- A password is 8 to 200 characters wherever the API accepts one today (`apps/api/src/schemas.ts:359`, `:369`, `:390`). The sign-in routes answer too many attempts with 429 (`auth.ts:40-54`).

## 3. Layout

### 3.1 Phone, designed at 390x844

One column that scrolls, inside the phone frame (max width 520, centred). The title scrolls away with the content; the dock floats over the bottom. **As built (pull request 411), measured at 390x844:** pane 16, 64, 358 wide; who block 28, 76, 334 × 76; disc 40, 84, 56; the Units well 230 tall; no photo button, badge or ring, no Phone row and no "Change password" row (the header's "Built" line).

```
.col     position:absolute; inset: (safe-t + 12px) 16px 0        (16 px gutter, 12 px under the safe area; on web the 12 is padding inside #scroll, section 4)
#scroll  position:absolute; inset:0; overflow: hidden auto; no scroll bar; overscroll-behavior: contain;
         padding-bottom: safe-b + 96px; border-radius: 28px 28px 0 0
  head (title, min-height 52, 12 below) → the pane
.pane    mid glass g2, radius 28, padding 12, display grid, gap 8
```

Measured at 390x844, the default state ("Demo Coach", no photo, phone not set):

| Part                      | x     | y    | Width   | Height | Notes                                                                     |
| ------------------------- | ----- | ---- | ------- | ------ | ------------------------------------------------------------------------- |
| Column                    | 16    | 12   | 358     | 832    | content 1403 tall; on web the scroller starts at 0, 0 (section 4)         |
| Head                      | 16    | 12   | 358     | 52     | `min-height: 52px`, `padding-bottom: 12px`                                |
| Title "Account"           | 16    | 18   | 94.1    | 28     | 24/28 display 650, `−.02em`, `ink-sky`                                    |
| Pane                      | 16    | 64   | 358     | 1255   | straight under the head                                                   |
| Who block                 | 28    | 76   | 334     | 76     | padding `8px 12px 12px`, flex, items centred, gap 12                      |
| Photo button              | 40    | 84   | 56      | 56     | 5.5                                                                       |
| Its camera badge          | 76    | 120  | 24      | 24     | `right: -4px; bottom: -4px`                                               |
| Its upload ring           | 35    | 79   | 66      | 66     | hidden at rest; 5px outside the disc                                      |
| Name                      | 108   | 88   | content | 28     | 147.3 wide for "Demo Coach"                                               |
| Email                     | 108   | 116  | content | 20     |                                                                           |
| Well "Profile"            | 28    | 160  | 334     | 158    | heading at 44, 172 (302 × 20); rows at y 196, 232, 269 (36, 37, 37 tall)  |
| Well "Units"              | 28    | 326  | 334     | 230    | rows at y 362, 418, 475 (56, 57, 69 tall)                                 |
| Weight choice             | 252   | 370  | 94      | 40     | buttons 44 × 34 at x 255 and 299; right edge 346                          |
| Height choice             | 237.7 | 427  | 108.3   | 40     | buttons 44 and 58.3 wide                                                  |
| Measurements choice       | 252   | 490  | 94      | 40     |                                                                           |
| Well "This device"        | 28    | 564  | 334     | 161    | rows at y 600, 656 (56, 57)                                               |
| Appearance choice         | 161.4 | 608  | 184.6   | 40     | buttons 70.5, 55.6, 52.5 wide                                             |
| Surfaces choice           | 228.5 | 665  | 117.5   | 40     | buttons 57.4, 54.2 wide                                                   |
| Well "Meal planner"       | 28    | 733  | 334     | 112    |                                                                           |
| Row "Meal naming …"       | 36    | 769  | 318     | 64     | 8 px past the well's text on each side; its small line wraps to two lines |
| Well "Security"           | 28    | 853  | 334     | 233    |                                                                           |
| Row "Change password"     | 36    | 889  | 318     | 52     |                                                                           |
| "Sign out"                | 44    | 949  | 302     | 46     | 8 below the row                                                           |
| The apart block           | 44    | 1007 | 302     | 67     | 12 below "Sign out", a `rule` line on top, 4 padding                      |
| "Sign out of all devices" | 44    | 1012 | 302     | 44     |                                                                           |
| Its small line            | 44    | 1056 | 302     | 18     | centred                                                                   |
| Well "About and privacy"  | 28    | 1094 | 334     | 213    | Version row y 1130 (36); paragraphs y 1166 (93, four lines) and 1259 (36) |
| Dock                      | 16    | 768  | 358     | 64     | shared 9.3; five items 70 × 56, Account current                           |
| Dock count                | 197   | 775  | 18      | 18     | "4" in the file                                                           |

Every well is 12 in from the pane on both sides (x 28 to 362) and its text 16 in from the well (x 44 to 346), so a well's text sits 28 px from the pane's edge (designer's notes, measured again here).

### 3.2 Desktop, designed at 1440x1000

**To be re-laid for the sidebar shell (O281).** Account's desktop layout (3.2 and 3.3) is to be re-laid for the desktop sidebar shell (shared 9.33) under ruling O281, in a later pass; until then the measurements below describe the icon-rail layout.

**As built in the sidebar shell (pull request 411, measured at 1440x1000):** the content column at 248, 24, 680 wide (the scroller starts at 0, 0, section 4) (the same at 1100x760); the shell's 76 px page header with the 48/52 title (−1.44 px); the pane at y 112, 12 under the header; the who block 260, 124, 656 × 84; wells with 16 padding; the desktop sign-out-all sheet's buttons at 1076, 824 and 1076, 888, 308 × 56. The left dock and the 144 / 128 column with a 32/36 title below are the icon-rail drawing, not built.

The dock at the left edge and one column that starts where Clients' and the Inbox's start (left 144, top 24), 680 wide.

```
.col    position:absolute; top 24; left 144; width min(680px, 100% - 176px); bottom 0   (#scroll padding-bottom 24; on web the 24 at the top is padding inside #scroll, section 4)
head    min-height 64, no bottom padding; title 32/36
.pane   margin-top 12; who padding 12px 20px 16px; wells padding 16; choice buttons 14 px, padding 0 16px
```

Measured at 1440x1000:

| Part                     | x                     | y               | Width                | Height  | Notes                                                                                                                          |
| ------------------------ | --------------------- | --------------- | -------------------- | ------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Column                   | 144                   | 24              | 680                  | 976     | content 1331 tall; on web the scroller starts at 0, 0 (section 4)                                                              |
| Head                     | 144                   | 24              | 680                  | 64      |                                                                                                                                |
| Title                    | 144                   | 38              | 125.5                | 36      | 32/36                                                                                                                          |
| Pane                     | 144                   | 100             | 680                  | 1231    | 12 below the head                                                                                                              |
| Who block                | 156                   | 112             | 656                  | 84      |                                                                                                                                |
| Photo button             | 176                   | 124             | 56                   | 56      | badge 212, 160; ring 171, 119                                                                                                  |
| Name / email             | 244                   | 128 / 156       | content              | 28 / 20 |                                                                                                                                |
| Well "Profile"           | 156                   | 204             | 656                  | 166     | heading 172, 220, 624 × 20; rows at y 244, 280, 317                                                                            |
| Well "Units"             | 156                   | 378             | 656                  | 226     | rows at y 418, 474, 531 (56, 57, 57: the small line fits)                                                                      |
| Weight / Height / Meas.  | 697.6 / 669.3 / 694.3 | 426 / 483 / 540 | 98.4 / 126.7 / 101.7 | 40      | buttons 48.4 and 44; 51.7 and 69; 51.7 and 44                                                                                  |
| Well "This device"       | 156                   | 612             | 656                  | 169     | rows at y 652, 708                                                                                                             |
| Appearance / Surfaces    | 579.2 / 657.6         | 660 / 717       | 216.8 / 138.4        | 40      | buttons 82.1, 66, 62.7; 67.9, 64.5                                                                                             |
| Well "Meal planner"      | 156                   | 789             | 656                  | 108     | row 164, 829, 640 × 52                                                                                                         |
| Well "Security"          | 156                   | 905             | 656                  | 241     | row 164, 945, 640 × 52; "Sign out" 172, 1005, 624 × 46; apart block y 1063 (67); "Sign out of all devices" 172, 1068, 624 × 44 |
| Well "About and privacy" | 156                   | 1154            | 656                  | 165     | Version y 1194; paragraphs y 1230 (53) and 1283 (20)                                                                           |
| Dock                     | 28                    | 316             | 84                   | 368     | shared 9.3, five items 76 × 72                                                                                                 |
| Dock count               | 72                    | 475             | 18                   | 18      |                                                                                                                                |

### 3.3 Compact desktop, 1024 to 1279 (measured at 1100x760)

`.col { left: 128px; width: min(680px, 100% - 152px) }`; dock 16 from the left; the sheet 300 wide. Everything else as 3.2, moved 16 left: column 128, 24, 680 × 736; title 128, 38; pane 128, 100; photo 160, 124; dock 16, 196 (count 60, 355). At 1280x800 the column is at 144 and the dock at 28, 216 (measured).

### 3.4 768 to 1023

The phone layout, centred at 520 wide (measured at 768x1024: column 140, 12, 488 wide; pane 140, 64, 488 × 1195; wells 152, 464 wide; the dock 204, 948, 360 × 64, items 70.4 wide).

### 3.5 Under 375 px and under 360 px

Under 375 (`max-width: 374px`) a setting row stacks: its name above, its choice under it at the row's full width, gap 8, padding `10px 0 12px`; the choice's buttons share the width (`flex: 1 1 0`, padding `0 6px`). Under 360 the choice's buttons are 12 px. Measured at 360x780: Units well 352 tall, rows 90, 91 and 123 tall, choices 44, y, 272 × 40 with buttons 133 wide (Appearance's 88.7); the meal and password rows 64 tall (their small lines wrap); pane 1493 tall. At 320x700: column 288 wide; choice buttons 113 wide (three: 75.3) at 12 px; dock items 56 × 56. At 390 none of this applies.

### 3.6 The sky and the veil

The shared sky (shared 3) with the `veil` layer as the Inbox has it (Inbox doc 3.6): on the phone the veil covers the whole screen; on desktop `linear-gradient(90deg, veil 0, veil 864px, transparent 1144px)`; from 1024 to 1279 `veil 848px`, `transparent 1028px`.

### 3.7 z-order

Back to front: sky (0, with the veil and grain inside it); the app (1): the column and its pane; the dock (20); the scrim (50); a sheet or the menu (51). Inside the photo button: the disc, then the ring, then the camera badge. The stand-in screen (5), the glass tuner (60) and the proto controls (80) are not the design.

## 4. Scrolling

- The whole column scrolls; the title scrolls away; nothing pins.
- **Web (owner, 2026-12-24):** the scroller reaches the top and both side edges of the screen and pads its content back by the same amounts (12 under the safe area, 24 on desktop, at the top), so the pane's shadow is not cut in a line beside the pane or across the top. At rest the content stays where it was; scrolled, it runs up to the top edge of the screen. The native screen is not changed.
- The bottom stays clear of the dock: the scroller's bottom padding is `safe-b + 96px` on the phone, 24 on desktop.
- The pane is never windowed: it holds at most six wells.

## 5. Parts

### 5.1 Title

"Account" (shared type: screen title, `ink-sky`), alone in the head. No button, no back button (a dock screen).

### 5.2 No connection

The offline pill that stood between the head and the pane is replaced by the status toast (shared 9.62; owner, 2026-12-25, O769), so the pane no longer moves down. What is switched off without a connection is in state 7 (6). Until the toast is built, the live pill still says "Offline. Showing the last update."

### 5.3 The pane

Mid glass `g2` (shared 4), radius 28, padding 12, a grid with an 8 px gap, each block one grid row (the client page's pane, shared 9.10's recipe without its resize rule). Desktop: 12 px below the head. The pane holds, in order: the in-flow note (state 3 only), the who block, the photo's error line, then the wells "Profile", "Units", "This device", "Meal planner", "Security", "About and privacy".

### 5.4 Who is signed in

A flex row, items centred, gap 12, padding `8px 12px 12px` (desktop `12px 20px 16px`): the photo button (5.5), then the name and the email.

- **Name:** 24/28 display 650, `−.02em`, `ink`, wraps anywhere (`overflow-wrap: anywhere`), never cut.
- **Email:** 14/20 `ink-2`, wraps anywhere.
- Long text (measured at 390): a long name wraps to five lines (140 tall) and the email to three (60); the block grows to 220. At 1440: two lines and two lines, block 124.

### 5.5 The photo button

The shared photo button (shared 9.30). Account's values:

- A 56 px round button (`aria-haspopup="menu"`, `aria-expanded`), holding the disc: `field` fill, `inset 0 0 0 1px edge`, the initials (shared 9.4's rule) 650 20/1 display, `.02em`, `ink`. With a photo, the photo covers the disc (`object-fit: cover`) and the initials are hidden.
- The camera badge: 24 round at `right: -4px; bottom: -4px`, `lens` fill, the 14 px `camera` icon (stroke 2.2) in `on-lens`, no edge, no shadow.
- Its name says what a press does: "Add a photo" (no photo), "Change your photo" (a photo), "Uploading your photo" (while one uploads, with `aria-busy="true"`). The photo itself has empty alt text: it sits beside the coach's name, so it is decoration.
- Focus ring offset +3 px, round. Press: shared 9.2 (scale .96). While loading it takes no input and the badge is hidden (opacity 0, scale .4); it does not open while a photo uploads or a sheet is open.

### 5.6 The photo menu

The shared menu (shared 9.25), named "Your photo", opened by the photo button: a sheet on the phone; on desktop a drop whose left edge is the photo button's left edge, 6 px below its bottom, growing from its top left corner (shared 9.25, "On Account"). Opening it clears the photo's error line.

| Row                                     | Icon (20 px) | When                     | Small line                                          |
| --------------------------------------- | ------------ | ------------------------ | --------------------------------------------------- |
| "Choose a photo" / "Choose a new photo" | `image`      | always (new: with photo) | offline: "You are offline." (cannot run)            |
| "Take a photo"                          | `camera`     | always                   | web: "In the iPhone and Android apps." (cannot run) |
| "Remove photo"                          | `trash`      | only with a photo        | offline: "You are offline." (cannot run)            |

A row that cannot run stays, in `ink-2`, with its reason, and is never pressed (shared 9.25). On iPhone and Android "Choose a photo" opens the photo library and "Take a photo" the camera; on the web "Choose a photo" opens the browser's file picker (a phone browser offers its camera there) with `accept="image/jpeg,image/png,image/webp"`.

Measured at 390x844: menu 8, 724, 374 × 112 with two rows (16, 732 and 16, 780, 358 × 48; icons at x 32); with a photo, three rows, the menu 8, 676, 374 × 160. At 1440x1000: menu 176, 186, 280 × 108; rows 184, 194, 264 × 44 and 184, 238, 264 × 48 (the row with a small line); with a photo 280 × 152 (the third row 44).

### 5.7 Checking a chosen file, and the photo's error line

A chosen file is checked before anything else happens: its kind, then its size, then whether it opens.

| Check                             | Sentence                                                                             |
| --------------------------------- | ------------------------------------------------------------------------------------ |
| Not JPEG, PNG or WebP             | "That file isn't a photo. Choose a JPEG, PNG or WebP image."                         |
| Over 10 MB (10 × 1,048,576 bytes) | "That photo is {N} MB. Choose one under 10 MB." ({N}: the size in MB, no decimals)   |
| Will not open                     | "That photo couldn't be opened. Choose another one."                                 |
| The upload failed                 | "Couldn't upload your photo. Check your connection." then a "Try again" button (5.9) |
| Removing failed                   | "Couldn't remove your photo. Check your connection, then try again."                 |

**The error line** sits in the pane under the who block (`role="alert"`): flex, gap 6, a 16 px `alert` icon (stroke 2.2, 2 px down) and the sentence, 14/20 weight 500 `flag`, padding-bottom 10. On the phone it starts at the pane's inner edge (x 28 at 390, 12 left of the photo); on desktop it has padding `0 20px 12px`, so it lines up with the photo (x 176 at 1440): see open point 2. It opens its own room on the layout spring (7.5), pushing the wells down. Measured at 390x844: 28, 160, 334 × 30 (one line), the wells moved down by 38; at 360 the size sentence wraps (50 tall); at 1440x1000: 156, 204, 656 × 32.

**"Try again"** inside it: an inline text button, weight 650 `ink`, underlined (1 px, offset 4), radius 6, with a transparent overhang (`inset: -12px -8px`) so it is 44 tall to touch. It sends the same positioned photo again and moves focus to the photo button.

### 5.8 Positioning the photo

The shared position step (shared 9.31), in the shared sheet (9.6), named by its title and described by its hint:

- Title "Position your photo"; hint "Drag the photo, or use the arrow keys, until your face sits in the circle."
- The round window, 200 × 200, 20 below the hint, centred; the photo covers it.
- Two buttons side by side: "Cancel" and "Use photo" (the primary, `a-go`), sharing the width, 8 apart, 24 below the window (desktop: pinned to the sheet's bottom).
- Focus goes to the window when the sheet opens. "Use photo" closes the sheet and starts the upload (5.9); "Cancel", Escape or the scrim close it and nothing changes.

Measured at 390x844: sheet 8, 416, 374 × 420; title 32, 440; hint 32, 472, 326 × 40; window 95, 532; buttons 32, 756 and 199, 756, 159 × 56. At 1440x1000: sheet 1044, 24, 372 × 952; window 1130, 148; buttons 1076, 888 and 1234, 888, 150 × 56. At 1100x760: sheet 776, 24, 300 × 712; the hint three lines; window 826, 168; buttons 114 wide.

### 5.9 Uploading and removing the photo

Shared 9.30's upload ring and states, with these words and rules:

1. **Uploading:** the new photo shows at once at opacity .5 inside the ring, which fills; the badge steps away (opacity 0, scale .4). The live region says "Uploading your photo." The file fills the ring in three steps (30%, 55%, 80%) on a timer; how the build fills it is open point 1.
2. **Success:** the ring closes, 420 ms later the photo comes to full strength, the ring fades, the badge returns and the disc pops once (7.6). Live region: "Photo updated." The button's name becomes "Change your photo".
3. **Failure** (no connection, or the server refuses), when the answer comes: the old photo, or the initials, comes back at once; the error line says "Couldn't upload your photo. Check your connection." with "Try again" (5.7).
4. **Remove:** no confirmation (adding a photo again undoes it). The photo fades over 240 ms to the initials. Live region: "Photo removed." If it fails, the photo comes back and the error line says so (5.7).

What is sent: a 256 px square JPEG (quality .86 in the file) drawn on the device from the positioned photo, so the upload is small whatever was chosen.

### 5.10 Wells and their headings

The shared recipe (shared 4, 9.27): radius 16, `well` fill, the well shadow, padding `12px 16px` (desktop 16). The heading: a 14 px icon (stroke 2.2), 12/16 weight 500 `ink-2`, gap 6, min-height 20, 4 below. Each well is a `section` labelled by its heading.

| Well              | Icon    | Holds                                                           |
| ----------------- | ------- | --------------------------------------------------------------- |
| Profile           | `user`  | Workspace, Role, Phone (5.11)                                   |
| Units             | `tools` | Weight, Height, Measurements (5.12, 5.13), and the status word  |
| This device       | `today` | Appearance, Surfaces (5.14)                                     |
| Meal planner      | `food`  | one link row (5.15)                                             |
| Security          | `lock`  | "Change password", "Sign out", "Sign out of all devices" (5.16) |
| About and privacy | `doc`   | Version and two paragraphs (5.19)                               |

**The status word** (Units only): at the heading's right (`margin-left: auto`), weight 500 `ink-2`, hidden from assistive technology; it rolls (shared 10.4) through "Saving…", "Saved" and back to nothing (5.13).

### 5.11 Profile (read only)

A list of rows: flex, space between, gap 16, min-height 36, padding `8px 0`, 14/20, a 1 px `rule` line above every row but the first. The name in `ink-2` (never shrinks); the value weight 500 `ink`, right-aligned, wraps anywhere.

| Row       | Value                                                         |
| --------- | ------------------------------------------------------------- |
| Workspace | the workspace's name                                          |
| Role      | the roles in words, joined by ", ": "Coach", "Admin", "Owner" |
| Phone     | the number, or "Not set"                                      |

As built (pull request 411): the Phone row is not drawn, since `/v1/me` does not return the phone (10.2); Profile is Workspace and Role.

No chevrons and no editing: no route changes them (v1 choice 2). Long text: a long workspace name wraps (measured 76 tall at 390, three lines).

### 5.12 A setting row and its choice

A row: flex, space between, items centred, gap 12, min-height 56, padding `8px 0`, a 1 px `rule` line above (none for the first under a heading). Its name 16/20 weight 500; a small line under it, 12/16 `ink-2`, where it has one. Under 375 it stacks (3.5).

**The choice** is the segmented control (shared 9.1) on a quiet track, Account's own sizes (not shared 9.23's): the track `field` with `inset 0 0 0 1px rule`, padding 3, radius 17, as wide as its labels; thumb and buttons radius 14; buttons `min-height: 34px`, `min-width: 44px`, padding `0 12px`, 13 px (desktop 14 px, padding `0 16px`; under 360, 12 px), line height 1.2 of the size, rounded up; a transparent overhang 5 px above and below (44 to touch). The pressed option: `ink`, 650; the others `ink-2`, 500; hover (pointer devices) `ink`. A choice that cannot run sits at opacity .4 and takes no input. Each choice is a `group` labelled by its row's name, its buttons `aria-pressed`.

### 5.13 Units

| Row          | Choices     | Small line                                          |
| ------------ | ----------- | --------------------------------------------------- |
| Weight       | kg, lb      | none                                                |
| Height       | cm, ft / in | none                                                |
| Measurements | cm, in      | "Saved to your coach profile. Records stay metric." |

A choice saves at once (`PATCH /v1/me { unitPrefs }`): the thumb moves, the status word rolls to "Saving…", then to "Saved" with the live region "Saved.", and rolls away 1600 ms later. If more saves overlap, "Saved" waits for the last. A failed save puts the thumb back, clears the status word and opens an error line under its row (the line of 5.7 at the well's text inset): "Couldn't save the weight unit. Check your connection, then choose it again." ("height", "measurement" for the others). Measured at 390: 44, 418, 302 × 50 (two lines). Choosing again clears it. While loading, on error and offline the three choices sit at .4.

### 5.14 This device

| Row        | Choices             | Small line                                    | Kept                                                                                                 |
| ---------- | ------------------- | --------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Appearance | System, Light, Dark | none                                          | the app's theme preference, on the device; the product's default is System                           |
| Surfaces   | Glass, Solid        | "Solid turns the glass off."                  | the existing "Solid bars" preference, on the device                                                  |
| Vibration  | On, Off             | "A short buzz when something fails."          | on the device; starts On; web only, and only where the browser can vibrate and the pointer is coarse |
| Sounds     | On, Off             | "A soft tone with every notification." (O619) | on the device; starts Off; web only, and only where the browser has Web Audio                        |

All work while loading, on error and offline (no server). Appearance is the same setting the sign-in screens' round theme button flips (O252), so a choice there shows pressed here. "System" follows the device's own theme as it changes. A change is a cut (7.4); live region "Appearance: Dark.", "Surfaces: Solid.", "Vibration on." or "Sounds off.". Turning Vibration on buzzes once and turning Sounds on plays the saved tone once (shared 9.59). The file starts on Light for steady screenshots.

### 5.15 Meal planner

One link row (shared 9.32): "Meal naming instructions", small line "How meals are named and described in your plans.", the `right` icon. It opens the meal naming editor, its own screen (`/settings/meal-planner`); the editor is not designed here (11).

### 5.16 Security

In this order:

1. **"Change password"**, a link row (shared 9.32) with `aria-haspopup="dialog"`, small line "Other devices are signed out when it changes."; it opens the form (5.17). After a change its small line reads "Changed just now. Other devices were signed out." (faded in over 240 ms) until the screen is left (open point 6). **For a coach who signs in with Google only (O585):** this row reads "Set a password" with the small line "You sign in with Google only." A press goes to Google first (ADR-0031, 4), then opens the set-password sheet (5.19b). After it succeeds the row reads "Change password" again.
2. **"Sign out"**: the page quiet button (shared 9.27) at full width, 46 tall, radius 14, 15 px weight 500, 8 below the row. A press signs out at once (no question): its words roll to "Signing out…" and it sits at opacity .8 with `aria-busy="true"`; then the sign-in screen. If it fails its words roll back and an error line under it says "Couldn't sign out. Check your connection, then try again." **As built (pull request 411; pull request 412, O325):** item 1 was not built (O322); pull request 653 builds it on web. "Sign out" always ends the session on this device and goes to sign in, even when the server does not answer; then the sign-in screen says once "You're signed out on this device. We couldn't confirm it with the server, so the session may stay active until it expires.", so this button has no error line. On web a failed call marks the browser signed out (`gymos_hint=signed-out`, so sign in is served and nothing refreshes), and the next load with a network sends the sign-out again (ADR-0029 Z5).
3. **Apart:** 12 below, a 1 px `rule` line, 4 padding, then **"Sign out of all devices"**: plain words, 15/20 weight 500 `flag`, centred, full width, min-height 44, radius 12, focus ring offset −2 px, `aria-haspopup="dialog"`; under it "Ends every session, on this device too." 12/16 `ink-2`, centred, 2 below. A press opens the confirming sheet (5.18). **As built (pull request 412, O325):** when the server cannot confirm "Sign out of all devices", the coach stays signed in, the tokens are kept, and the sheet shows "Couldn't sign out. Check your connection, then try again." with the control enabled for a retry; a 401 (the session already gone) signs out as a success.

### 5.17 The change-password sheet

The shared sheet (9.6) holding the sign-in screens' form parts, its two buttons stacked (`stack`): Cancel above, the primary below, each full width. Desktop: the shared full-height sheet (v2 choice 11).

- Title "Change password"; hint "Other devices will be signed out. This one stays signed in."
- A slot 16 below the hint, empty unless a failure belongs to no field: then the failure line of shared 9.61 (in a sheet), with its mark, amber when nobody knows whether the password changed. A request reference, when there is one, ends the line.
- **"Current password"**, required: the field well (shared 9.11) with its asterisk, `type="password"`, `autocomplete="current-password"`, the reveal (shared 9.12) at `right: 4px; top: 6px`, the input's right padding 52.
- **"New password"**, required: the same, `autocomplete="new-password"`, with the helper line "At least 8 characters".
- Fields 16 apart. Buttons 24 below the last field: "Cancel" and "Change password" (`a-go` with the `right` arrow, the waiting and success look of shared 9.14). The primary is never disabled (shared 9.11).
- No "confirm new password" field: the reveal lets the coach check what was typed (v2 choice 8). No strength meter: the server's only rule is the length.

| Outcome                          | What shows                                                                                                                                                                                                                 |
| -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Current password empty           | "Enter your current password." under its well                                                                                                                                                                              |
| New password under 8 characters  | "Use at least 8 characters." (in place of the helper)                                                                                                                                                                      |
| New password over 200 characters | "Use 200 characters or fewer."                                                                                                                                                                                             |
| New the same as current          | "The new password is the same as the current one. Choose a different one."                                                                                                                                                 |
| More than one                    | each under its own well; focus on the first field with a problem; live region "2 problems." then the sentences                                                                                                             |
| Wrong current password           | "That isn't your current password." under its well; the well shakes once (shared 9.15); focus back there with the text selected                                                                                            |
| Too many attempts                | the failure line: "Too many attempts. Try again in a few minutes."; the button reads "Try again" until a field is edited                                                                                                   |
| No connection                    | the failure line: "Can't reach GymOS. Check your connection."; the button reads "Try again" until a field is edited. Every failed request does the same, except an account with no password, which keeps "Change password" |
| Waiting                          | the button reads "Changing…" with the band of light; live region "Changing your password."; "Cancel" is off and faded until the answer (O532)                                                                              |
| Success                          | the check draws in the button; live region "Password changed. Other devices were signed out."; the sheet closes 900 ms later and the row's small line changes (5.16)                                                       |

Editing a field clears its error. The field errors use the 16 px `alert` icon (shared 9.11 names `warn`; the two differ only in the dot, shared 8). The red error sentence reads 4.34:1 in light at the app's glass values; the owner left it (O280).

Measured at 390x844: sheet 8, 408, 374 × 428; title 32, 432; hint 32, 464, 326 × 40; wells 32, 520 and 32, 592, 326 × 56; labels at x 48; reveals 310, 526 and 310, 598, 44 × 44; helper 32, 648, 326 × 20; buttons 32, 692 and 32, 756, 326 × 56. Both fields empty: the wells at y 492 and 588, each error 24 tall (the phone sheet grows upward). At 1440x1000: sheet 1044, 24, 372 × 952; wells 1076, 144 and 1076, 216, 308 × 56; buttons 1076, 824 and 1076, 888, 308 × 56. At 1100x760 (300 wide): "Enter your current password." wraps to two lines (44).

### 5.18 The sign-out-all sheet

The shared sheet (9.6), buttons stacked:

- Title "Sign out of all devices?"; hint "Every session ends at once, on this device too. You will sign in again here."
- "Stay signed in" (Cancel, first) and "Sign out everywhere" (`a-go`), each full width.
- A press on "Sign out everywhere": its words roll to "Signing out…", then the sign-in screen. If it fails, the failure line of shared 9.61 shows under the hint and the button reads "Try again": "Couldn't sign out. Check your connection, then try again.", or, when nobody knows whether it happened, "The other devices may still be signed in." with the amber mark. On the web the line on the page (5.16) then says the same, and after an unsure answer it is the amber line with its mark.
- Focus goes to "Stay signed in" when it opens.

Measured at 390x844: sheet 8, 572, 374 × 264; title 32, 596; hint 32, 628 (two lines); buttons 32, 692 and 32, 756, 326 × 56. At 1100x760 the title wraps to two lines.

### 5.18a Connected accounts

**Approved 2026-12-24, not built yet (O585, O586).**

A new well between Security and "About and privacy", built from Account's own parts: the well and its heading with the saved word (5.10, as Units), the two-column line (5.11), the red text button with its small line (as "Sign out of all devices", 5.16), the confirm sheet and the one-field password sheet. Heading "Connected accounts"; its icon is not specified (open point 11).

Three cases:

1. **Not connected.** The line "Google" and "Not connected". 8 below it, the Google button (auth 5.9: 56 tall, radius 16, Google's colours, "Continue with Google"). While the browser goes to Google it is at opacity .6. On return the heading says "Connected" for 2.2 s.
2. **Connected, the account has a password.** The line "Google" and the Google address as it was when linked. Then the red text button "Disconnect Google" with the small line "You will sign in with your email and password." It opens the confirm sheet (5.19a). On success the heading says "Disconnected".
3. **Connected, Google only.** The line "Google" and the address, then "To disconnect Google, set a password first, under Security." (400 12/16 `ink-2`, 8 above it). No disconnect button. Security's row changes (5.16 item 1). After a password is set the heading says "Password set".

Errors use Account's error line (7.5) under the Google line: "Google sign-in didn't finish. Try again." and, when the Google account belongs to someone else, "This Google account is connected to another GymOS account."

Offline: Account's rule applies (controls that need the server at opacity .4). It was not drawn for this well.

### 5.19a The disconnect sheet

**Approved 2026-12-24, not built yet (O585).**

The shared sheet (9.6), buttons stacked, as the sign-out-all sheet (5.18):

- Title "Disconnect Google?"; hint "You will sign in with your email and password. You can connect Google again at any time."
- "Keep connected" (Cancel, first) and "Disconnect" (`a-go`), each full width. While it works "Disconnect" reads "Disconnecting…".
- A failed disconnect: the sheet has the place for an error line under the hint. Its words are not written (open point 12).

### 5.19b The set-password sheet

**Approved 2026-12-24, not built yet (O585).**

The one-field form of the change-password sheet (5.17), for a coach with no password:

- Title "Set a password"; hint "Google confirmed it is you. With a password you can also sign in with your email."
- One field, "New password", helper "At least 8 characters"; too short: "Use at least 8 characters."
- "Cancel" and "Set password" ("Saving…" while it works).
- A failed save: the place for an error line is there. Its words are not written (open point 12).

### 5.19 About and privacy

A Version row (5.11's row): "Version", the build's own version string (the file shows "0.1.0-pilot"). Then "Client health data never leaves this platform. Meal naming runs on our own infrastructure; every number comes from verified formulas, and every AI generation is logged." (14/20, padding `8px 0 4px`, a `rule` line above, `text-wrap: pretty`), then "GymOS gives general fitness nutrition guidance, not medical advice." (12/16 `ink-2`, no line). **As built (pull request 411):** the shipped sentences, word for word, since the safety wording rule wins over this shorter draft: "Client health data never leaves this platform. Optional AI meal naming runs on our own infrastructure; every number is computed by verified formulas, and every AI generation is audit-logged." and "GymOS provides general fitness nutrition guidance, not medical advice." They are one constant shared with the native settings screen. Between the two, on web only, a paragraph in the small style of the last one (the mock's `p+p` rule) says that the browser may send an error report (O687). The well is taller than drawn (164 at 1440, 228 at 390).

### 5.20 The dock

The shared five-item dock (shared 9.3), Account current (`aria-current="page"`), with the Inbox count. Selecting Account on Account does nothing.

### 5.21 Where things lead

"Meal naming instructions" to the meal naming editor; "Sign out" and "Sign out everywhere" to the sign-in screen; the dock items to their screens. The file shows stand-ins for all of them (not the design).

## 6. States

| #   | State                                   | What shows                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| --- | --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Loading                                 | The pane with its own blocks breathing (shared 9.8): the initials hidden in the disc, no badge; bars for the name (168 × 20), the email (132 × 12) and each Profile value (96 × 14, right-aligned), radius 8, `field`, opacity 1 to .35 over 1.3 s, alternating. The unit choices at .4; This device works. `aria-busy` on the pane. The file's load lasts 700 ms                                                                                        |
| 2   | Default                                 | 3.1, 3.2                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| 3   | Error (the account did not load)        | The in-flow empty note (shared 9.27) at the top of the pane: the `alert` disc, "Can't load your account", "Check your connection, then try again.", "Try again" (`btn2`); its title and line in `ink`. The who block, Profile, Units and Meal planner are hidden; This device, Security and About stay, so the coach can still sign out (v1 choice 11). Measured at 390: note 28, 76, 334 × 250, button 135.4, 254, 119.3 × 48                           |
| 4   | Saving, saved, save failed              | 5.13                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| 5   | Long text                               | 5.4, 5.11                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| 6   | Solid surfaces                          | The same shapes with opaque fills and no blur (shared 4, the solid fallback)                                                                                                                                                                                                                                                                                                                                                                             |
| 7   | Offline, with the last data             | The status toast (shared 9.62); the unit choices at .4; the photo menu's choose and remove rows cannot run ("You are offline."); an upload already started fails when its answer is due, and "Try again" fails the same way (5.9); This device, "Sign out" and the password sheet stay on (the sheet answers "Can't reach GymOS"). Said politely: the status toast's words and, back, "Back online." (not after the coach closed the toast, shared 9.62) |
| 8   | No photo, a photo                       | Initials or the photo, and the button's name (5.5)                                                                                                                                                                                                                                                                                                                                                                                                       |
| 9   | Photo: the menu open                    | 5.6                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| 10  | Photo: a file refused                   | 5.7                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| 11  | Photo: positioning                      | 5.8                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| 12  | Photo: uploading, done, failed, removed | 5.9                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| 13  | Password sheet: each outcome            | 5.17                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| 14  | Signing out; sign-out failed            | 5.16                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| 15  | The sign-out-all sheet, waiting, failed | 5.18                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| 16  | Reduced motion; dark theme              | 7.9; the shared dark tokens                                                                                                                                                                                                                                                                                                                                                                                                                              |

**Not drawn:** offline with nothing loaded (open point 7); "Sign out"'s words while loading (open point 3); a camera or photo-library permission refused on iPhone or Android (open point 4).

## 7. Motion, moment by moment

Values at normal speed (`k = 1`). Shared springs and easings: shared 10; the photo's moments are listed in shared 10.13 and ordered here.

### 7.1 Entrance, and arriving from another dock item

1. Loading (state 1). Controls jump to place on first layout (no transition); transitions return on the next frame.
2. On data, the pane's visible blocks (the who block and each well) rise from `translateY(12px)` and opacity 0 on the layout spring (492 ms), 40 ms apart, one Web Animation each (so the opacity rides the spring) (shared 10.11 "rise").
3. On the first load only, the dock comes in 120 ms after (shared 9.3).

Arriving from another dock item: the dock's thumb slides to Account (390 ms, control spring curve) and the blocks rise as in step 2.

### 7.2 Press

Shared 9.2 on every control (scale .96 in 80 ms `ease-out`, back over 420 ms on the control spring curve).

### 7.3 A choice changes, a unit saves

The thumb slides (390 ms, control spring curve); label colours 140 ms `linear`. The status word rolls (shared 10.4: out 200 ms `IN`, in 260 ms `OUT`). A failed save: the thumb slides back and the error line opens its own room: height from 0 and padding-bottom from 0 to 10, with opacity, on the layout spring (492 ms), so the rows below move down instead of jumping.

### 7.4 Theme and surfaces

A cut, as in every approved prototype.

### 7.5 Error lines

The photo's error line, a unit's and "Sign out"'s open as 7.3. The password sheet's field errors and its notice open from height 0 with opacity on the layout spring (492 ms).

### 7.6 The photo

See shared 10.13 for the values. Order: the menu arrives (shared 9.25); after "Use photo" the sheet leaves (shared 9.6); the ring fades in (240 ms), the photo appears at .5, the badge steps away (opacity 240 ms, scale to .4 over 390 ms on the control spring curve); the arc moves 620 ms `cubic-bezier(.16,1,.3,1)` per step; on success the arc closes, and 420 ms later the photo goes to full strength (240 ms), the ring fades (240 ms), the badge returns and the disc pops: scale 1.16 at 35% over 420 ms on the control spring curve, per segment (147 ms up, 273 ms down). On failure the photo goes back at once. Remove: the photo's opacity to 0 over 240 ms, then the initials (a cut).

### 7.7 The password sheet

The sheet in and out (shared 9.6). A wrong current password: the shake (shared 9.15: 0, −6, 5, −3, 2, 0 px over 360 ms `cubic-bezier(.3,.7,.4,1)`). Waiting and success: shared 9.14 (the label rolls and slides 14 px over 390 ms, the band of light every 1100 ms; the check draws over 240 ms `out` after 140 ms). The sheet closes 900 ms after the check. The row's new small line fades in over 240 ms.

### 7.8 Sign out

The words roll to "Signing out…" (shared 10.4); the button's opacity to .8 over 240 ms.

### 7.9 Reduced motion

Shared 10.6: no rise, no slide, no pop, no ring sweep (the arc cuts), no shake, no band of light (the waiting primary sits at .8); fades last 120 ms; an opening error line appears at its full height and fades in over 120 ms; the thumbs cut; a press dims to .8; the sheet closes 400 ms after a password success. Nothing is left hidden (designers' notes, checked by script; v2's notes saw nine 120 ms fades still running on the closing form, nothing hidden).

### 7.10 Haptics

Shared 10.7: on iPhone and Android, the system "error" pattern with the wrong-password shake and "success" when the check draws on a password change. Nothing else on this screen; nothing on the web.

### 7.11 Slow motion

The file's 5x control multiplies every duration and delay. A judging tool only.

## 8. Interactions and keys

### 8.1 Pointer and touch

| Gesture     | Where                     | Result                                             |
| ----------- | ------------------------- | -------------------------------------------------- |
| Tap / click | The photo button          | Opens the photo menu (5.6)                         |
| Drag        | The position window       | Moves the photo; it always covers the window (5.8) |
| Tap / click | A choice                  | Changes the setting (5.12 to 5.14)                 |
| Tap / click | A link row                | Opens its screen or sheet                          |
| Hover       | A link row, a menu row    | `hover` fill (pointer devices)                     |
| Tap / click | "Sign out"                | Signs out at once                                  |
| Tap / click | "Sign out of all devices" | The confirming sheet                               |
| Tap / click | The scrim                 | Closes the menu or the sheet                       |
| Tap / click | Dock item                 | Another screen; Account on Account does nothing    |

### 8.2 Keyboard

| Key                         | Result                                                                                                |
| --------------------------- | ----------------------------------------------------------------------------------------------------- |
| Tab / Shift-Tab             | Normal order (9.3); inside a sheet Tab stays in the sheet; inside the menu Tab moves through its rows |
| Enter or Space on the photo | Opens the menu, focus on its first row that can run (the first row if none can), 60 ms after opening  |
| Up / Down in the menu       | The next or previous row, wrapping, rows that cannot run included (announced as unavailable)          |
| Arrow keys in the window    | Move the photo 8 px (24 with Shift)                                                                   |
| Enter on the password form  | Submits it (5.17)                                                                                     |
| Escape                      | Closes the menu (focus to the photo button) or the sheet (focus to the control that opened it)        |

### 8.3 The page address

Web `/settings` (the URL stays, named Account: S11 spec).

## 9. Accessibility

### 9.1 Names

| Element         | Name or role                                                                                                                                                |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Column          | `main`, labelled by the title (as built: the sidebar shell draws the page's `main`; the column is a labelled group inside it, as Tools)                     |
| Status toast    | shared 9.62                                                                                                                                                 |
| Photo button    | "Add a photo", "Change your photo", "Uploading your photo"; `aria-haspopup="menu"`, `aria-expanded`, `aria-busy` while uploading; the disc and badge hidden |
| Photo menu      | `role="menu"`, "Your photo"; rows `menuitem`; a row that cannot run `aria-disabled="true"`                                                                  |
| Position window | a `group`, "Photo position. The arrow keys move the photo.", focusable                                                                                      |
| Error lines     | `role="alert"`                                                                                                                                              |
| Wells           | `section`, labelled by the heading                                                                                                                          |
| Choices         | `group` labelled by the row's name; buttons `aria-pressed`                                                                                                  |
| Status word     | hidden (the live region says "Saved.")                                                                                                                      |
| Sheets          | `dialog`, `aria-modal`, labelled by the title, described by the hint; the page behind `inert`                                                               |
| Password fields | labelled by their labels, `aria-required`, `aria-invalid` on an error, described by the helper or the error                                                 |
| Reveal          | "Show password" / "Hide password", `aria-pressed`                                                                                                           |
| Dock            | shared 9.3                                                                                                                                                  |

### 9.2 Announcements (polite)

"Uploading your photo."; "Photo updated."; "Photo removed."; "Saved."; "Appearance: {choice}."; "Surfaces: {choice}."; "Changing your password."; "Password changed. Other devices were signed out."; "{N} problems." then the sentences; the status toast's words (shared 9.62); "Back online." (not after the coach closed the toast, shared 9.62) "Opening Google."; "Google connected."; "Google disconnected."; "Password set."

### 9.3 Focus order

As built (pull requests 411 and 653): no photo button in the order. The file: the photo button; "Try again" in its error line (when shown); the unit choices; the Appearance and Surfaces choices; "Meal naming instructions"; "Change password"; "Sign out"; "Sign out of all devices"; the dock. Focus rings: shared 12; the photo button +3 px round, choice buttons −2 px, link rows −2 px, "Sign out of all devices" −2 px, the position window +3 px round, `a-go` and `btn2` in `on-lens` at −4 px.

### 9.4 Contrast

Measured by the designer on real pixels (text hidden, its colour against the worst pixel behind it) at the app's glass values (O265):

| Where                                                                                                       | Lowest                                                               |
| ----------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| v1, every text, 320, 390 and 1440, 05:00, 13:00 and 20:00, the sheet and dock over 9 to 15 scroll positions | 5.21:1 ("Sign out of all devices", light)                            |
| v2, the menu's text                                                                                         | 5.01:1 light, 10.6:1 dark                                            |
| v2, the position sheet's hint; the photo's error line; the form's notice and helper                         | 6.46:1; 6.23:1; 5.76:1                                               |
| v2, the password sheet's red error sentences, light                                                         | 4.34:1 at 390, 4.38:1 at 1440 (dark 11:1 or more); left as is (O280) |

Also seen by the designer, not designed pairs: a row label passing under the dock read 3.46:1 for a moment (v1); a sheet's title is read through the page's text for a few frames while it fades (v1 and v2); the choice thumb is faint in dark (white at 6.5% on a 3.5% track), the pressed option still marked by weight and ink. The owner's word on the glass contrast: "Merge as is, judge by eye" (O272). Disabled controls are exempt.

### 9.5 Other

Touch areas: the photo button 56; choice buttons 44 with their overhang; link rows 52 and up; "Sign out" 46; "Sign out of all devices" 44; menu rows 48 (phone) and 44 (desktop); sheet buttons 56; the reveal 44; "Try again" 44 with its overhang. Dragging the photo always has the arrow keys as the other way. State is words with an icon, never colour alone.

## 10. Data mapping and API changes

Rule (O178): only what the database already holds; an API may change or be added; no new table or column.

### 10.1 Element to column or API field

| Element                       | Source                                                                                                                             |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Name, initials                | `GET /v1/me` `name` (`users.name`)                                                                                                 |
| Email                         | `me.email` (`users.email`)                                                                                                         |
| The photo                     | `users.avatar_key`. **Owed: API change**, `/v1/me` returns a photo address                                                         |
| Uploading, removing the photo | **Owed: API routes and file storage** (header). Kinds and size are checked on the device first (5.7); the server checks them again |
| Workspace                     | `me.orgName`                                                                                                                       |
| Role                          | `me.roles`                                                                                                                         |
| Phone                         | `users.phone`. **Owed: API change only**, `/v1/me` does not return it                                                              |
| Units                         | `me.unitPrefs` (`users.unit_prefs`); saved by `PATCH /v1/me { unitPrefs }`                                                         |
| Appearance                    | the app's theme preference, on the device (system, light, dark); no server                                                         |
| Surfaces                      | the existing "Solid bars" preference, on the device; no server                                                                     |
| Meal naming instructions      | the row only links to `/settings/meal-planner` (`GET` / `PUT /v1/me/meal-instructions`)                                            |
| Change password               | **Owed: a new API route** (header); `users.password_hash`                                                                          |
| "Too many attempts"           | the new route's attempt limit, answered as the sign-in routes answer (429)                                                         |
| Sign out                      | `POST /v1/auth/logout`                                                                                                             |
| Sign out of all devices       | `POST /v1/auth/logout-all`                                                                                                         |
| Version                       | the build's own version string                                                                                                     |
| Inbox count on the dock       | `Pulse.unreadCount` (shared 9.3)                                                                                                   |

### 10.2 Changes needed (no database change)

1. `/v1/me` returns `phone`.
2. `/v1/me` returns the photo's address from `avatar_key`.
3. A route that takes the positioned photo, stores it and sets `avatar_key`; a route that clears it. The storage service is the owner's choice at build time (O271).
4. A change-password route: it takes the current and the new password, checks the current one, applies the existing length rule (8 to 200) to the new one, limits attempts as the sign-in routes do, and on success ends the coach's other sessions and keeps this one (O279). A security review comes before it is built (O273).
5. The contract types the `/v1/me` response with the new fields (a contracts-lane change).

## 11. What was left out, and why

| Left out                                                    | Why                                                                                               |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Editing the name, email or phone                            | No route (v1 choice 2)                                                                            |
| Language, currency, default country                         | `/v1/me` can change them, but the spec does not list them and Urdu is not in this build (O200)    |
| A list of devices or sessions                               | No route returns one                                                                              |
| Zoom in the position step                                   | One decision and no new control; zoom needs a slider, which is not a shared part (v2 choice 2)    |
| HEIC photos, a 512 px upload                                | v2 choice 3 (JPEG, PNG, WebP; 256 px), approved as drawn                                          |
| The photo on other screens (the dock's Account item, notes) | v2 choice 5, approved as drawn: not drawn                                                         |
| A "confirm new password" field, a strength meter            | v2 choice 8; the server's only rule is the length                                                 |
| A toast, a switch                                           | Not shared parts (v1 choices 4 and 5): saving is said in the well's heading; Surfaces is a choice |
| The meal naming editor                                      | Its own prototype later, after the meal planner rework (v1 choice 1); here one row                |
| "Where units are stored" under About                        | Said once, under Measurements (v1 choice 12)                                                      |

## 12. His words, and the rulings this design records

- v1: "Looks good just need to add the ui ux for allowing users to upload their avatar photo" (O271). v1's choices stand as drawn: the read-only Profile with the phone, "Surfaces: Glass | Solid", saving in the heading, a failed save putting the thumb back, the full-height sheet on desktop, stacked sheet buttons, no question for "Sign out" and a sheet for "Sign out of all devices", the offline rules, the error state keeping This device, Security and About.
- A password row: "Real change-password form" (O273).
- v2: "Approve as drawn" (O278): the photo button and menu, a position step with no zoom, JPEG, PNG or WebP up to 10 MB sent as 256 px, no question on remove, the photo nowhere else yet, "Take a photo" kept as a row that cannot run on the web, "Change password" in the "Security" well, no confirm field.
- Other devices after a change: "Sign out the others, keep this one (Recommended)" (O279).
- The red error sentence at 4.34:1: "Leave it, judge by eye" (O280). The glass contrast at his values: "Merge as is, judge by eye" (O272).
- "Connected accounts" (O585, O586): its three cases and the new sentences, "Approve as drawn and listed (Recommended)". The control that connects Google: "Google's own button (Recommended)", so there is no plain "Connect Google" row. For a coach who signs in with Google only, Security's row reads "Set a password" and Connected accounts has no second row.

Rulings this design also follows: O178, O182, O184, O200, O252 (the theme setting shared with the sign-in button), O265 (glass), O274 and O275 (the desktop shell, not applied yet; see the header).

## 13. Acceptance

Layout and type match the prototype to the pixel on each platform at 390x844 and 1440x1000 (and 1100x760 for the compact desktop, 360x780 for the stacked rows), in every state of section 6, light and dark, with the file's glass at the app's values. Motion matches the values here and recorded clips of the prototype (the rise, a failed save, the upload and its pop, the password sheet's errors, shake and success) judged frame by frame in its 5x slow motion. Glass is judged by eye per platform (ADR-0022, O272). Android below 12 gets solid surfaces. The photo upload and the password form are built only after their owed routes exist (header); until then neither row is shipped as working.

## 14. Notes on the file

### 14.1 Where the designers' notes and the file disagree

The file wins:

- v2's notes say a reduced-motion error line "appears at once": the file draws it at full height and fades it in over 120 ms (7.9).
- v2's notes call the camera badge "Today's token badge, shared 9.4": the file's badge is 24 px at the bottom right with a 14 px icon; shared 9.4's is 20 px at the top right with a 12 px icon (5.5, shared 9.30).
- v2's notes name the sheet's field error icon with shared 9.11; the file uses `alert` where 9.11 says `warn` (5.17).
- The remove failure's sentence is in the file and not in the notes (5.7).

### 14.2 Behaviours of the file to know before building

- The upload's progress is a timer (open point 1); the server's answer times are stand-ins.
- The demo photo is flat shapes, off centre on purpose; no real photograph was tried (designer's notes).
- The position step scales the photo so its shorter side is 200 and centres it; the photo can never leave the window uncovered.
- The file's menu takes focus on its first row that can run; on the web with a photo and offline, no row can run, and focus goes to the first row.

### 14.3 Prototype defects not to copy

- "Sign out" has no words while the first load runs: the file sets them only when the account loads or fails (open point 3).
- The photo's error line starts 12 px left of the photo on the phone and lines up with it on desktop (open point 2).
- **In `connected-accounts/prototype.html`:** the Sounds row's small line reads "A soft tone when a save works or fails."; the words are "A soft tone with every notification." (O619, 5.14). The sentence "This browser can't vibrate." is in the file behind a proto switch; it was not approved, because the Vibration row is hidden where the browser can't vibrate (5.14). The mark on the Google button is a stand-in (auth 5.9).

## 15. React Native equivalents, in one place

The pane: a `ScrollView` with the wells as plain views; the rise `entering` with `withDelay(i × 40, withSpring({stiffness: 260, damping: 28}))`; choices as shared 9.1 with the control spring; the status word two stacked `Animated.Text`; error lines an animated height on the layout spring, measured from `onLayout`. The photo: `expo-image-picker` for the library and the camera if the app has it (a new package needs the owner's word, open point 4), the position step a Gesture Handler `Pan` on the photo's `translateX` and `translateY`, clamped so it covers the window, the 256 px crop made with an image manipulator on the device (the same dependency question); the ring an SVG circle (`react-native-svg`) with an animated `strokeDashoffset` over 620 ms on `Easing.bezier(.16, 1, .3, 1)`; the pop `withSequence` of two `withTiming` steps (147 and 273 ms) on the control curve. The menu and sheets: shared 9.25 and 9.6. The password form: shared 9.11 to 9.15; `textContentType` `password` and `newPassword` on iPhone and `autoComplete` `password` and `password-new` on Android stand in for the web's `autocomplete`. Reduced motion `useReducedMotion()`. Web-only techniques and their stand-ins: `backdrop-filter` → expo-blur `BlurView`; `color-mix` → pre-mixed constants; `linear()` → a real spring; `inert` → `importantForAccessibility` and `pointerEvents`; `object-fit: cover` → `resizeMode="cover"`.

## 16. Open points

For the owner or a designer. Each gives the prototype's current choice.

1. **Upload progress.** The file fills the ring in three timed steps (30%, 55%, 80%), then closes it on success. Whether the build follows the real upload's progress or keeps fixed steps is not specified in the prototype.
2. **The photo's error line on the phone.** It starts at the pane's inner edge (x 28 at 390), 12 px left of the photo; on desktop it lines up with the photo. Which inset the phone takes is not specified.
3. **"Sign out" while loading.** The file shows the button with no words until the account loads. What it says, and whether it works, while loading is not specified (it works once loaded and on error).
4. **Native pickers.** The photo library and camera on iPhone and Android, a refused permission, and HEIC photos from an iPhone are not drawn; the packages for picking and cropping may be new dependencies for the owner to approve.
5. **The photo's address and caching.** How `/v1/me` gives the photo (a link that expires or not, its size) and how the app caches it are not specified; they follow the storage the owner picks (O271).
6. **"Changed just now".** The row's small line changes after a change and goes back to "Other devices are signed out when it changes." when the screen is left. Nothing stores when a password was last changed (no column, O178), so a later visit cannot say when.
7. **Offline with nothing loaded.** Not drawn; the Inbox has the same gap (Inbox doc, open point 3).
8. **"Try again in a few minutes."** The sentence names no time; how long the new route's attempt limit lasts is set when the route is built and reviewed.
9. **The soft keyboard over the password sheet** (shared open point 26) and a password manager's autofill and "save new password" offer on this form were not checked.
10. **The desktop shell** (O274, O275) will replace the left dock and may move the column of 3.2 and 3.3.
11. **The "Connected accounts" heading's icon** (5.18a). Not specified in the prototype.
12. **The words for a failed disconnect and a failed set-password** (5.19a, 5.19b). Not written; they need the owner's word before the sheets are built.
13. **Measured boxes for the Connected accounts well and its two sheets,** at 390 and 1440. Not measured.
14. **Offline for the Connected accounts well.** Not drawn.
15. **Not checked by anyone for these parts:** the app itself (it was not run); a real phone; Safari and Firefox; a screen reader's speech.

**Not checked by anyone:** a real phone or tablet; Safari and Firefox; a screen reader's speech; safe areas; 200% zoom and system text size; the browser's own file picker (the checks fed made-up files through the same code path); a real photograph; the native side; contrast with the tuner off the owner's values and at solid surfaces.

**Truth check:** the docs writer compared a sample of values with the file line by line at the commit that added this doc: the pane's radius, padding and gap; the photo button, badge and ring sizes; the 256 px crop and its quality; the file limits and their sentences; the menu's rows and small lines; the setting row's and choice's sizes and the 375 and 360 rules; every sentence of the password sheet's outcome table; the sign-out sheet's words; the 620 ms arc, the 420 ms pop and the 900 ms close.
