# ADR-0030: A global toast, then a failed refresh signs the web coach out

- **Status**: Accepted (owner, 2026-12-16, O369)
- **Amendment**: vibration and sound, accepted by the owner 2026-12-24. Decision 1 gives the web a vibration on a failed toast and a tone the coach can turn on.
- **Date**: 2026-12-16
- **Relates to**: [ADR-0029](0029-security-and-tenancy-hardening.md) task Z2 (the failed refresh signs out once; this ADR wires that sign-out on web), [ADR-0028](0028-static-route-shells-and-suspense-queries.md) (the head-script gate stays; `GateGuard` was the stand-in this ADR removes), [motion.md](../revamp/reference/motion.md) §5.11 (amended here). Ruling O369 in `docs/revamp/rulings.md`.

## Context

Two gaps, found by clearing site data in an open tab while the API answered 401.

**The open tab does not leave.** Web never calls `configureApiClient`, so `onAuthFailure` is unset. A refresh that returns 401 or 403 sets `signedOutUnder`, and `clearTokens()` returns immediately on web. Nothing navigates. `GateGuard` (`packages/app/src/features/shell/gate-guard.tsx`) is the only web redirect, and it watches `useMe()` only. That query stays successful for five minutes and does not refetch on focus (`packages/app/src/api/index.ts`), so other queries can 401 while the shell stays. ADR-0028 left `GateGuard` in place until Z2's single sign-out path replaced it. Z2 shipped the client flag and did not replace the guard.

**There is no global toast.** `GymosToast` (`packages/ui/src/components/gymos-toast.tsx`) is a child of whatever screen renders it. No screen renders it. It is not portaled, so unmounting that screen removes it at once, on web and on native. No toast library is installed. `@tamagui/toast` 3.3.3 is already in `node_modules` and matches the Tamagui version this app uses. It is not a direct dependency, and nothing mounts it. Its v3 API is a root `<Toast>` plus an imperative `toast()` that any module can call. In-app views are the default on web, iOS and Android. The OS toast needs Burnt and `<Toast native>`, which this ADR does not use: Burnt is a second native dependency, and a toast never buzzes (`packages/platform/src/haptics-map.ts`).

Native already signs out on a failed refresh. Boot passes `onAuthFailure` that sets session presence off (`apps/mobile/app/_layout.tsx`). The root `Stack.Protected` guard then opens Sign in. That path stays.

## Decision

### 1. One in-app toast on web, iOS and Android

`@tamagui/toast` at 3.3.3 is the host. It is added as a direct dependency of `packages/ui`. The reason is this ADR. Burnt is not installed, and `native` stays off, so a screen unmount does not take the toast with it: the host is mounted once, above the navigator, inside `TamaguiProvider`.

The look is the Glass Deck toast `GymosToast` already draws, on all three platforms. motion.md §5.11's Android snackbar and iOS in-place confirmation are withdrawn (O369). One chrome:

- Bottom right on desktop. On a phone, above the dock, using the dock's existing height plus the toast's 16 px inset. Desktop inset is 24 px, as `GymosToast` is today.
- `bgRaised`, 1 px `borderSubtle`, radius 12, 14 px `fgPrimary`, at least 48 tall, at most 400 wide.
- Dismiss after 4 s, or 6 s when the toast has an action. Those durations stay `TOAST_MS` and `TOAST_WITH_ACTION_MS` in `packages/ui/src/motion/dismiss-timer.ts`. Pause on hover or focus.
- At most 2 visible. A newer toast pushes the older one up.
- Swipe to dismiss where `@tamagui/toast` already does. No second gesture system.
- `aria-live="polite"`. It never takes focus. On the web a failed toast vibrates once where the browser allows it (`navigator.vibrate`), and a toast may play a short tone when the coach has turned sounds on; both have a switch under Account, This device. Native haptics are unchanged.
- Reduced motion is the app's existing flag, passed into the host, and the toast fades only.

