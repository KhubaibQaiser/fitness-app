# Glass Deck: design direction

The design language of the UI revamp from 2026-12-05 on. The owner locked it on the Today screen after five prototype rounds (ruling O182). Every later screen is designed in it. [ADR-0022](../../adr/0022-glass-deck-design-language.md) (accepted, O189) records what it replaces in ADR-0019 and ADR-0020.

- [`shared/design.md`](shared/design.md): every shared part (colour, the sky, glass, type, spacing, radii, icons, controls, the dock, the sheet, the motion system, breakpoints, accessibility).
- [`today/design.md`](today/design.md): the Today screen.
- [`today/prototype.html`](today/prototype.html): the locked prototype, a byte-for-byte copy, with the one value changed for the app-wide row inset when Clients was approved (Today doc 12.3). It is the source of truth for every value, look and motion. Where a doc and the file disagree, the file wins.
- [`auth/design.md`](auth/design.md): the auth screens (sign in, create account, forgot password, the hand-off into Today), and [`auth/prototype.html`](auth/prototype.html), the approved prototype, a byte-for-byte copy that wins over the doc in the same way.
- [`clients/design.md`](clients/design.md): the Clients roster, and [`clients/prototype.html`](clients/prototype.html), the approved prototype, a byte-for-byte copy that wins over the doc in the same way.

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
6. **Models** (ruling O186): design agents on Fable 5.2 at medium effort; docs and builds on Opus.

## 6. Screens

The ids match [`../screens/`](../screens/README.md). Each screen's spec there stays the record of its data, routes and owned paths; its `design.md` here wins where the two disagree.

| Id  | Screen                                  | Design state        | Design doc                                                                                   |
| --- | --------------------------------------- | ------------------- | -------------------------------------------------------------------------------------------- |
| S01 | Auth: login, signup, forgot password    | approved 2026-12-05 | [`auth/design.md`](auth/design.md), [`auth/prototype.html`](auth/prototype.html)             |
| S02 | Today queue                             | locked 2026-12-05   | [`today/design.md`](today/design.md)                                                         |
| S03 | Clients roster                          | approved 2026-12-05 | [`clients/design.md`](clients/design.md), [`clients/prototype.html`](clients/prototype.html) |
| S04 | Client hub: Overview and Profile        | not designed        |                                                                                              |
| S05 | Progress (Journey and History merged)   | not designed        |                                                                                              |
| S06 | Plan tab, plan editor, Review & publish | not designed        |                                                                                              |
| S07 | Check-in workspace, verdict, detail     | not designed        |                                                                                              |
| S08 | New client intake                       | not designed        |                                                                                              |
| S09 | Task sheets: vitals, goal, dietary      | not designed        |                                                                                              |
| S10 | Tools and Guides                        | not designed        |                                                                                              |
| S11 | Account                                 | not designed        |                                                                                              |
| S12 | Inbox and 404                           | not designed        |                                                                                              |

Shared parts: [`shared/design.md`](shared/design.md), started with Today; auth added the form parts; Clients added the app-wide spacing rules and the list, search, chart, scrubber and open-client parts; section 4.1 says how the glass is tuned (O196).

Build: [`build.md`](build.md) is how the build starts: Today and the shared parts it needs first, on another machine, from what is on `main` (O202 to O205). Each later screen is built only after its `design.md` is on `main`. The build agent owns one file, `build-log.md` (doc gaps, contradictions and native values it tested); the design lane does not edit it and folds its entries back into these docs. [`trial-build.md`](trial-build.md), the earlier one-pass trial (O199), is superseded by `build.md`.
