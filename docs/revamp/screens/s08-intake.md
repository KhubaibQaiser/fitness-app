# S08: New client intake

- **Routes:** web `apps/web/app/(coach)/clients/new/page.tsx`; native `clients/new`, presented full screen with no tab bar (F6).
- **Owned paths:** `packages/app/src/features/client-onboarding/**` (the signature pad and phone field moved to the kit in F5) and the two route files.
- **Depends on:** F6; F7.9 (server-side drafts, rulings O7). F9 (the projected journey) is parked (O84) and no longer needed: the review draws its own path chart (design 5.13).
- **Evidence:** critique 12, top-10 #9, bugs 15 and 21, §5.1; A11; `motion.md` §5.8.

## Goal

Capture a new client in five steps without losing work, show the safety picture while the coach chooses, and end on a review the client can read and sign.

## Steps (from 8 to 5)

1. **Client:**
   - Full name.
   - Sex: a required choice with nothing chosen (design 5.6).
   - Date of birth, required (O432). No age is assumed, so bug 15's note ("Targets will assume age 30") no longer applies to a new client.
   - WhatsApp number (no checkbox: no field backs one, O433).
   - Email.
2. **Body & activity:**
   - Height and weight, in the coach's units with an inline toggle.
   - "Add measurements", collapsed.
   - Activity level with descriptions; a required choice with no default.
3. **Goal & safety:**
   - Goal (required, no default).
   - Target weight.
   - The pace slider with labelled stops.
   - Medical conditions, physician clearance, and pregnancy (female only).
   - Safety banners appear here, live, as values cross thresholds: below the sex floor, beyond the recommended pace, the medical gate.
4. **Diet:** severe allergies, lifestyle and preferred foods as chips (design 5.9), all optional.
5. **Review & sign:**
   - Client-facing summary cards, each with **Edit**, which returns to its step and then back to Review.
   - The path ahead, a small chart in the Goal summary (design 5.13).
   - The large signature pad with Clear.
   - **Create client.**

## Layout

- **Desktop:**
  - The five step names in a quiet control under the title, with check marks and jump-back to finished steps (no rail beside the sidebar: O411, O426).
  - The form column, then "the working" on its right: the calculation line by line, from the existing Layer-1 preview code (O426). The content stops at 1040 px.
  - On the phone the working is pinned above the form, folded (O441).
- **Phone and native:**
  - Close (X) top-left. It asks "Keep draft / Discard".
  - Title "New client", with the step name and count under it (the title and subtitle are no longer inverted).
  - Sticky Back and Continue.

## Drafts (A11)

- **Autosave** on every step change and when a field is left (O437), through F7.9 (server-side, scoped to the coach, deleted on create or after 30 days).
- **Resume:**
  - "New client" on Clients opens a sheet with a "Continue" row per draft ("Sara Ahmed · Step 3 of 5 · saved 2 days ago"). Today does not list drafts (O200, O441).
  - Opening it restores every field and the step. The signature is not kept: a resumed draft is signed again (O438).
  - Create or Discard removes the draft.

## Fixes

- Exit from step 1.
- No biased defaults. The one default offered is "Hold at {weight} kg" for Maintain's target, which the coach presses (O440).
- Consistent sentence-case labels and a visible label on Sex.
- Server errors surface on the step they belong to, with an error summary that takes focus.
- No 1,110 px inputs.

## States

- Each step: valid, invalid, and with live safety banners.
- Saving the draft, and draft save failed (visible, with retry).
- Draft resumed.
- Create failed (step-level error).
- Created.

## Motion and haptics

- Steps shift laterally (`shift`); the live preview numbers roll.
- Native gives the `success` haptic when the client is created, and nothing else (shared 10.7, O200).
- Reduced motion uses fades.

## Mock

Approved 2026-12-20 (O426, with O432 to O441): [`intake.html`](intake.html), specified in [`../design/intake/design.md`](../design/intake/design.md), which wins where this spec and it disagree.

## Done when

- The global conditions hold.
- Tests:
  - `validate-step` is updated for five steps.
  - Sex, activity and goal have no default and are required.
  - Draft save and resume restore every field.
  - Edit from Review returns to Review.
  - Errors map to their steps and focus the summary.
  - Date of birth is required in step 1, and no figure is shown without it (O432).
- After create the app lands on the hub with the toast.