The public call is `toast(message)` from `@gymos/ui`. `GymosToast` is deleted in the same PR, so the kit has one toast. `packages/ui/src/tokens/brand-fill-text.test.ts` follows the file that replaces it.

The host is mounted in `apps/web/components/next-tamagui-provider-client.tsx` and `apps/mobile/src/mobile-providers.tsx`. Callers do not wrap themselves in it.

### 2. A failed refresh signs the web coach out

The trigger is unchanged, and it is the only trigger. `performRefresh` in `packages/contracts/src/client.ts` already calls `onAuthFailure` once when the refresh returns 401 or 403 and the body is not `REFRESH_RACE`. That includes a refresh the client started on its own about a minute before the access cookie expires. A second `REFRESH_RACE` does not sign the coach out. A 401 that comes back after the refresh succeeded does not either, including a later 401 from `/v1/me`.

On that callback, web, in this order:

1. If `gymos_hint` is still a live session, write `signed-out` (`markSignedOut`), so a reload does not bounce back into the app.
2. `setSessionPresence(false)`, which already clears the query cache.
3. Post `session-ended` on `BroadcastChannel('gymos-auth')`. This is not the `logout` post the Sign out button uses. A deliberate sign-out does not show this line on other tabs.
4. `toast('Your session ended. Sign in again.')`. The sentence lives next to the other auth copy in `packages/app/src/features/auth/auth-copy.ts`.
5. Replace to `/login`, unless the path is already `/login`, `/signup` or `/forgot-password`.

The tab that fails does these itself. A `BroadcastChannel` does not hear its own post. Each other tab, on `session-ended`, shows the same toast, clears presence, and replaces to `/login`. The existing `logout` listener is unchanged.

Native is not on this callback. Its `onAuthFailure` keeps setting presence off, and the root guard keeps opening Sign in. It does not show this sentence. The toast host from Decision 1 is there for later callers.

`GateGuard` is removed from `apps/web/app/(coach)/coach-shell.tsx` and `apps/mobile/app/(coach)/_layout.tsx`, and the component is deleted. Sign-in already sets presence on (`authBeginSession`). A `/v1/me` 401 still logs the coach out when the refresh it starts then fails, because that failure is this callback.

### Out of scope

- The head-script reload gate (ADR-0028).
- The Sign out button, its failed-post retry, and the "couldn't confirm it with the server" notice (ADR-0029 Z5).
- `REFRESH_RACE`.
- Burnt, and any OS toast.
- A session-ended toast on native.
- A queue larger than 2, and a new swipe implementation past what `@tamagui/toast` provides.

## Plan

Two PRs. The second does not start until the first has merged. Each PR names this ADR in the body. Adding `@tamagui/toast` is the one new dependency, and this ADR is the reason. The agent guard blocks dependency installs, so the owner runs that install if the guard stops it.

### PR 1. The toast host

|           |                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Files     | `packages/ui/package.json` (`@tamagui/toast` 3.3.3). A host component in `packages/ui` (one React component per file, O135), exporting `toast` from `packages/ui/src/index.ts`. Mount it in `apps/web/components/next-tamagui-provider-client.tsx` and `apps/mobile/src/mobile-providers.tsx`. Delete `packages/ui/src/components/gymos-toast.tsx` and `packages/ui/src/motion/use-toast.ts`. Keep `dismiss-timer.ts`. Point `brand-fill-text.test.ts` at the new item. |
| Done when | `toast('Hello')` from outside the tree paints the Glass Deck toast and it is still there after the child that might have owned it unmounts. A third toast does not make a third card. Duration is 4 s, and 6 s with an action. Web, iOS and Android use that one chrome. No Burnt import. Reduced motion fades only. The kit tests that named `GymosToast` pass against the new file.                                                                                   |

### PR 2. The failed refresh

Depends on PR 1. Web only, plus deleting `GateGuard` on both shells.

