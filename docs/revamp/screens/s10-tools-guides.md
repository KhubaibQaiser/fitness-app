# S10: Tools and Guides

**Design:** the approved Glass Deck design is [`../design/tools/design.md`](../design/tools/design.md) (prototype v2 with its "Guides" switch at B, O284 to O289). It wins where this spec disagrees (design README section 6): on the phone the results are pinned at the top, not a bar at the bottom (O285); the guides open from a round help button in a panel with the five steps as an accordion, one open at a time, not as a section of the page (O287, O289); desktop is the sidebar shell (O281). Every number comes from `packages/core` and the guide's words from the shipped guide (design doc 5.12). The two guide screens (`/tools/targets`, `/tools/meals`) are not designed yet; this spec's Guides section stays their record. The routes, owned paths, tests and budget below stay the record.

- **Routes:** web `apps/web/app/(coach)/tools/page.tsx`, `tools/meals`, `tools/targets`, and the `settings/nutrition` redirect (kept for old bookmarks); native equivalents.
- **Owned paths:** `packages/app/src/features/tools/**`, `meal-composition/**`, `nutrition-criteria/**` and their route files.
- **Depends on:** F6.
- **Evidence:** critique 29–32, bug 20, N7.

## Goal

Calculators that show results as you type, and Guides that read like articles and that other screens can deep-link into.

## Tools (calculators)

1. **Two panes on desktop:**
   - Inputs on the left (5 of 12 columns).
   - Results on the right, sticky: BMR, TDEE and target, each with its formula named ("Mifflin–St Jeor").
   - The target appears once.
2. **Phone:** results as a compact sticky bar at the bottom of the screen, which expands into the full results.
3. **Inputs:** the slider uses the labelled F5 pace slider, and units come from preferences (already true, keep it).
4. **Fix the hydration mismatch** on `/tools` (bug 20).
5. **Out of scope:** "Use for a client…" prefill is a scope decision; it goes to the README's future work.

## Guides (the two explainers)

1. **One scrolling article** per guide, with an anchored contents list (sticky on desktop), replacing the 5–6 tabs. Reading measure about 70 characters.
2. **How meals are planned:** each pattern is a labelled proportional bar ("Breakfast 28% · Lunch 47% · Dinner 25%"), replacing the button-like chips.
3. **How targets work:** keep the five numbered steps. Every section has a stable anchor for deep links from the goal form, intake and the plan editor.
4. **Copy:** drop the "Layer 1" and "Layer 2" badges and developer phrasing ("Same keys as the generate screen").
5. **Contextual help:** export the targets explainer so other features can show it in a side sheet (S09 hand-off). Keep the existing export's name and props, and keep existing anchors; add new ones only.

## States

Default; invalid input (inline, results hidden with a reason); loading of public config; error.

## Mock

Tools on desktop and phone; both Guides; light and dark; iOS.

## Performance

Cold phone LCP 2.5 s or less on `/tools`; no long task over 200 ms at 4× CPU while typing in a calculator.

## Done when

- The global conditions hold.
- The calculators' existing tests pass, so the numbers are unchanged.
- The anchor deep-link test passes.
- The Playwright console shows no hydration warning on `/tools`.
- No mid-word breaks on iOS.
- The explainer export keeps its name and props (a test imports it as S09 does).
- Perf is recorded with the Q0 harness.
