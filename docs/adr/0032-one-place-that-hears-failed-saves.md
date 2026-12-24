# ADR-0032: One place that hears about failed saves

- **Status**: Proposed (only the owner accepts it)
- **Date**: 2026-12-25
- **Relates to**: [ADR-0030](0030-global-toast-and-session-end.md) (the shared toast, session end) and the shared design's section 9.61, "When a request fails" (approved by the owner on 2026-12-25)

Words used: a **save** is a request that changes data (TanStack Query calls it a mutation). A **tap** is a save with no form, such as "Mark as read". A **place** is the form a save came from.

## Context

Section 9.61 asks for the same behaviour everywhere: a failed save is said where the coach is looking, and in a toast that stays when the coach has left the form. Today each screen handles its own failures. TanStack Query drops the callbacks passed to `mutate()` when the screen is gone, so a save that fails after the coach has left is often silent.

## Decision

1. **One listener.** `packages/app/src/provider/failed-saves.ts` passes `onError` and `onSuccess` to the app's one `MutationCache`. The docs describe these as "Global callbacks that fire for every mutation handled by a `MutationCache`, regardless of which component or observer triggered it", and add that "`defaultOptions` can be overridden by each mutation, while these callbacks are always called" ([MutationCacheConfig](https://tanstack.com/query/latest/docs/framework/react/reference/interfaces/MutationCacheConfig)).
2. **A screen states three things** in the save's `meta`, through `failedSaveMeta`: its place (name and path), its words, and whether a repeat is safe. A tap has no place. A save that states nothing behaves as before.
3. **Still looking, no toast.** The listener follows the cache's events and knows whether a mounted screen still watches the save. A form's failure raises a toast only when nobody watches it. A tap always raises one.
4. **One toast per action.** Taps that fail together share one toast, and "Try again" repeats them all. For a form the last values win. A later success of the same action takes the toast away.
5. **"Try again" or "Open {place}".** "Try again" shows only when a repeat is safe and the save certainly failed. Otherwise the button opens the place.
6. **Sign-out** forgets every failure and closes its toast. A 401 raises none (ADR-0030).
7. **Reads raise no toast.** A part whose refresh failed shows the "Out of date" mark from its own query (`useOutOfDate`).
8. **Navigation comes from each app**, as the `openPlace` property of `AppProviders`.

### A save that waits for a connection

By default TanStack Query does not send a request without a connection: "In this mode, Queries and Mutations will not fire unless you have network connection." Such a save is paused. It has not failed, so this place cannot hear it, and the coach would see nothing.

A save that states a `failedSave` therefore also sets the documented option `networkMode: 'always'`: "In this mode, TanStack Query will always fetch and ignore the online / offline state" ([Network Mode](https://tanstack.com/query/latest/docs/framework/react/guides/network-mode)). It then fails at once and is said. We do not queue saves for later, because a save sent long after the tap could overwrite newer data.

Parts 3 and 4 follow this rule for each save they connect.

## Alternatives

| Alternative                                                   | Why not                                                                                       |
| ------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `defaultOptions.mutations.onError`                            | A save with its own `onError` replaces it, so it would miss saves without telling anyone.     |
| Each screen handles its own failures, as today                | The same rules written many times, and nothing is said after the screen is gone.              |
| Each screen reports "I am still here" itself                  | One more thing to forget. The cache already knows who watches a save.                         |
| A `QueryCache` listener that raises toasts for reads          | The owner ruled "Quiet first" and "Each part its own" for reads.                              |
| Typing `meta` for the whole app through TanStack's `Register` | It needs an `interface`, which our lint rule forbids. A checked helper gives the same safety. |

## The phone app

The phone app uses the same `AppProviders`, so it gets the listener and the staying toast. No phone screen states a `failedSave` yet: its Inbox marks notices through an older save, which this change leaves alone. The failure line and the "Out of date" mark are on web screens only.

## Consequences

- Connecting a save takes one `meta` entry, not new failure code.
- "Try again" repeats the save with the same values and options. A form that must first check whether someone else changed the data (the goal form does) has to say a repeat is not safe, or move that check into the save.
- Failures live in memory. Closing or reloading the app loses them.
- Look at this again if we want saves to survive a restart or to be sent later.