|           |                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Files     | A pure `sessionEnded` helper beside `sign-out.ts`, with the five steps in Decision 2. A web client mount that calls `configureApiClient({ onAuthFailure })` and registers `router.replace`. `sign-out-channel.ts` gains `session-ended` without changing `logout`. `use-sign-out-sync.ts` handles the new message. Delete `gate-guard.tsx` and its two mounts. Update the tests and comments that name the guard: `apps/mobile/src/__tests__/shell-screen-and-gate.test.tsx`, `apps/web/e2e/auth-routing.spec.ts`, `apps/web/components/coach-layout.test.tsx`, `apps/web/app/(coach)/not-found.tsx`, `apps/web/app/(coach)/layout.tsx`.                                                 |
| Done when | A refresh 401 or 403 that is not `REFRESH_RACE` writes `signed-out` when the hint is live, clears presence and the query cache, posts `session-ended`, shows the sentence once, and replaces to `/login`. A second tab does the same from the broadcast and does not post again. A double `REFRESH_RACE` stays signed in. A 401 after a successful refresh does not navigate. The Sign out button's `logout` broadcast still does not show this sentence. The auth-routing e2e still ends on `/login` when `/v1` answers 401, and its comment no longer names `GateGuard`. Native's root guard test still opens Sign in when presence goes off, and native `onAuthFailure` is unchanged. |

## Consequences

- Any screen on web, iOS or Android can show a toast without owning its lifetime.
- An open web tab whose session dies leaves for `/login` even while `/v1/me` is still cached. A reload with no live hint was already sent to `/login` by the head script, and that does not change.
- `GateGuard` no longer treats every `/v1/me` 401 as sign-out. Only a failed refresh does. A 401 after a good refresh stays that request's error.
- motion.md §5.11 no longer asks iOS for an in-place confirmation or Android for a snackbar. Revisit if a screen needs a confirmation that must not float, or an undo snackbar the shared toast cannot hold.

## Note, 2026-12-23: sign-out ends with a full page load (proposed)

**Status of this note: proposed.** Only the owner accepts it. It follows ruling O473 and changes steps 4 and 5 of Decision 2, on web only.

- **The move.** Leaving for `/login` is `window.location.replace`, not the router's `replace`, for the Sign out button, an ended session, and both of their other-tab twins. Next's guide gives a full page load for logout ([Preserving UI state, "State and authentication"](https://nextjs.org/docs/app/guides/preserving-ui-state)). The move to `/` after sign-in stays inside the app.
- **The messages.** A page load ends the toast and the memory the two messages lived in. The address carries a fixed word instead, as O162 does with `from=today`: `/login?notice=session-ended` or `/login?notice=sign-out-unconfirmed`. Only those exact words count, and never as text or a destination. The sign-in screen shows the message once and puts the plain address back. Nothing is stored on the device.
- **Step 4 moves after step 5.** The toast shows on the sign-in page. A tab already on `/login` shows it at once and does not load again. A tab whose own refresh fails on `/signup` or `/forgot-password` stays there, as before.
- **The cost.** Text that was typed and not saved is lost when a session ends, for the same coach too.

## Note, 2026-12-24: the approved look, motion and swipe (accepted)

**Status of this note: Accepted (owner, 2026-12-24, O611).** The owner approved the toast's look and effects on 2026-12-24; two lines of Decision 1 say something else.

- **The look and the motion** are shared design.md 9.59, not the card first built. One card still draws it on web, iOS and Android.
- **The swipe on web.** Decision 1 says: "Swipe to dismiss where `@tamagui/toast` already does. No second gesture system." The approved toast fades with the drag, goes either way and springs back on the app's own curve, which that package's item doesn't offer. So the web draws its own item through the package's public `renderItem`, with one pointer handler in place of the package's. The queue, the portal and the call stay the package's. Native keeps the package's item and swipe.
- **The session toast is a warning (O610).** Step 4 of Decision 2 shows it in amber, not as a failure: nothing broke, the coach signs in again. Its words and its 8 seconds stay.
