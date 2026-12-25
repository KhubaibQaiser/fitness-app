# Glass Deck: design direction

The design language of the UI revamp from 2026-12-05 on. The owner locked it on the Today screen after five prototype rounds (ruling O182). Every later screen is designed in it. [ADR-0022](../../adr/0022-glass-deck-design-language.md) (accepted, O189) records what it replaces in ADR-0019 and ADR-0020.

- [`shared/design.md`](shared/design.md): every shared part (colour, the sky, glass, type, spacing, radii, icons, controls, the dock, the sheet, the motion system, breakpoints, accessibility).
- [`today/design.md`](today/design.md): the Today screen.
- [`today/prototype.html`](today/prototype.html): the locked prototype, a byte-for-byte copy, with the one value changed for the app-wide row inset when Clients was approved (Today doc 12.3). It is the source of truth for every value, look and motion. Where a doc and the file disagree, the file wins.
- [`auth/design.md`](auth/design.md): the auth screens (sign in, create account, forgot password, the hand-off into Today), and [`auth/prototype.html`](auth/prototype.html), the approved prototype, a byte-for-byte copy that wins over the doc in the same way.
- [`clients/design.md`](clients/design.md): the Clients roster, and [`clients/prototype.html`](clients/prototype.html), the approved prototype, a byte-for-byte copy that wins over the doc in the same way.
- [`client-page/design.md`](client-page/design.md): the client page (header, Overview, Progress, Plan; Progress replaces Journey and History under O402, and the doc now describes [`../screens/client-page-v2.html`](../screens/client-page-v2.html)), and [`client-page/prototype.html`](client-page/prototype.html), the approved v3 prototype (O206), a byte-for-byte copy that wins over the doc in the same way.
- [`inbox/design.md`](inbox/design.md): the Inbox and the 404 (signed in and signed out), and [`inbox/prototype.html`](inbox/prototype.html), the approved v3 prototype (O267), a byte-for-byte copy that wins over the doc in the same way.
- [`today/desktop-shell/prototype.html`](today/desktop-shell/prototype.html): the approved drawing of Today in the desktop sidebar shell (O281), a byte-for-byte copy. It is the source for the desktop shell every screen stands in from 1024 px (shared 9.33) and for Today's desktop layout (Today doc 2.5); read it with its switches at Header 48/52 and Wide window "leave sky" (O282, O283).
- [`account/design.md`](account/design.md): Account (who is signed in with the coach's photo, units, this device, the meal planner link, security with the change-password form, about), and [`account/prototype.html`](account/prototype.html), the approved v2 prototype (O278), a byte-for-byte copy that wins over the doc in the same way. Its photo upload and password route are owed API work.
- [`tools/design.md`](tools/design.md): Tools (the TDEE, BMI and macro split calculators, the results pane that pins, the guides behind a help button), and [`tools/prototype.html`](tools/prototype.html), the approved v2 prototype (O288), a byte-for-byte copy that wins over the doc in the same way once its "Guides" switch is set to B (O287); option A in the file is not the design. Every number is `packages/core`'s, and the guide's words are the shipped guide's (Tools doc 5.12).
- [`check-in/design.md`](check-in/design.md): the check-in (the form, the verdict in place, the finished check-in, Edit inputs, the batch from Today), and [`check-in/prototype.html`](check-in/prototype.html), the approved v2 prototype (O298), a byte-for-byte copy that wins over the doc in the same way; its "Review step before saving" switch stays off (that older sheet is not the design). The confirmation before saving (ruled 2026-12-24, check-in doc 5.11.1) is drawn in [`check-in/confirm/prototype.html`](check-in/confirm/prototype.html), prototype v3, which wins for the confirmation only. Every energy and macro figure, the verdict and its reasons are the server's, printed as sent; photos are out; three API changes are owed (check-in doc, rules 2 to 4).
- [`plan/design.md`](plan/design.md): the Plan screen, the plan editor (one day of meals with one to three options each, the option sheet with its amount stepper, Review and publish, the versions and their panel), and [`plan/prototype.html`](plan/prototype.html), the approved v3 prototype (O315), a byte-for-byte copy that wins over the doc in the same way. Every nutrition number comes from `packages/core`; the parts marked "phase 2" wait on ADR-0024 and are not the build.
- [`intake/design.md`](intake/design.md): the new client intake (five steps turned one at a time, with "the working", the calculation behind the daily target shown line by line, beside the form; the review and the signature; drafts and their Continue row on Clients), and [`intake/prototype.html`](intake/prototype.html), the approved prototype (O426, with O432 to O441), a byte-for-byte copy that wins over the doc in the same way. Every nutrition number comes from `packages/core`; nothing needs a new table or column.
- [`task-sheets/design.md`](task-sheets/design.md): the weigh-in and vitals, goal and dietary forms (a panel on the right over the client page on desktop, a full page on a phone), and [`task-sheets/prototype.html`](task-sheets/prototype.html), the approved prototype (O479), a byte-for-byte copy that wins over the doc in the same way. The body fat line is an estimate `packages/core` works out (O481).
- [`calendar/prototype.html`](calendar/prototype.html): the approved calendar panel that every date field opens (O452 to O455), a byte-for-byte copy; its values are shared 9.58.
- [`app-icon/design.md`](app-icon/design.md): the app icon and the first-visit splash (a yoga mat, a bottle, dumbbells and a phone that tracks, as Glass Deck glass on the sky), and [`app-icon/prototype.html`](app-icon/prototype.html), the approved file, a byte-for-byte copy. Its second option, "A2. Teal mat", is the design. No image files are exported yet.
- [`auth/google/prototype.html`](auth/google/prototype.html): the approved file for the Google button, "Is this you?", the new person from Google, "Remember my email" and "Not you?", a byte-for-byte copy. Its words and values are in [`auth/design.md`](auth/design.md) (5.9 to 5.11, section 6, 7.11).
- [`account/connected-accounts/prototype.html`](account/connected-accounts/prototype.html): the approved file for Account's "Connected accounts" well and its sheets, a byte-for-byte copy. Its words and values are in [`account/design.md`](account/design.md) (5.18a, 5.19a, 5.19b).
- [`intake/back-button/prototype.html`](intake/back-button/prototype.html): the drawing of New client's Back button (its point 5), a byte-for-byte copy. It also draws the four points ruled as O549 to O552. The words are in [`intake/design.md`](intake/design.md) (5.1).
- [`shared/toast-search/prototype.html`](shared/toast-search/prototype.html): the approved file for the toast (look C) and the search window, a byte-for-byte copy. Their values are shared 9.59 and 9.60. Where a later ruling changed a value (O610, O612, O619), the shared doc wins over this file.
- [`shared/request-fails/prototype.html`](shared/request-fails/prototype.html): the approved file for a failed request (ruled 2026-12-24 and 2026-12-25), a byte-for-byte copy with its "Look" switch at "Proposed". It draws the failure line in a dialog and in a sheet, the toast that stays, the mark on a part and the offline pill; the pages behind them are stand-ins. Their values are shared 9.61.
- [`shared/status-toast/prototype.html`](shared/status-toast/prototype.html): the approved file for the status toast (owner, 2026-12-25, O769): old data and no connection, said by a toast that stays and can be closed. Its four screens (`today/`, `clients/`, `plan/`, `intake/` beside it) are copies of those screens' approved files with the toast put in; they are stand-ins for the place, not new designs of the screens. Its values are shared 9.62 and 9.59. Four pictures are in [`shared/status-toast/pictures/`](shared/status-toast/pictures/).
- [`shared/request-fails/prototype-narrow.html`](shared/request-fails/prototype-narrow.html): the approved file for the mark on a narrow part (ruled 2026-12-25), a byte-for-byte copy. Its parts are stand-ins. Its values are shared 9.61.

Building a screen from these docs: section 7. Writing a new screen's doc: section 8.

Quotes below are the owner's own words, exactly as he typed or picked them, in quotation marks. Anything outside quotation marks is a paraphrase and says so.

## 1. His instructions and intention

When he locked Today he wrote:

> "this looks good. lets lock this. i want you to save my instructions, my intention, how i flagged the issues, what design sense i liked etc. and save it in your memory and also write it into a design doc in the repo.
> then move to other screens starting from the login, signup etc., then clients, and other all screens one by one, design and get my approval then move to next screen. on each approval save that screens design.md into the repo design docs folders under revamp. for any shared/global components keep one design.md for that. respective design.md should contain all the info that agents will need to implement this design pixel perfectly, including motion/animations."

Why a new language at all. Of the shipped Today (ruling O177):

> "i have reviewed the Today page redesign and i didnt like it at all. looks to be ai slop. not a modern stylish with animations and smooth motion etc. i was expecting. the ui isnt clean as well."

Paraphrase of what he is after, from those words and the rounds that followed: a modern, stylish screen with real animation and smooth motion, and a clean UI.

## 2. What he liked and what he rejected

Liked (paraphrase, from the main session's record of the rounds): the layout and card motion of the round-2 "Deck" prototype, and the UI of the round-2 "Glass" prototype. Glass Deck is the two together: Deck's one-client-at-a-time card stack, thrown and turned, with Glass's material, its milk and smoked glass, its sliding-thumb tabs, its floating dock and its living sky.

Rejected, in his words:

- Of the round-2 "Editorial" prototype: "i hate... the Sheet design".
- Of the round-2 "Board" prototype: "too much happening on the screen. too many cards with too many numbers. not a clean design at all".
- Of the shipped Today: the verdict above.

His six picks on the prototype (ruling O181), each the label he chose:

- Big numbers in the week ring: "Shrink the digits".
- The avatar row on a phone with many clients: "Show the next few, then a count (Recommended)".
- The desktop ring on an empty filter: "Hide the ring on an empty filter".
- The day cleared: "Ring becomes the hero (Recommended)".
- The card flip on desktop: "No flip on desktop (Recommended)".
- The detail panel: "Recessed glass sections (Recommended)".

## 3. How he flags issues, and what that asks of a designer

Paraphrase, from the main session's record of how he reviewed the rounds:

- **He judges moving prototypes in the hand, not stills or words.** Motion approved only as text did not survive contact with the build. Give him something that moves, at real size, on a phone and at desktop width.
- **He tests the edges himself:** the empty filter, the day cleared, many clients, turning a card and turning it back. A state that breaks or looks unfinished there is a fault, so design and check those states before he does.
- **Duplicates are faults.** Each fact is said once on a screen. Two copies of the same number, label or element read as clutter.
- **Clutter is a fault.** Too many cards, numbers or colours at once is what he rejected most often.
- **An empty state that looks left over is a fault.** A filter with nothing in it is a quiet, centred note with one way back, not a slab or a celebration.
- **Text reads in natural order.** The ring first, then "of N this week"; the kind, then the name, then the reason, then the figure.
- **Controls stay quiet so content has room.** On a phone the filter bar and the action row were made shorter so the card could grow.

## 4. The hard rules

- **Only what the database can back** (ruling O178). In his words: "need to get rid of ui elements that cannot be implemented currently. keep any ui element that can be implemented using the data in the backend/db (updating apis or adding new apis is fine), but completely new feature including db changes on the backend is not acceptable." So: no snooze, no client photos, no element that needs a new table or column.
- **One coach for now** (ruling O179). In his words: "since for now its going to be only for single coach, you can skip it out for now". Designs draw no Mine / All coaches switch.
- **The same look on web, iPhone and Android.** Layout and type match to the pixel on each platform; motion matches the prototype's values and recorded clips of it; glass is judged by eye per platform, because each platform blurs differently. Android below 12 gets solid surfaces.
- **Every value from the prototype.** A design doc gives the prototype's own values (px, hex, ms, curves, spring stiffness and damping) and their React Native equivalents. Where the prototype gives none, the doc says "not specified in the prototype" and lists it as open. Nothing is estimated from a screenshot.

## 5. The process from here

1. **One screen at a time.** A designer builds a prototype of the next screen in this language, following the approved Today screen. He reviews it himself; no reviewer agent for a mock (ruling O186). On his approval the screen gets its own `design.md` in a folder here, with its prototype beside it.
2. **Shared parts in one place.** Anything a second screen reuses goes into [`shared/design.md`](shared/design.md) when that screen is approved.
3. **All screens designed before any is built** (ruling O184, which replaces the build order of O149). "Design all screens first, then build (Recommended)".
4. **The device spike after the set is designed** (rulings O180, O185): the glass card, the stack, the throw and the flip on a real iPhone and a mid-range Android. "Mock first, spike after"; "After all screens are designed".
5. **Order:** login and signup first, then Clients, then the rest (ruling O182).
6. **Models** (rulings O186, O211): design agents on Fable 5.2 at medium effort; docs on Opus; screen builds on Opus; shared parts, API changes and reviewers on Sonnet.

## 6. Screens

The ids match [`../screens/`](../screens/README.md). Each screen's spec there stays the record of its data, routes and owned paths; its `design.md` here wins where the two disagree.

| Id  | Screen                                  | Design state                                                   | Design doc                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| --- | --------------------------------------- | -------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| S01 | Auth: login, signup, forgot password    | approved 2026-12-05                                            | [`auth/design.md`](auth/design.md), [`auth/prototype.html`](auth/prototype.html)                                                                                                                                                                                                                                                                                                                                                                                                                         |
| S02 | Today queue                             | locked 2026-12-05; desktop shell approved 2026-12-09/10 (O281) | [`today/design.md`](today/design.md), [`today/desktop-shell/prototype.html`](today/desktop-shell/prototype.html) (the sidebar shell, Today doc 2.5)                                                                                                                                                                                                                                                                                                                                                      |
| S03 | Clients roster                          | approved 2026-12-05                                            | [`clients/design.md`](clients/design.md), [`clients/prototype.html`](clients/prototype.html)                                                                                                                                                                                                                                                                                                                                                                                                             |
| S04 | Client page (the client hub)            | approved 2026-12-06 (O206)                                     | [`client-page/design.md`](client-page/design.md), [`client-page/prototype.html`](client-page/prototype.html): the client page. v3 was approved with Overview, Journey, Plan and History; O402 and O403 (2026-12-18) make the sections Overview, Progress and Plan, drawn in [`../screens/client-page-v2.html`](../screens/client-page-v2.html), which the doc now describes                                                                                                                              |
| S05 | Progress (Journey and History merged)   | mock approved pending his final look (O402, O403, 2026-12-18)  | A section of the client page, not a screen of its own (O402, "B: replace"): [`client-page/design.md`](client-page/design.md) 5.8, 5.10 and 7.11, written from [`../screens/client-page-v2.html`](../screens/client-page-v2.html)                                                                                                                                                                                                                                                                         |
| S06 | Plan tab, plan editor, Review & publish | approved 2026-12-09 (O315)                                     | [`plan/design.md`](plan/design.md), [`plan/prototype.html`](plan/prototype.html): the plan editor and Review and publish; the Plan section of the client page stays in [`client-page/design.md`](client-page/design.md) 5.9; v5 (option tabs, the PDF in More, the side column from 1024) approved 2026-12-19 (O416, compact tabs) in [`../screens/plan-v5.html`](../screens/plan-v5.html) (O415, design 17); v4 ([`../screens/plan-v4.html`](../screens/plan-v4.html), O412) superseded before approval |
| S07 | Check-in workspace, verdict, detail     | approved 2026-12-10 (O295 to O298)                             | [`check-in/design.md`](check-in/design.md), [`check-in/prototype.html`](check-in/prototype.html): one page, the form then the verdict in place; the action bar always in view (O296); photos left out (O295)                                                                                                                                                                                                                                                                                             |
| S08 | New client intake                       | approved 2026-12-20 (O426, O432 to O441)                       | [`intake/design.md`](intake/design.md), [`intake/prototype.html`](intake/prototype.html): direction F, "the working, shown": five steps, the calculation line by line as the companion, each line a way back to its step; date of birth required in step 1 (O432, which keeps O207 item 5's place for it); the Goal part reused (shared 9.42, O284); not built                                                                                                                                           |
| S09 | Task sheets: vitals, goal, dietary      | approved 2026-12-23 (O479 to O482)                             | [`task-sheets/design.md`](task-sheets/design.md), [`task-sheets/prototype.html`](task-sheets/prototype.html): direction B, a panel on the right over the client page on desktop, a full page on a phone; body fat is an estimate (O481); not built                                                                                                                                                                                                                                                       |
| S10 | Tools and Guides                        | approved 2026-12-09/10 (O284 to O289)                          | [`tools/design.md`](tools/design.md), [`tools/prototype.html`](tools/prototype.html) ("Guides" switch at B): the three calculators, the result pinned at the top on the phone, the guides in a panel; the two guide screens are not designed                                                                                                                                                                                                                                                             |
| S11 | Account                                 | approved 2026-12-09 (O271, O278)                               | [`account/design.md`](account/design.md), [`account/prototype.html`](account/prototype.html): the photo and its upload, units, this device, the change-password form and sign-out                                                                                                                                                                                                                                                                                                                        |
| S12 | Inbox and 404                           | approved 2026-12-09 (O257, O261, O267)                         | [`inbox/design.md`](inbox/design.md), [`inbox/prototype.html`](inbox/prototype.html): the Inbox, the five-item dock and its count, and the 404 signed in and signed out                                                                                                                                                                                                                                                                                                                                  |

Shared parts: [`shared/design.md`](shared/design.md), started with Today; auth added the form parts; Clients added the app-wide spacing rules and the list, search, chart, scrubber and open-client parts; the client page added the pinned bar, the section control in a pane, the next-steps stack, the menu, the rich text field and the chart's time axis, goal line and range control; the Inbox added the five-item dock and its count, the filter plate without a search well, the notice row with its unread mark and swipe, and the offline pill; Account added the photo button, the position step and the link row in a well; Tools added the results pane that pins, the labelled slider, the unit in a field's label row, one error line for a group of wells, the BMI band scale, its macro bar, the accordion, the help button and the Goal part (9.34 to 9.42); the date field's calendar panel was approved on its own prototype (9.58, O452); the check-in added the scroller that reaches into the gutters, the action bar, the adherence stops, the multi-line well, the verdict plate, the pace bars, the mini trend, the alert and note wells and the back pill (9.43 to 9.51); Today in the sidebar shell added the desktop shell for every screen (9.33, O281); section 4.1 says how the glass is tuned (O196).

Build: [`build.md`](build.md) is how the build starts: Today and the shared parts it needs first, from what is on `main` (O202 to O204), on the machine the owner chose (O213), with old and new designs side by side until each screen moves (O210) and each screen pull request working on web, iPhone and Android (O212). Each later screen is built only after its `design.md` is on `main`. The build agent owns one file, `build-log.md` (doc gaps, contradictions and native values it tested); the design lane does not edit it and folds its entries back into these docs. [`trial-build.md`](trial-build.md), the earlier one-pass trial (O199), is superseded by `build.md`.

## 7. How to build from these docs

**Reading order.** This README; then [`shared/design.md`](shared/design.md) in full, since every screen doc names its parts and does not repeat them; then the screen's own `design.md`; then the screen's `prototype.html` only to settle a disagreement or to watch a motion. The prototypes are in the repo next to their docs, so one can always be opened, but the docs aim to need them only for a disagreement.

**The prototype wins.** Where a doc and its prototype disagree, the file wins, and the doc is fixed in a docs pull request.

**How a value is named.**

- Colours, glass tints, shadows and durations by their token name (`ink-2`, `g1`, `shadow-near`, `t-move`), with both themes' values in the shared tables. A raw value appears only where the file writes a raw value.
- Read from the file: the value as the CSS or script writes it, with no qualifier.
- "Computed": worked out from the file's own CSS or script (a spring's settle time, a curve's overshoot, a segment's share of a keyframe animation, a scaled stroke).
- "Measured": read from the file's layout in a browser at the stated size, with the fonts loaded.
- "(proposed default, O200; no approved file draws it)": the owner ruled the 44 open decisions on 2026-12-05 (O200; the light and dark switch on the auth screens is O201), mostly as a design agent's proposed defaults. A value with this marker is that proposal: ruled, so build it, but drawn by no approved prototype, so a later prototype round may confirm or change it. The wording is the same everywhere. "Open check" marks a fact the proposal rests on that nobody has verified yet.
- "Not specified in the prototype": the file has no value; the point is listed in that doc's open points and waits for the owner or a designer. Never fill it with an estimate.

**React Native.** Each screen doc ends with "React Native equivalents, in one place"; the shared doc gives each part's equivalent beside it (springs in section 10.1, keyframe timing in 10.10). Equivalents come from the designers' notes where the file agrees with them; where a note does not match the file (the card spring, shared 10.1), the doc says so and gives the file's motion. Platform questions the files cannot answer (blur intensity, shadows, fonts, text metrics, focus rings, the soft keyboard) are the native-platform open points in the shared doc (18 to 33).

## 8. What every screen's design.md must state

A checklist for the doc written when a screen is approved, taken from an implementer's audit of the first three docs. For each part and each moment, as it applies:

- **Colour** in both themes, by token; **size**; **spacing**; **radius**; **shadow**; **blur**; **type**, with its **line height** and tracking.
- **Every breakpoint** the file draws: phone, 1024 to 1279, 1280 and up, under 360 and 400 where the file changes something, with measured boxes at the design sizes (390x844, 1440x1000, and 1100x760 for the compact desktop).
- **Every state**: populated, loading, empty, error, offline, long names, large numbers, and each state the screen adds, with its words. Loading, empty and error states are required by the definition of done; where the file has none, say so.
- **Motion, moment by moment**: the transition order, each **duration**, **easing or spring**, **delay** and **stagger**, the from-state of every arrival and the end of every exit, and what an interruption does. Name the default curve where none is given (shared 10.2) and whether a keyframe curve applies per segment or to the whole animation (shared 10.10).
- **Gesture rules and thresholds**: distances, speeds, what commits and what snaps back.
- **Z-order**, **focus order**, focus ring offsets, names and announcements.
- **Reduced motion**, for every moment.
- **Platform differences**: what changes on iOS, Android and the web, or "not specified in the prototype".
- **Data fields**: which API field feeds each element, and what the API must change.
- **Assets**: icon path data and any image or generated texture written into the doc, so a builder needs no file.
- **No value stated twice.** A shared part's values live in [`shared/design.md`](shared/design.md); the screen doc points to them. Where two screens' files truly differ, say so with both values and do not choose.
- **Owner-pending items as open points.** Every value the file does not give is "not specified in the prototype" in the text and a numbered open point at the end.
- **A truth check before the pull request:** compare a sample of the doc's values (colours in both themes, sizes, spacing, radii, shadows, type, durations, easings, springs, delays, thresholds, state rules) with the file, line by line, and fix every mismatch.
- **The prototype copied twice** (ruling O197): approving a screen writes two byte-for-byte copies of its prototype, `design/<screen>/prototype.html` beside its doc and `screens/<screen>.html`.
