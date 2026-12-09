# S12: Inbox and 404

**Design:** the approved Glass Deck design is [`../design/inbox/design.md`](../design/inbox/design.md) (prototype v3, O267). It wins where this spec disagrees (design README section 6): the Inbox is the fifth dock item, not a page pushed from Today's bell (O258); the dock's count is every unread notice and opening the Inbox does not clear it (O262, replacing O72's clear-on-open); rows are the list row with an action line, not one sentence; the F8 illustrations are replaced; the signed-out 404 has one button, "Go to sign in". The routes, owned paths, tests and budget below stay the record.

- **Routes:**
  - Web `apps/web/app/(coach)/notifications/page.tsx` (URL stays; named Inbox) and `apps/web/app/not-found.tsx`.
  - Native `notifications` (pushed from the Today bell) and `apps/mobile/app/+not-found.tsx`.
- **Owned paths:** `packages/app/src/features/notifications/**`, `packages/app/src/features/not-found/**` and those route files.
- **Depends on:** F6; F7.1 (actionable items, pulse); F8 (the Inbox clear and 404 illustration slots).
- **Evidence:** critique 26 and 99, bug 18, N5; A6.

## Inbox

1. **One name everywhere: Inbox.** It is reached from the bell (F6), not a primary tab. It belongs to Today (O71): it sits in Today's stack, Today stays the active item, and the tab bar stays. Opening it clears the bell's unread count. Each notice stays unread until it is opened, and "Mark all read" stays (O72).
2. **Contents:**
   - Things to act on: check-ins overdue or due, red flags, blocked plans, drafts awaiting publish.
   - Coach-initiated events (published, created) don't appear here. They go to Today's recent activity.
3. **Groups:** Today / This week / Earlier.
4. **Rows:**
   - A sentence with the client's name ("Adnan's check-in is 109 days overdue").
   - Relative time ("2 h ago"), with the absolute time in the tooltip and the accessible label (F2 formatters; B6 fixed the parse).
   - An unread dot.
   - An inline action: **Start check-in** or **Review plan**.
5. **Filters:** Needs action · All. "Mark all read". Swipe to mark read on native.

## 404

1. Keep the copy ("This screen isn't on the roster"), **Back to Today** and **View clients**.
2. Use the F8 404 illustration in place of the heavy ring, and drop the "OFF THE FLOOR" eyebrow.
3. When signed in, it renders inside the shell, so the coach keeps navigation. When signed out, it renders in the public layout.

## States

- **Inbox:** populated, Inbox clear (F8 illustration), loading, error with retry, all read.
- **404:** signed in, signed out.

## Mock

Inbox desktop, phone and iOS; 404 in the shell and public; light and dark.

## Done when

- The global conditions hold.
- Tests:
  - Grouping by day.
  - Each row's action routes correctly.
  - Mark read and mark all read.
  - Coach-initiated events are excluded.
  - 404 inside the shell when signed in, and public when signed out.
- The B6 regression is still covered (screens README rule).
- Inbox: cold phone LCP 2.5 s or less, and no polling except the F7.1 pulse (perf recorded with the Q0 harness).
