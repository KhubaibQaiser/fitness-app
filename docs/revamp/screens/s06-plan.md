# S06: Plan tab, plan editor, Review & publish

- **Routes:** web `apps/web/app/(coach)/clients/[clientId]/meal-plan/page.tsx` (the Plan tab) and `.../plan/page.tsx` (the editor); the native equivalents. URLs stay as they are.
- **Owned paths:**
  - `packages/app/src/features/plan/**`.
  - `packages/app/src/features/client-detail/client-hub-plan.tsx`.
  - The two route files.
- **Depends on:** F10; F9 (macro bars); F4 (`stamp`); F7.3 (prefetch helpers, called from the route files); F7.5 (versions and review data); the F2 pace formatter for the goal context.
- **Evidence:** critique 23–25, top-10 #2, bugs 2, 10 and 11, §5.3; A19; `motion.md` §5.7; ADR-0001.
- **Out of scope:**
  - Custom food items and count-based portions ("3 boiled egg whites"): a separate meal-planner track.
  - The PDF content fix on branch `fix/diet-plan-pdf-snacks-and-options`. It touches only the PDF renderer, so the two don't conflict.

## Goal

The product's signature, safety-critical workflow. The coach always knows which plan the client is on, sees why a draft looks the way it does, and signs off knowingly.

## Design (approved 2026-12-09, O315)

The editor's look is [`../design/plan/design.md`](../design/plan/design.md), from the approved prototype v3 ([`plan.html`](plan.html)). Where it conflicts with the sections below, the design doc wins; this spec's routes, owned paths, dependencies, performance budget and safety rules stay the record. Superseded by the design:

- **No seven-day week.** One day: the meals in order, each with one to three options at matching energy. The week column, day chips, drift dots, "5/7 days within ±5%", "Customized", "Apply this day to all days" and its Undo toast go.
- **No meals-per-day choice.** A draft starts at three meals and a snack; snacks are added and removed in the draft (up to two), with a confirm.
- **The plan is the page.** The client's name sits in the pinned bar with "Meal plan"; the heading is the plan's name or "Version n". The status is one chip. Actions: live, "Start a new draft" and the PDF; draft, "Review and publish"; needs review, "Review plan". A three-dot menu on a draft only: rename, new meals for the whole draft, discard.
- **Tuning in a sheet.** An option opens a sheet with an amount stepper per food in its household unit, swap and remove, the option's total against its meal's share, "Add a food", "New meal for this option" and a danger "Remove option" with a confirm.
- **A draft from a check-in** shows its changes inside the rows (amount was, new, removed), not in a side panel.
- **Versions** are rows with how each went, signed against the goal's own pace for every goal type, opening a panel with the weight against the goal's pace, adherence per check-in and what the client ate; "Use this plan again" makes a new draft.
- **Review & publish** lists options in range, the allergy check and the changes, with "Publish with N options outside the range" only when needed and "I reviewed this plan".
- **Waits on ADR-0024** (proposed, pull request 385), not built from this spec: AI tuning, its trial and lock, saved client rules and meal feedback.

The owed API and engine work (options per meal, household units, resize, snacks, version results) is listed in the design doc, section 10.2; none needs a migration.

## Plan tab

1. **Status first:**
   - **Live:** "Published v1 · since 6 Aug · 1,890 kcal", with View and PDF.
   - **Draft:** "Draft v2 · created 30 Jul from check-in · +120 kcal vs live · 4 foods swapped", with **Review & publish** (primary), Edit and Discard.
   - **Needs review:** in danger tone at the top, with the reason and **Review**.
2. **Targets** labelled as targets, with their source; fiber included (bug 11).
3. **Dietary summary** with the allergy chip, as a real link on every platform ("Tap to add" only on touch).
4. **Version list,** collapsed.
5. **Empty:**
   - The meals-per-day choice (3 · 4 · 5, one line on each pattern) and **Generate draft**, in place, in one step.
   - Then a 7-day skeleton with a stage line ("Checking restrictions → solving portions → naming meals"), landing in the editor.
   - A blocking safety gate shows the override prompt inline, with its audit explanation.

## Editor

1. **Header:**
   - The F10 client header with the allergy chip.
   - The status ("Draft v2").
   - A versions dropdown ("v1 · Published 6 Aug", "v2 · Draft").
   - Actions: Download PDF, Regenerate, **Review & publish** (primary).
2. **Desktop, three zones:**
   - **Left, the week** (about 200 px): Mon–Sun with kcal, a drift dot (in band or off band) and "Customized". At the bottom, "5/7 days within ±5%".
   - **Centre, the selected day:** sections from the meal pattern, never only from existing items (B2). Item rows have:
     - the food;
     - the F5 grams stepper;
     - kcal · P · C · F in tabular figures;
     - a provenance marker for coach overrides;
     - swap (ranked by the solver) and remove.

     Each section has a subtotal, **Add food** (inline catalog search) and Regenerate meal.

   - **Right, sticky "Day vs target":**
     - Macro bars with the tolerance band, fiber included.
     - The allergen line: "Peanut: excluded · checked before and after solving".
     - "Targets from goal · 30 Jul check-in".
3. **Provenance copy** (A19): "Solver draft: foods and grams from the catalog, names by the language model. Review before publish." No unlabelled "−100.0%" chips, and no developer footnotes.
4. **"Apply this day to all days"** asks for confirmation and offers Undo in a toast.
5. **Needs review:** violating items are highlighted, each with "Replace with safe alternative".
6. **Phone:**
   - Day chips scroll.
   - A sticky bottom bar ("1,850 / 1,890 kcal · P 205/209") opens the targets sheet.
   - Tapping an item opens a sheet with the stepper and the swap list.
   - Review & publish sits in the header (web) or the nav bar (native).

## Review & publish sheet

1. **Summary:**
   - Days customised.
   - Days off target, with the acknowledgement checkbox only when needed.
   - Days with no items, listed with the days off target and needing the same acknowledgement (rulings O17, F7.5).
   - The allergen check result.
   - The diff against the live version.
   - A PDF preview link.
2. **"I reviewed this plan"**, then **Publish.** Publish is always the coach's action.
3. **Success:**
   - The `stamp` focal moment (M1).
   - The `success` haptic on native.
   - A toast "Plan v2 published · v1 superseded".
   - The badge animates to Published, and the Plan tab shows "Live: v2".

## States

Live only; live and draft; draft only; empty draft (Generate replaces it, leaving no second empty draft: O17, F7.5); generating; generation failed (solver infeasible: "Couldn't fit these targets with the allowed foods", with Try again and Adjust targets); needs review; published; loading; error.

## Performance

INP 200 ms or less for a grams step and a day switch at 4× CPU. Totals update with a 150 ms number tween.

## Mock

Plan tab (each status), editor desktop and phone, the Review & publish sheet, needs review, empty and generating; light and dark; iOS. Approved as the Plan prototype v3 (O315), [`plan.html`](plan.html); the Plan tab on the client page is the client page's design (5.9).

## Done when

- The global conditions hold.
- Tests:
  - The live plan is always shown when one exists (bug 10).
  - Version list order and labels.
  - Empty-draft generate in place.
  - Drift dots and the week summary.
  - The allergen line comes from F7.5 data.
  - The acknowledgement appears only when off target.
  - Undo restores the prior days.
  - Publish requires the review checkbox.
- Safety: numbers come only from API data; nothing is computed from the language model.
- The B2 regressions are still covered (screens README rule).
- Perf is recorded.
