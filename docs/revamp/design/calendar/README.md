# The date field's calendar panel, in Glass Deck

Not approved. `prototype.html` draws the calendar panel that the kit's date field opens, in the Glass Deck language, for the owner's approval (ruling O443: "Prototype it first (Recommended)"). The intake's date of birth is the first field to use it (intake doc, open point 1); every later date field uses the same panel. When he approves it, the panel's values go into [`../shared/design.md`](../shared/design.md) and this file is copied to `../../screens/` (O197).

## What is already ruled, and kept

The behaviour is the approved kit calendar's: one calendar the app draws itself, the same on web, iPhone and Android, with no browser date input and no system picker (O117); a bottom sheet on phones and a popover under the field on wide screens; a month view and a year list; the year list runs from the field's earliest allowed date to its latest; every day outside the allowed dates looks unavailable and cannot be picked (O118, [`../../mocks/F5/calendar.html`](../../mocks/F5/calendar.html)). It ships as `DateField` in `@gymos/ui`. For a date of birth the allowed dates are today back to 120 years (`use-dob-bounds.ts`). Monday is the first day of the week and the grid always has 42 days, as the kit's `calendar-math.ts` has it.

Only the look and the motion are new here.

## How to view

Open `prototype.html` in a browser (no server needed). Look at it at 390 x 844 and at 1440 x 1000; add `?theme=dark` for dark. The page around the field is a stand-in for the intake's first step. The demo "today" is Sunday 20 December 2026.

- Press the field (or Enter, Space or the Down arrow on it) to open the panel.
- The "proto" tab on the right edge holds every state: the field closed (empty, with a date, required and missing); the panel open on this month with nothing chosen, open on 12 Mar 1994, the month view, the year list (centred, at its end, at its start); slow motion (5x), reduced motion and the time of day.
- The "glass" tab opens at his values (opacity x0.50, blur x0.25, saturation x1.00). Neither tab is part of the design.

## The design in one page

- **The field** is the field well of every form (shared 9.11) as one button: the label and the red asterisk at the top, the chosen date under it, day first ("12 Mar 1994", O439), and a calendar icon at the end. Open or focused, it takes the well's focus look. Required and missing, it takes the well's error edge and line.
- **On the phone** the panel is the sheet (shared 9.6): the title "Date of birth" and a round Close button, then the calendar. The page dims behind it.
- **From 1024** it is a popover of top glass under the field, 340 wide, its left edge on the field's; if there is no room below it opens above. No dimming; a press outside closes it.
- **The calendar's head:** earlier, the month, the year, later. The month and the year are two quiet pills; the one whose view is open turns to the lens.
- **Days:** seven across, Monday first, six rows, each day a 44 px target with a 40 px disc. Today has a ring. The chosen day is on one lens disc, which slides to a newly picked day before the panel closes. Days of the months around are muted and can still be picked. A day outside the allowed dates is muted and struck through and cannot be picked.
- **Months:** twelve, four across. **Years:** four across, in a list that scrolls from the earliest allowed year to the latest, opened centred on the chosen year, with soft edges at the top and bottom.
- **The panel never changes size:** the three views share one height.
- **Motion:** the sheet rises as shared 9.6; the popover arrives from 8 px higher and 98% on the card curve; a month change slides the days 16 px (old out in 100 ms, new in on the layout spring); a change of view fades through 98%; the disc slides on the control spring. Reduced motion: fades only.
- **Keys** (as O118's mock): arrows move a day or a week; Page Up and Page Down a month, with Shift a year; Home and End the week's ends; Enter or Space picks and closes; Escape closes and returns focus to the field. One day is in the tab order. In the month and year views the arrows move between the choices.
- **Names** (as O118's mock): a day is "Thursday, 14 March 1991, selected"; today adds "today"; an unavailable day says "unavailable, after the latest date" or "before the earliest date"; the pills say "Choose month, March" and "Choose year, 1991"; the panel is a dialog named "Choose date of birth".

## Data check and shell check

The panel shows no stored data: its value is the field's own (`client.dob` in the intake). No shell measurement changes; the phone dock is hidden because the stand-in page is the intake's form (O295).

## Questions for the owner

1. **Approve this panel as the Glass Deck calendar for every date field.** Recommendation: approve. Alternative: name what to change.
2. **A helper line under the field.** O118's mock showed the date in words with the age ("14 March 1991 · 35 years old"). The approved intake mock has no helper under the date of birth. Recommendation: none, as the intake has it; the working's first line already says the age. Alternative: keep the mock's line.
3. **Where an empty date of birth opens.** Here: this month, with today ringed, as O118's mock; a birth year is then two presses away (the year pill, the year). Recommendation: keep, so every date field opens the same way. Alternative: for a date of birth only, open on the year list.
4. **Picking a day closes the panel** after the disc has slid (260 ms). Recommendation: keep; one press, no Done button, as O118's mock. Alternative: a Done button, which costs a press on every date.

## Skills

`khubaib:fe-quality-bar`, `impeccable:impeccable` and `ui-ux-pro-max:ui-ux-pro-max` were loaded for this design track. The Glass Deck docs and rulings O117 and O118 set the limits.
