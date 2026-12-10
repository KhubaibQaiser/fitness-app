# S07: Check-in workspace, verdict and detail

**Design:** the approved Glass Deck design is [`../design/check-in/design.md`](../design/check-in/design.md) (prototype v2, O295 to O298). It wins where this spec disagrees (design README section 6): the verdict's sentence is split into the state in words above the plate and the instruction as its title; on desktop the form is on the left and the last check-in on the right, in the sidebar shell (O281); the check-in is a pushed page on the web, not a sheet; on the phone the dock is hidden while the form is open and an action bar takes its place (O295); photos are left out (O295); there is no review step (O298). Every energy and macro figure, the verdict, its reason numbers and the client message are the server's, printed as sent. Three API changes are owed and not built (design doc, rule 3). The routes, owned paths, batch rules, where Done goes, tests and screenshots below stay the record.

- **Routes:** web `apps/web/app/(coach)/clients/[clientId]/check-in/page.tsx` and `.../check-ins/[checkInId]/page.tsx`; native equivalents (form sheet, medium detent, from F10).
- **Owned paths:** `packages/app/src/features/check-in/**` (including `detail.tsx` and `adherence.ts`) and the two route files.
- **Depends on:** F10; F9 (mini trend); F7.8 (validation and structured reasons).
- **Evidence:** critique 18–19, top-10 #3, bugs 3, 7, 8, 22 and 23, §5.2; A8, A10; `motion.md` §5.6.

## Goal

The weekly action. One clear capture of the week, a verdict in plain words, the next action as a button, and a fast path through a busy Monday.

## Workspace

1. **Context** (left on desktop; a collapsed summary at the top on phone):
   - Last check-in: date, weight, adherence in words, notes.
   - A mini weight trend.
   - Current targets.
2. **Inputs:**
   - **Weight:** in the coach's unit (bug 7), with the last value shown and a live change ("−0.6 kg in 7 days"). Required (rulings O9).
   - **Adherence:** a 5-step control in words: Off plan · A few days · About half · Most days · Every day. Required; it maps to the engine's 1–5 (A8).
   - **Notes:** optional.
3. **Primary: Get verdict.** Weight and adherence are both required (rulings O9), in the form and at the server (bug 22). A missing one shows an inline error on its field, and the button stays enabled.

## Verdict

1. **In place.** The verdict renders where the form was, and the URL becomes `/check-ins/<id>` (replace), so refresh and share keep it (bug 23).
2. **Per type:**

   | Verdict                           | Title                                                                   | Primary action                  | Other                                                                                                |
   | --------------------------------- | ----------------------------------------------------------------------- | ------------------------------- | ---------------------------------------------------------------------------------------------------- |
   | HOLD                              | "On track. Keep the current plan."                                      | **Done** (or **Next client →**) |                                                                                                      |
   | ADJUST_TARGETS                    | "Adjustment recommended: −150 kcal/day."                                | **Apply and draft plan v3**     | The reason as a sentence; actual against expected kg/week as a small visual; Keep current plan       |
   | ADHERENCE_FOCUS, PLATEAU_PROTOCOL | A plain recommendation                                                  |                                 | A suggested WhatsApp message, prefilled; **Copy message** and **Open WhatsApp** (the coach sends it) |
   | REFER_REVIEW                      | Danger tone                                                             | none: apply is not offered      | Physician guidance; logged                                                                           |
   | INSUFFICIENT_DATA                 | "Not enough weigh-ins yet: need 4 over 10 days, you have 3 over 1 day." | **Log vitals**                  |                                                                                                      |

   Reasons come from F7.8's structured fields (bug 8). No raw type badge, and no confidence percentage.

3. **Apply.**
   - A short diff ("−150 kcal: rice 180 g → 140 g on 7 days").
   - Then the new draft in the S06 editor.
4. **Batch** (A10):
   - With a `next` list from Today, Done becomes "Next: Hafsa Yaseen (105 d overdue) →" with "2 of 5 done".
   - The transition shifts laterally (`shift`).
   - The list is parsed and validated here (screens README hand-offs).
5. **Where Done goes** (O162, #293). When the check-in was started from Today (`from=today`, screens README hand-offs), Done and the footer's Cancel return the coach to Today (O162; Cancel by the coordinator's reading), and on native so does the header's Close (O169, #307; not seen on Android). On web Close is the browser's back, which returns there when Today is the previous page. Otherwise Done goes to the client's page on web, and on native back to where the check-in was opened, with the client's page as the fallback.

## Detail (a past check-in)

1. **Read view by default:**
   - The verdict card: title, reasons as sentences, and the action taken ("Held", or "Applied −150 kcal → plan v3").
   - Inputs as a definition list: weight with change, adherence in words, notes or "No notes".
   - Previous and next arrows.
2. **Edit inputs** (secondary) switches to edit mode with the warning: "Re-running replaces this verdict. The plan isn't changed unless you apply again."

## States

Empty form; validation errors; getting verdict; each verdict type; applying; apply failed; batch progress; batch finished; detail read; detail edit; loading; error.

## Motion and haptics

- The verdict reveal (`reveal`, `slow`, `emphasized`).
- Native haptics: `success` on HOLD, `attention` on REFER_REVIEW, and none on the other verdicts (`motion.md` §3.6).

## Mock

Workspace desktop and phone, each verdict, batch, detail read and edit; light and dark; iOS form sheet.

## Done when

- The global conditions hold.
- Tests:
  - Adherence words map to and from 1–5 for every value.
  - Validation, client and server.
  - Each verdict renders its title and actions.
  - The URL is replaced after submit, and a reload shows the verdict.
  - Batch next and progress, including an invalid id.
  - Detail opens read-only; edit shows the warning.
- Screenshots of every verdict on web and iOS.
