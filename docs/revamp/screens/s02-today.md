# S02: Today

> **Superseded as a design (O177, O182).** Today's design is now Glass Deck: [`../design/today/design.md`](../design/today/design.md) and its locked prototype. This spec and the earlier mock (`../mocks/S02/today.html`, #241) describe the screen shipped in #252, which the owner rejected. Where they conflict with the design doc, the design doc wins. Kept as the record of the shipped build.

- **Routes:** web `apps/web/app/(coach)/page.tsx` (`/`); native: the Today tab root (route file placed by F6).
- **Owned paths:** `packages/app/src/features/home/**` and the two route files. The paths granted on top of these are in the README's §6.
- **Depends on:** F6; F5c (the kit work below, O144); F5e (the wide row's coach, the row ref and tab order, pull to refresh, the pinned chips and the row motion, O153); F7.10 (each row's coach, the rail's week and activity, and the reason detail, O150); F7.1 (queue and pulse, plus its prefetch helper, which S02 calls from its route file); F7.9 for intake-draft rows; F8 (the first-run and error illustration slots). Kit work Today needs, outside its owned paths (README §6: screens don't edit `packages/ui`): issue #238 (the status chip takes each status's own icon, and F2's overdue status becomes amber with a clock, O140), an intake-draft status in F2's formatter ("Intake, step 3 of 5"), and phone row C as a kit row, which Clients reuses. F5c builds them before S02, in Phase 1's lane after F8 (O144).
- **Evidence:** critique 10, top-10 #1, §4, §5.2, §8 #1; `motion.md` §5.1; perf (Today LCP 3.5 s cold phone).
- **Mock:** approved by the owner on 2026-12-02 (O142): [`mocks/S02/today.html`](../mocks/S02/today.html). Build to it and list any difference.

## Goal

Answer "who needs me today, and what do I do first?" Today is a work queue, not a dashboard (A6). Home and the actionable part of Alerts merge here.

## Layout

1. **Top line.** One sentence computed from the same source as the list, always in three fixed parts, zeros shown and drawn quieter: "7 check-ins overdue · 1 draft plan waiting to publish · 0 red flags." It breaks only after a "·", and a part wraps inside itself only when it's wider than the line, as at 200% text.
2. **Filter chips** replace the stat cards: Overdue · Due today · Drafts · Plans blocked · Red flags (O142). Each shows its count and scopes the list. The active chip is filled.
   - None is active at first. Tapping the active chip again clears it, and a filtered list shows **Show all**.
   - A chip with zero items stays tappable and shows a message with Show all ("No plans blocked").
   - Drafts counts plan drafts and intake drafts. The top line names only draft plans ("1 draft plan waiting to publish").
3. **Groups by urgency**, oldest first inside each group, whoever the coach:
   1. Red flags (REFER_REVIEW)
   2. Plans blocked (NEEDS_REVIEW)
   3. Overdue (most days overdue first)
   4. Due today
   5. Drafts awaiting publish
   6. Intake drafts to resume

   Each group is its heading above one `RowGroup` card (F5e), with a hairline between rows.

