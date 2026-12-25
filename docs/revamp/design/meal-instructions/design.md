# Meal naming instructions (S11, `/settings/meal-planner`): Glass Deck design

One page where a coach writes how meals are named and described in their plans, in one rich text field. Approved by the owner 2026-12-23 (O494): "2, one field (Recommended)".

**Authority.** [`prototype.html`](prototype.html) in this folder is the approved file (sha256 `f1f6941e24c4af99df618fca0b93f06312ce47980845cf280ec96ca3f14ab551`, the same bytes as `2/prototype.html`). Where this doc and the file disagree, the file wins, except the defects in 14.3. The file in `1/` is the direction not picked. The dashed "proto" and "glass" tabs, `window.__g`, and the Account page the file opens from are review tooling, not the design.

**Shared parts** are in [`../shared/design.md`](../shared/design.md), named here as "shared 9.x". The check-in's parts are "check-in 5.x", the intake's "intake 5.x", the client page's "client page 5.x", Account's "Account 5.x". This doc states only what is this screen's own.

**Where a value came from.** Values in px, ms, weight or a curve are **read** from the file's code unless marked. "Measured" is a box read from the running file in headless Chromium at the viewport named. "Default" is a proposed default with an open point. "Not specified" means the file is silent, and it has an open point (section 16).

## 1. Purpose

The coach's own standing instructions for the wording of meals: names, tone, prep notes. They never change calories, macros or which foods are picked. The page must never lose a coach's text.

## 2. What exists in code today, and what must keep working

- **Route:** `/settings/meal-planner`, `packages/app/src/features/settings/meal-instructions/`. Reached from Account's "Meal naming instructions" row (Account 5.15).
- **Today:** titled "Meal AI Planner"; a plain multi-line field holding a small markdown subset (bold, italic, one heading level, bullets; `markdown-subset.ts`), four buttons that append a template at the end, a Preview card, a "Saved" card. **The fault this design closes:** Save works while the saved text is still loading, so a press saves an empty field over the coach's text.
- **Pull request 611** (open) loads the text with a suspense query: a skeleton, then the form; a first-load error reaches an error boundary with "Try again"; a draft is never overwritten by a newer saved version, and that case shows "A newer saved version exists. Saving will replace it." This design agrees with it and draws its states.
- **API:** `GET /v1/me/meal-instructions` answers `{ instructions: { id, version, richText, plainText } | null }`; `PUT` takes `{ text }` and answers the same plus `changed` and `numericClaimWarning` (`packages/modules/src/nutrition/coach-instructions.ts`). The server limits the text to 2,000 characters, sanitizes it, writes a new version and an audit entry.
- **Kept as shipped:** the route, the 2,000 limit, the versioning, the audit entry, the numbers warning, the rule that the text only shapes wording (ADR-0015 D2, ADR-0001), and the server-side sanitizing.

**Dependency, not designed here.** The field is the editor Add note uses: `react-native-enriched-html` 1.3.0, already in `packages/app` (O336), which has heading toggles (`toggleH1` to `toggleH3`), so no new package is needed. That editor produces HTML. Today the server strips every HTML tag from this text (`sanitizeInstructionsText`), and the notes' own sanitizer (`packages/modules/src/coaching/note-body.ts`) keeps no headings. So what is stored, and how it is cleaned before it reaches the model's prompt, needs a server change that the owner approves first. Until then this screen cannot be built as drawn (open point 1).

## 3. Layout

One column: the head, the who line with the save chip, one pane, the action bar.

### 3.1 Desktop, 1024 and wider (designed at 1440x1000; the same at 1100x760)

The sidebar shell as the intake draws it (content from 248), Account marked as the current place. The deck is a block, max-width 664.

