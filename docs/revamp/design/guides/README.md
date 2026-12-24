# S10 guides and the meal naming instructions

**Approved 2026-12-23.** The guides: [`prototype.html`](prototype.html) with [`design.md`](design.md), direction 2, "One example, followed through" (O493). The meal naming instructions: [`../meal-instructions/prototype.html`](../meal-instructions/prototype.html) with [`../meal-instructions/design.md`](../meal-instructions/design.md), direction 2, "One field" (O494). Each approved file is a byte-for-byte copy of its `2/prototype.html`. The page name and "No changes to save" are kept as drawn (O495). The words of both guides are corrected to what the app does (O511, O526, O535, O542).

The numbered folders are kept for the record. **`1/` in each folder was not picked and is not the design.**

| Screen                   | Direction                              | File                                                                             | Outcome    |
| ------------------------ | -------------------------------------- | -------------------------------------------------------------------------------- | ---------- |
| Guides (both, as a pair) | 1. The article and its contents        | [`1/prototype.html`](1/prototype.html)                                           | Not picked |
| Guides (both, as a pair) | 2. One example, followed through       | [`2/prototype.html`](2/prototype.html)                                           | Approved   |
| Meal naming instructions | 1. Write and preview                   | [`../meal-instructions/1/prototype.html`](../meal-instructions/1/prototype.html) | Not picked |
| Meal naming instructions | 2. One field that shows the formatting | [`../meal-instructions/2/prototype.html`](../meal-instructions/2/prototype.html) | Approved   |

Each file is self-contained. Open it in a browser; the dashed "proto" tab holds the states. `?theme=dark` opens dark, `?g=meals` opens the meals guide, `?at=entry` opens where the screen is reached from, and a guide opens on a section from its anchor (`1/prototype.html#goal`).

## What is the same in every file

- **The real pages are in it.** The guides open from the approved Tools prototype (`design/tools/prototype.html`, its guides panel, O287 to O289), and the instructions from the approved Account prototype (`design/account/prototype.html`, its "Meal naming instructions" row). Each is embedded whole and unchanged; only its two link rows are caught so they open the new screen in place of its stand-in. Back returns there, with focus on the control that opened it.
- **The parts are the approved ones**, copied from the intake prototype's CSS and script: the shell, the pane, wells, rows, the link row, the banner, the note, the alert, the confirm dialog, the toast, the action bar and its button, the save chip, the skeleton, the empty note. The rich text field is the client page's. The proportional bar and its swatches are Tools' macro bar.
- **No new table or column.** The instructions use `GET` and `PUT /v1/me/meal-instructions` as they are (text, version, the numbers warning, whether the wording changed). The guides read the public config for a workspace's own paces, as today.

## The guides

Every figure and rule is the shipped guide's (`packages/app/src/features/nutrition-criteria/`, `meal-composition/`) and `packages/core/src/nutrition`. The words are the shipped ones with the developer phrasing taken out ("Layer 1", "clamp", "allowlist", "from the live solver"), as the S10 spec asks.

- One scrolling article per guide in place of the five and six tabs, about 70 characters wide.
- **Anchors.** Targets: `vitals`, `bmr`, `tdee`, `goal`, `macros` (the five step keys the Tools panel already uses) and `safety`. Meals: `overview`, `breakfast`, `lunch`, `dinner`, `snacks`, `prep` (the old tab names).
- **Direction 1** puts a contents list beside the article on desktop (it follows the scroll) and pins it as one line at the top on a phone, opening to the list. The meals guide draws the three day templates as labelled bars.
- **Direction 2** puts one example client there in place of the plain list: a woman, 32, 165 cm, 78 kg, light activity, standard pace. Each step shows its own line of working and the running figure, and the goal can be switched. The meals guide has a 3, 4 or 5 meals switch that redraws the day's bar and the snack rule. The example's figures are the ones the shipped preview returned for that body (the intake prototype's fixture); the file computes none.
- States drawn: the workspace's paces loading, failing to load (the paces are withheld, with "Try again"; the rest of the guide reads on), and a workspace that sets its own weekly paces.

## The meal naming instructions

On `main`, Save works while the saved text is still loading, which can replace a coach's text with nothing. Both directions never draw Save, or the field, until the text has loaded; pull request 611 loads the page the same way (a skeleton, then the form) and its "newer saved version" notice is drawn with its words.

- States drawn in both: loading, can't load, nothing saved yet, unsaved, saving, saved (with the note on when it takes effect, and the numbers warning when the server sends it), failed (the text is kept, the button reads "Try again"), a newer version saved elsewhere, the 2,000 character limit, and the leave question.
- **Direction 1** keeps the text as it is stored (the small markdown subset) with four insert buttons and a live preview: beside the field on desktop, behind a Write and Preview switch on a phone.
- **Direction 2** is one rich text field (the client page's note field) with Bold, Italic, Heading and Bulleted list, and no preview. What is saved is the same markdown subset.

## Still open

Each design doc ends with its numbered open points. The largest: the instructions field's stored form needs a server change the owner approves first (`../meal-instructions/design.md`, open point 1).
