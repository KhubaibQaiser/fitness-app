# S09: vitals, goal and dietary forms. Three directions, not approved

Moving prototypes for the three client forms (`/clients/[id]/vitals/new`, `goal/new`, `dietary`), drawn for the owner to pick one. Nothing here is the design until he approves a direction; then the chosen file becomes `prototype.html` in this folder with its `design.md`.

| Direction | File                                   | The idea                                                                                                                         |
| --------- | -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| A         | [`a/prototype.html`](a/prototype.html) | **Beside.** The form on the left, what the save changes on the right (pinned at the top on a phone).                             |
| B         | [`b/prototype.html`](b/prototype.html) | **On the page.** The form opens in a panel over the client page; the save lands on the page behind it.                           |
| C         | [`c/prototype.html`](c/prototype.html) | **The record.** One column of what is on file; a changed row shows the new value and what it was; the button counts the changes. |

## Viewing

Open a file in a browser. No server and no build. Each file is self-contained; the two fonts load from Google Fonts.

- Sizes to judge at: 390 × 844 and 1440 × 1000. The layout changes at 1024.
- The `proto` tab on the right edge holds every state: the three forms, fill, save, a failed save, leaving with changes, loading, can't load; for vitals a back-dated reading, pounds and inches, the first ever reading; for the goal each goal, below the floor, beyond the pace, a refused save, no date of birth, medical flags, no goal yet; for dietary nothing on file, a milk allergy that sends the plan to review, no published plan, the food search. Also theme, slow motion and reduced motion.
- `?theme=dark` and `?form=goal` (or `diet`) in the address open that theme and form.
- The `glass` tab is the glass tuner every prototype carries. It is not part of the design.

## What is real and what stands in

- The demo client is the intake prototype's: Sara Ahmed, 165 cm, 78 kg, born 12 Mar 1994. Every energy figure, weekly change, warning and protein target is the fixture the approved intake prototype printed from the shipped code (`buildGoalPreview`, `buildPaceControlView`, `computeTargets`), copied unchanged. The page computes only the goal date, with the shipped arithmetic.
- The weigh-ins, the last readings and the two plan foods that carry milk are made-up rows standing in for `GET /v1/clients/{id}/vitals` and `POST /v1/clients/{id}/dietary-profile/preview`.
- The client page behind the forms is a stand-in with three parts, so a save has somewhere to land. It is not the approved client page.
- "Change" on the start weight opens the field, but the figures stay those of 78 kg: the fixture has one body.
- The shared CSS and script (tokens, sky, glass, fields, chips, the segmented control, the slider, the Goal part, the action bar, the sheet, the confirm dialog, the toast, the calendar) are copied from the approved intake and calendar prototypes.