4. **Queue rows.**
   - **Status chips** use each status's own icon and words, from F2's formatter:
     - overdue: amber with a clock, "Check-in 109 d overdue" (O140);
     - red flag: a flag;
     - blocked plan: "Plan blocked", solid amber with a triangle (O140);
     - due today: a calendar;
     - plan draft: dashed, with a pencil, "Draft v1";
     - intake draft: "Intake, step 3 of 5".
     - a calm chip's words take `statusSuccessWashText` (O156). This changes one drawing in the approved mock, which drew them in the plain success tone.
   - **Lists 560 px wide or more** (desktop, and iPad full screen): the F5 queue row, 64 px (O66). Rows switch on the list's own width, not the device:
     - avatar, name, and a reason in words on one line with an ellipsis ("Weighed 84.5 kg on 6 Aug"); the full text is on the hub;
     - the status chip;
     - a trailing action: **Start check-in**, **Review check-in** (red-flag rows), **Review plan** or **Resume**. Only the first row's action is filled, and the rest are secondary (O140);
     - clicking the row opens the hub.
   - **Lists under 560 px (phones, and an iPad split view): row C (O141, O142).** One lead row, then quiet rows. This replaces O66's narrow row, by the owner's direction.
     - **The lead row** is the first item in group order. It shows the name, the status chip, the full reason in F2's body role, and one filled full-width action.
     - **Red-flag and blocked-plan rows** show their full reason under the status, in the body role.
     - **Every other row is quiet:** avatar, name (wrapping to two lines before it's cut), the status chip and a chevron, 72 px. A tap opens the hub.
     - **On "All coaches"**, a narrow row adds a quiet "Coach: name" line under the name (O142), reading "Coach: you" for the viewer's own clients. A wide row puts the coach's name before the reason ("Demo coach 3 · Reported chest pain…"; "You" for the viewer's own clients), and the rail's recent activity names each event's coach.
     - **When the lead row's task is done,** the next row becomes the lead (see Motion).
   - **Screen readers:**
     - on native, a row is one element labelled with every text it shows, in reading order: the name, the coach line, the status and the reason whenever it's shown (F5c requirement 4, O151). The lead row's button stays a separate element;
     - on web, the name link points at the chip with `aria-describedby`;
     - list names are plural-aware ("Overdue, 7 clients").
5. **Desktop right rail** (4 of 12 columns): "This week" (check-ins done, as a plain bar with numbers) and recent activity (plans published, clients added). It stays in view while the list scrolls, and it follows the scope switch.
6. **Keyboard on web:** inside the queue only, a roving-focus list (WCAG 2.1.4):
   - `J`/`K` (or the arrows) move between rows;
   - `Enter` opens;
   - `C` starts a check-in on any row whose action is Start check-in, quiet rows included, and does nothing on other rows;
   - Tab goes to the row's action and then leaves the list.
     A quiet hint under the rail reads "In the list: J K Move · Enter Open · C Start check-in". `⌘K` comes from F6.
7. **Phone and native:**
   - Large title "Today", with the bell trailing (F6). The bell pushes the inbox onto Today's stack, and Today stays the active tab there (O71).
   - The admin scope switch, as a segmented control, sits above the top line.
   - The chip row scrolls horizontally. At rest it sits under the scope switch and the top line, and it pins under the title once it reaches the bar (F6 requirement 9).
   - On iPhone the pinned strip is frosted and reads as one surface with the bar, with no thin line between them (O158).
   - The queue fills the screen.
   - Pull to refresh, with no haptic.
8. **Batch.** "Start check-in" passes the remaining overdue and due ids, and adds `from=today` (O162; screens README, hand-offs). The `C` key uses the same address.
9. **Scope switch** (rulings O35):
   - The top line, the chip counts, the queue and the rail default to the coach's own clients.
   - Admins and outlet managers who also have a coach profile get a "Mine / All coaches" switch, defaulting to Mine; coaches see none.
   - An admin or outlet manager with no coach profile sees "All coaches" with no switch (O152, amending O35).
   - It's the same control and the same stored choice as on Clients, so the counts on both always match.

## States

- Populated with the overdue-heavy demo data.
- All clear: only when the queue is truly empty. One card replaces the top line and chips, with "Next check-in due Thu 26 Nov".
- First run with 0 clients: the top line, chips and rail are hidden. The F8 illustration shows, with **Add your first client** and "See how targets are calculated".
- Loading: skeleton rows shaped like the row they replace.
  - A skeleton's box equals the loaded box, on the same platform and at the same list width, so nothing moves when the data lands.
  - The shape switches on the list's own width, wide from 560 px, as the rows do: by a container query on web and by measuring the list on native.
  - A text bone's box takes its type role's line height.
  - Two measured widths stand in for text length the skeleton can't know: the width at which the lead's reason fits one line, and the width at which the top line does.
- Error: "Couldn't load Today" with "Try again in a moment." and Retry. The top line, chips and rail are hidden, and the bell drops its badge.
- Offline (O142): the kit's info banner with Try again, above the queue as it last loaded, and row actions stay live. The bell drops its badge rather than show a stale count. Client hubs aren't assumed to be cached, so a tap on a client that can't load shows the normal error state with Try again.
- A filter chip with zero items.

## Motion and haptics

- A check-in started from Today returns the coach to Today on Done, on Cancel and, on native, on the header's Close (O162, O169; S07). On native the app moves to the Clients tab for the check-in and back, which the owner chose knowingly (O162).
- When a check-in completes and the coach returns, its row leaves (`fast`, exit easing), the rows below close the gap (`base`), and the counts roll (`rolling-number`).
- On phones the next row then becomes the lead:
  - it grows while the rows below move down (`base`, standard easing);
  - its reason and button fade in (`FadeIn`, `base`, standard easing);
  - under reduced motion it snaps, with a 120 ms fade;
  - focus lands on the new lead's name, and a polite status says, for example, "Demo client 22 done. Next: Demo client 5."
  - the lead flips only after the close ends, never mid-move. State first (`motion.md` §1): the new lead's state (the counts, the focus target, the announcement) commits at once, only its visual grow is scheduled, on the token timer after the close, and an update mid-sequence jumps to the final state.
- First-load stagger of 30 ms × 5. Chip fill is `instant`.
- Reduced motion: block fade and an instant count swap with the highlight wash.
- No haptics except `select` on chips.

## Performance

Cold phone LCP 2.5 s or less (baseline 3.5 s); TBT 200 ms or less; no polling except the F7.1 pulse.

## Mock

Approved 2026-12-02 (O142): populated, scrolled, admin on Mine and on All coaches, a chip active, a chip with no clients, all clear, first run, loading, error and offline, each at web 1440 and 390 in light and dark, plus iOS, Android and iPad.

## Done when

- The global conditions hold.
- Tests:
  - The top line and chip counts equal the list's items for every fixture.
  - Group order, and oldest first inside each group.
  - The phone lead row is the first item in group order, and the next item becomes the lead when it's done.
  - Each status's chip shows its own icon and words (#238).
  - Row actions route correctly, including the `next` list and `from=today`, from the button and from the `C` key.
  - The all-clear message never renders while items exist.
  - First-run, error and offline states. While offline, a tap on a row still navigates to the hub; the hub's own error state belongs to S04.
  - Keyboard shortcuts work inside the queue and do nothing outside it.
  - On "All coaches", narrow rows show the "Coach: name" line, and "Coach: you" for the viewer's own clients.
- Perf is recorded with the Q0 harness.
- The B1 regression is still covered (screens README rule).