| Part (measured, 1440x1000) | x   | y   | w   | h   |
| -------------------------- | --- | --- | --- | --- |
| Back pill "Account"        | 248 | 28  | 111 | 44  |
| Title                      | 371 | 24  | 551 | 52  |
| Who line and chip row      | 248 | 76  | 664 | 24  |
| Pane                       | 248 | 116 | 664 | 390 |
| The well                   | 260 | 128 | 640 | 366 |
| Field label                | 276 | 145 | 125 | 21  |
| Field box                  | 276 | 168 | 608 | 248 |
| Tools row                  | 276 | 168 | 608 | 48  |
| One tool                   | 280 | 172 | 44  | 40  |
| Text area                  | 276 | 216 | 608 | 200 |
| Helper                     | 276 | 446 | 608 | 32  |
| Action bar                 | 248 | 518 | 664 | 72  |
| Cancel                     | 256 | 526 | 104 | 56  |
| Save                       | 604 | 526 | 300 | 56  |

At 1100x760 the boxes are the same (measured: pane 248, 116, 664 × 390; Save 604, 526, 300 × 56).

### 3.2 Phone, under 1024 (designed at 390x844)

| Part (measured, 390x844) | x   | y   | w   | h   |
| ------------------------ | --- | --- | --- | --- |
| Back button              | 16  | 16  | 44  | 44  |
| Title                    | 68  | 24  | 306 | 28  |
| Who line and chip row    | 16  | 64  | 358 | 24  |
| Pane                     | 16  | 100 | 358 | 422 |
| The well                 | 28  | 112 | 334 | 398 |
| Field label              | 44  | 125 | 125 | 21  |
| Field box                | 44  | 148 | 302 | 272 |
| Tools row                | 44  | 148 | 302 | 48  |
| One tool                 | 48  | 152 | 44  | 40  |
| Text area                | 44  | 196 | 302 | 224 |
| Helper                   | 44  | 450 | 302 | 48  |
| Action bar               | 16  | 534 | 358 | 64  |
| Cancel                   | 24  | 542 | 88  | 48  |
| Save                     | 120 | 542 | 246 | 48  |
| Dock                     | 16  | 768 | 358 | 64  |

### 3.3 Other widths

768 to 1023: the phone layout, not checked. No sideways scroll at 360 (measured on direction 1; this direction not measured at 360, open point 9).

## 4. Scrolling

The page scrolls as one. The text area grows with its text from 200 to 360 tall, then scrolls inside itself. The action bar is shared 9.44: sticky at the bottom on a phone, above the dock; on desktop it follows the pane. The alert and notes under the field scroll clear of the bar when they arrive (a bottom scroll margin of safe area + 184 on a phone, 100 on desktop).

## 5. Parts

### 5.1 The frame

