# S09: weigh-in and vitals, goal and dietary forms

**Approved 2026-12-23: [`prototype.html`](prototype.html)**, direction B after three rounds: on desktop the form opens in a panel on the right, 480 wide (372 from 1024 to 1279), over the client page; on a phone it is a full page. It is a byte-for-byte copy of `b/prototype.html`. The three directions first drawn are kept below for the record. The `design.md` is not written yet.

## The three directions first drawn

Moving prototypes for the three client forms (`/clients/[id]/vitals/new`, `goal/new`, `dietary`), drawn for the owner to pick one. Nothing here is the design until he approves a direction; then the chosen file becomes `prototype.html` in this folder with its `design.md`.

| Direction | File                                   | The idea                                                                                                                         |
| --------- | -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| A         | [`a/prototype.html`](a/prototype.html) | **Beside.** The form on the left, what the save changes on the right (pinned at the top on a phone).                             |
| B         | [`b/prototype.html`](b/prototype.html) | **On the page.** The form opens in a panel over the client page; the save lands on the page behind it.                           |
| C         | [`c/prototype.html`](c/prototype.html) | **The record.** One column of what is on file; a changed row shows the new value and what it was; the button counts the changes. |

**Round 2 (2026-12-23): the owner chose B.** `b/prototype.html` is revised: on a phone the form is a full page with the action bar, and the panel is desktop only (480 wide, with a 440 switch to compare); body fat is no longer typed but estimated from height and waist, read-only; the check-in's "Body measurements" section is drawn with the same line as an extra panel. A and C are kept as first drawn, for the record.

## Viewing

Open a file in a browser. No server and no build. Each file is self-contained; the two fonts load from Google Fonts.

- Sizes to judge at: 390 × 844 and 1440 × 1000. The layout changes at 1024.
- The `proto` tab on the right edge holds every state: the three forms, fill, save, a failed save, leaving with changes, loading, can't load; for vitals a back-dated reading, pounds and inches, the first ever reading, no estimate, the check-in's extra panel, the panel's width and a phone keyboard (B only); for the goal each goal, below the floor, beyond the pace, a refused save, no date of birth, medical flags, no goal yet; for dietary nothing on file, a milk allergy that sends the plan to review, no published plan, the food search. Also theme, slow motion and reduced motion.
- `?theme=dark` and `?form=goal` (or `diet`) in the address open that theme and form.
- The `glass` tab is the glass tuner every prototype carries. It is not part of the design.

## What is real and what stands in

- The demo client is the intake prototype's: Sara Ahmed, 165 cm, 78 kg, born 12 Mar 1994. Every energy figure, weekly change, warning and protein target is the fixture the approved intake prototype printed from the shipped code (`buildGoalPreview`, `buildPaceControlView`, `computeTargets`), copied unchanged. The page computes only the goal date, with the shipped arithmetic.
- The weigh-ins, the last readings and the two plan foods that carry milk are made-up rows standing in for `GET /v1/clients/{id}/vitals` and `POST /v1/clients/{id}/dietary-profile/preview`.
- In A and C the client page behind the forms is a stand-in with three parts. In B (round 3) it is the client page prototype itself, `docs/revamp/screens/client-page-v3.html`, embedded whole: the forms open from its own menu rows and Edit links, and a save is written into its data and drawn by its own code. Two lines of wiring are added to the embedded copy (its address write is switched off, because it cannot run inside a frame, and `refresh` is added to its test hook), and five detail rows it works out from the client's number are rewritten after it draws them (waist, body fat, age, height, sex).
- "Change" on the start weight opens the field, but the figures stay those of 78 kg: the fixture has one body.
- The shared CSS and script (tokens, sky, glass, fields, chips, the segmented control, the slider, the Goal part, the action bar, the sheet, the confirm dialog, the toast, the calendar) are copied from the approved intake and calendar prototypes.