- Head: the round back button on a phone (named "Back to Account"); from 1024 the back pill "Account" (shared 9.51) before the title. Title: **"Meal naming instructions"** (O495; the shipped "Meal AI Planner" goes).
- **Who line** (left; 14/20 `ink-sky`, 16/24 from 1024): "Version {n}" when instructions are saved, "Nothing saved yet" when none are, empty while loading or failed. The route returns no date, so none is shown.
- **Save chip** (right of the who line; the intake's chip, 500 13/20, 16 px icon, `role="status"`):

| State   | Chip                                              |
| ------- | ------------------------------------------------- |
| Clean   | empty                                             |
| Unsaved | "Unsaved changes"                                 |
| Saving  | a breathing 6 px dot and "Saving…"                |
| Saved   | the `check` icon and "Saved", until the next edit |
| Failed  | the `warn` icon and "Not saved", in `flag`        |
| Unclear | the `warn` icon and "Not confirmed", in `flag`    |

### 5.2 The pane and the well

The pane is shared 9.10's (mid glass, radius 28, padding 12, grid gap 8). It holds, in order: the newer-version banner (5.5, only when shown), one well, then the alert or notes (5.6). The well (radius 16, padding `12px 16px`; 16 from 1024) holds the field label, the field, the error line, the counter, the helper.

### 5.3 The field

The rich text field of shared 9.26 (the client page's note field), with these differences:

- **Label** above the box: "Your instructions" (500 13/16 `ink-2`, 6 under).
- **Tools**, left to right, each 44 × 40, radius 12: Bold ("B", 650), Italic (an italic serif "I"), **Heading** ("H", display 650 15/24), Bulleted list (the `ul` icon). No numbered list. A tool that is on has the `thumb` fill and `aria-pressed="true"`; inside a heading, Bold is never shown as on.
- **Text area**: min-height 200, max-height 360, padding `12px 16px`, 16/24. A heading in the text is display 650 18/24, tracking −.01em, margin `4px 0`. Bullets are discs, 24 from the left.
- **Placeholder** (shown while the field is empty, the shared `placeholder`): "e.g. Prefer high-protein breakfasts. Keep prep notes under 10 minutes. Use a warm, encouraging tone." (the shipped words).
- **Error line** under the box (500 13/16 `flag`, `role="alert"`, 6 above, 16 tall even when empty) and the box's 1.5 px `flag` ring: only for the limit (5.4).
- **Helper** (400 12/16 `ink-2`, 8 above): "How meals are named and described in your plans. It never changes calories, macros or which foods are picked."
- What the field allows: bold, italic, one heading level, bulleted lists, plain paragraphs. Pasted text arrives as plain text.

### 5.4 The limit

2,000 characters, counted on what is stored. From 1,800 a counter shows under the field (400 12/16 `ink-2`, padding `4px 16px 0`): "{1,962} of 2,000 characters"; at 2,000 and over it turns `flag` and 500. Over the limit the box is ringed and the error line reads "2,000 characters at most. Remove {38}."; Save then puts focus in the field, says the sentence, and sends nothing.

### 5.5 A newer saved version

When a version was saved elsewhere after the coach started typing (pull request 611's `newerSaved`): a banner above the well (intake 5.10's banner, `flag`, the `warn` icon, `role="status"`): "A newer saved version exists" and "Saving will replace it." It opens and closes on the layout spring, and goes when the coach saves or has no unsaved text. The field is never overwritten.

### 5.6 After a save, and a failed save

All under the well, 8 above each, arriving on the layout spring:

- **Saved, the wording changed** (`changed: true`): the note well (shared 9.50) with the `clock` icon: "Used from each client’s next generated plan. Plans already made keep their wording until you regenerate them, one client at a time."
- **Saved, the wording did not change** (`changed: false`): the same well: "Nothing in the wording changed, so plans are named as before."
- **The numbers warning** (`numericClaimWarning: true`), above that note: a banner in `flag` with `warn`: "Your instructions mention numbers" and "GymOS never lets the AI state calories or macros, so that line may be ignored, or meals may get plain names." It never blocks the save.
- **Failed**: the alert well (shared 9.50), `role="alert"`: "The instructions weren’t saved." and the reason. Offline when Save is pressed: "The connection dropped. Everything you wrote is still here." A 4xx: "The server didn’t save them. Everything you wrote is still here.", or the server’s own words for a refused text.
- **Unclear** (O590), when the save may have arrived: the same well with "The instructions may not be saved." No answer, 502 or 504: "The server didn’t answer. Everything you wrote is still here." Any other 5xx: "Something went wrong on the server. Everything you wrote is still here." The words stay until that text is saved, the page finds the text saved, or the text changes, also when the next try gets 401, 403, 408 or 429 or is pressed offline. When the same text comes back after an edit, such a try is unclear again. While a lost text may be stored, Save also sends the last saved text. A save that works ends the doubt only for its own text, because an earlier try may still arrive after it. A read ends it only for the text it finds: another device's newer version leaves it open. When the text found is not the one in the field, the field keeps the coach’s text. The page remembers the lost texts, in memory only, when the coach leaves and comes back, and after Discard too, because Discard doesn’t undo a save that may still arrive. A reload or a sign-out forgets them. When a lost text is found after Discard and the coach has typed nothing since, the field shows it as the saved text.
- Any of them goes at the next edit.

### 5.7 The action bar

Shared 9.44: Cancel (the quiet button) and the primary "Save" (shared 9.14). On desktop Save is 300 wide at the right. The bar is not drawn while loading or on can't load.

### 5.8 Leaving with changes

Back, Cancel, the dock or the sidebar, with unsaved text: the confirm dialog (shared 9.54): "Discard changes?", "Your changes to the instructions will not be saved.", "Keep editing" and the act "Discard". When the text in the field is itself one whose save got no clear answer (5.6), it asks (O600): "Leave before it's confirmed?", "The instructions may not be saved.", "Stay here" and the act "Leave", which does what Discard does. When the page finds the text saved while it asks, the question goes and the coach stays on the page. Without unsaved text they leave at once. While a save runs nothing asks (O532): Cancel is off (shared 9.2's disabled look), and Back, the dock or the sidebar waits for the answer. Saved, it goes there; not saved, the page stays with "Not saved" and the text. The browser's own Back can't be held: it leaves at once and the save runs on. A reload is guarded by the browser's own prompt. Leaving returns to Account with focus on its row.

## 6. States

| State                 | What shows                                                                                                                                                                                                                                                                                                  |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Loading               | The head; an empty who line; the pane with the well: a 120 × 20 block where the label is and a 228 tall block (radius 16) where the field is, breathing (shared 9.8); the helper. **No field, no tools, no action bar.** The pane is `aria-busy`. Measured at 390: blocks at 44, 124 and 44, 152, 302 × 228 |
| Can't load            | No pane. The centred page note (`gdPageNoteBox`, O552), as Today, Clients and Inbox show it: the `alert` disc, "Could not load your instructions", "Check your connection, then try again.", "Try again" (`btn2`). **No action bar, so no Save.** The approved file still draws a card here                 |
| Nothing saved yet     | The empty field with its placeholder; who line "Nothing saved yet"; the bar                                                                                                                                                                                                                                 |
| Loaded, clean         | The saved text in the field; who line "Version {n}"; the chip empty                                                                                                                                                                                                                                         |
| Unsaved               | The chip "Unsaved changes"                                                                                                                                                                                                                                                                                  |
| Save, nothing to save | A toast, "No changes to save" (O495); no request                                                                                                                                                                                                                                                            |
| Saving                | The chip "Saving…"; the button's label rolls to "Saving…" and the band crosses (shared 9.14); the well is inert; Cancel is off (O532)                                                                                                                                                                       |
| Saved                 | The chip "Saved"; the check draws on the button for 1,100 ms, then "Save" returns; the who line's version goes up by one; the notes of 5.6. **The page stays.**                                                                                                                                             |
| Failed                | The chip "Not saved", or "Not confirmed" when it is unclear (O590); the alert of 5.6; the button's label rolls to "Try again" and takes focus; the text is kept; editing rolls the label back to "Save"                                                                                                     |
| Newer version         | 5.5                                                                                                                                                                                                                                                                                                         |
| At or over the limit  | 5.4                                                                                                                                                                                                                                                                                                         |
| Offline               | With the page loaded: the status toast (shared 9.62; owner, 2026-12-25, O769). A save pressed without a connection: the failed state as drawn (open point 5)                                                                                                                                                |
| A role without access | Not specified (open point 6)                                                                                                                                                                                                                                                                                |

Live region sentences: "Loading your instructions.", "Meal naming instructions." when loaded, "Could not load your instructions.", "Saving", "Saved.", and the failed alert's own words.

## 7. Motion, moment by moment

Tokens are shared 10's: `t-move` 240 ms, the layout spring (260, 28), the UI spring (380, 32). No sound. Haptics: shared 10.7's for a save that succeeds or fails; nothing else.

| Moment                             | Trigger        | What moves                                                                                                | Reduced motion                           |
| ---------------------------------- | -------------- | --------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| Arrival                            | The text loads | The pane, then the bar: from 12 px lower and transparent, layout spring, 40 ms apart                      | No rise                                  |
| Loading                            | The page opens | The blocks breathe, 1.3 s alternate                                                                       | A static fill                            |
| The chip changes                   | Edit, save     | The words swap at once                                                                                    | Same                                     |
| Saving                             | Save           | Shared 9.14: the label rolls, the band sweeps every 1,100 ms                                              | The button dims to 80%                   |
| Saved                              | The answer     | The check draws (240 ms after 140 ms, `out`), stays 1,100 ms, leaves; the notes open on the layout spring | The check shows 200 ms; the notes appear |
| Failed                             | The answer     | The alert opens on the layout spring; 300 ms later it scrolls clear of the bar                            | Appears; the page jumps                  |
| A banner or note arrives or leaves | 5.5, 5.6       | Its box's height on the layout spring                                                                     | Cut                                      |
| The dialog, the toast              | 5.8, 6         | Shared 9.54 and the intake's toast (4 s)                                                                  | Shared 10.6                              |
| A tool is pressed                  | Tap            | Shared 10.3; the tool's fill changes at once                                                              | Same                                     |

Interrupted: an edit during the saved check leaves the check to finish; a press on Save while saving does nothing.

## 8. Interactions and keys

- **First focus**: on desktop the field, when the text has loaded; on a phone nothing, so the keyboard does not rise by itself.
- **Tab order**: back, the tools row (one stop; Left, Right, Home and End move between tools), the field, Cancel, Save.
- **In the field**: Ctrl or Cmd with B and I toggle bold and italic; other formatting shortcuts do nothing. Enter makes a new paragraph or list item. Pressing a tool keeps the selection.
- **Escape** closes the dialog and returns focus to where it was.
- **Soft keyboard**: the field scrolls clear of it and of the bar, as the check-in's fields do (check-in 4); not checked on a device (open point 8).
- No gestures.

## 9. Accessibility

| Element    | Name, role, state                                                                                                             |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Page       | `main` named by the title                                                                                                     |
| Tools      | `toolbar` named "Formatting", controlling the field; buttons "Bold", "Italic", "Heading", "Bulleted list" with `aria-pressed` |
| Field      | `textbox`, multi-line, named "Your instructions", described by the helper, the counter and the error line                     |
| Chip       | `role="status"`                                                                                                               |
| Error line | `role="alert"`                                                                                                                |
| Banners    | Newer version `role="status"`; failed `role="alert"`                                                                          |
| Save       | `aria-busy` while saving                                                                                                      |
| Loading    | The pane `aria-busy="true"`                                                                                                   |

Touch targets: the tools are 44 × 40, under the 44 the definition of done asks (the client page's own size; open point 7). Everything else is 44 or more. Contrast: approved tokens; no pair computed here (open point 10). Right to left and larger system text: not specified (open point 10).

## 10. Data mapping

| Element                  | Source                                                                                     |
| ------------------------ | ------------------------------------------------------------------------------------------ |
| The field's text         | `instructions.richText` from `GET /v1/me/meal-instructions`; `null` is "nothing saved yet" |
| "Version {n}"            | `instructions.version`                                                                     |
| The saved notes          | `changed` and `numericClaimWarning` from the `PUT` answer                                  |
| The newer-version banner | Pull request 611's `newerSaved`                                                            |
| The limit                | 2,000, the server's `MAX_INSTRUCTIONS_LENGTH`                                              |
| What the editor stores   | Not specified: depends on the server change in section 2 (open point 1)                    |

No new route, table or column in this design. The server change of section 2 is a separate decision.

## 11. What was left out, and why

- The preview (direction 1, not picked): the field shows the formatting itself.
- A date for the saved version: the route returns none.
- A list of earlier versions, and regenerating every client's plans at once: not asked; the shipped text says the second is not available.
- A numbered list tool: the stored subset has none.
- The shipped "Saved" card and its title: the chip and the notes carry it.

## 12. The rulings this design records

| Ruling | His words, 2026-12-23                                                                                                                      |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------ |
| O494   | "2, one field (Recommended)"                                                                                                               |
| O495   | "Keep all three (Recommended)": here, the page is named "Meal naming instructions" and Save with nothing changed says "No changes to save" |

## 13. Acceptance

The build matches the file at 390x844, 1100x760 and 1440x1000, in light and dark, in every state of section 6 and moment of section 7, except the defects in 14.3. A test proves Save cannot be pressed, and no request is sent, before the saved text has loaded, and that a failed load shows no Save. A test proves a newer saved version never replaces unsaved text. The limit and the numbers warning keep their server tests.

**Truth check.** The boxes in section 3 and section 6 were measured from the file (sha256 above) in headless Chromium (Playwright 1.64) at 390x844, 1100x760 and 1440x1000. Compared with the file's CSS and script line by line: the deck's width, the well, the field's label, tools, min and max heights, the heading's type, the counter's threshold, every sentence in sections 5 and 6, the 1,100 ms check and the 300 ms scroll. Not compared: the shared parts' own values.

## 14. Notes on the file

### 14.1 How the file is put together

One script draws the guides and both directions of this page; here `KIND` is `meal` and `DIR` is `2`. Branches for `two` (direction 1: the plain field, the insert buttons, the preview, the Write and Preview switch) are dead in this file. The CSS above the line `.seg button{line-height:20px}` is the intake prototype's, then the client page's rich text rules, unchanged.

### 14.2 Behaviours of the file to know

- The approved Account prototype is embedded whole (`#cp`) only so the page can be opened from its row. It draws an older desktop shell than this page; the build uses the app's one shell.
- The saved text ("Tone …"), version 3, the typed addition and the "near the limit" text are demo content.
- The timers are the file's: 700 ms to load, 900 ms to save (3 s with the switch).

### 14.3 Prototype defects not to copy

- **The file edits with `contenteditable` and `document.execCommand`, and keeps the text as the markdown subset by converting in the page.** The build uses `react-native-enriched-html` and whatever stored form the server change settles; it writes no converter of its own.
- In the file the limit can be passed in the field and is then refused; the build may stop input at the limit if the editor supports it. Either way nothing over 2,000 is sent.
- The intake's CSS sets tabular figures on some parts; build normal figures (shared 5).
- `.seg button{line-height:20px}` and the roll box's `padding-bottom: .14em` are the file's fix for issue 615.

## 15. React Native equivalents, in one place

The phone layout is the native one: a stack screen with the kit's page head, the pane, the kit's rich text field (the same `react-native-enriched-html` editor Add note uses on native, O408), the sticky action bar with the keyboard-aware scroller the check-in uses. The chip is a `Text` row with `accessibilityLiveRegion="polite"`; the newer-version banner is also announced with `AccessibilityInfo.announceForAccessibility`, as pull request 611 does. Springs are `withSpring` with the same stiffness and damping. Native is built after every web screen (the owner's order), so nothing here is checked on a device.

## 16. Open points

For the owner. Each gives the file's current choice.

1. **The stored form and its cleaning** (section 2): the editor produces HTML; the server strips all HTML today, and the notes' sanitizer keeps no headings. What is stored, how headings are kept, and what plain text reaches the model need a server change he approves before this screen is built. The file keeps the markdown subset.
2. Stopping input at 2,000 or refusing the save over it (14.3): refusing, in the file.
3. The saved notes' words are new, shortened from the shipped card's. The file's, until he rules.
4. The "Saved" chip stays until the next edit; whether it should fade after a time: stays, in the file.
5. Offline: what the page shows is ruled 2026-12-25 (O769): the status toast (shared 9.62). A save while offline: not specified; the failed state as drawn, until ruled.
6. A role that may not read or write the instructions: not specified.
7. The tools are 44 × 40 (client page open point 8).
8. The soft keyboard over the field and the bar on a phone: not checked on a device.
9. This direction at 360 wide, and 768 to 1023: not measured.
10. Contrast pairs, right to left and larger system text: not computed, not specified.
11. A version saved elsewhere while the coach has no unsaved text: pull request 611 shows the new text in the field; whether anything tells the coach is not specified. Nothing, in the file.
12. Not checked by anyone: Safari, Firefox, a real phone, a screen reader, 200% zoom, pasting formatted text from another app.
