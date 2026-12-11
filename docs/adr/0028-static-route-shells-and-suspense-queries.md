# ADR-0028: Coach routes are static shells, and their data loads in the browser through suspense queries

- **Status**: Proposed
- **Date**: 2026-12-12
- **Relates to**: ADR-0027 (supersedes most of it, section by section below), ADR-0018 (UI revamp program), ruling O349.

## Context

The owner asked for an independent evaluation of how the web app renders routes and loads data, after ADR-0027 moved every top-level coach screen into its client `layout.tsx` and kept a server prefetch of `me` and `unread` in the coach layout. The evaluation read the code on `main` at `a4f10308` and the Next.js 16.4.6 docs. Nothing was built or measured; every speed claim in it, and in this ADR, is reasoning until the spike in the Plan measures it.

Its findings, in plain words:

1. **The server prefetch mostly fails on the case that matters.** The access cookie lives 15 minutes (`ACCESS_TOKEN_TTL_SECONDS`, `apps/api/src/auth-cookies.ts`). A coach who opens the app from the home-screen icon usually last used it longer ago than that, so the browser has dropped the access cookie, both server calls in the coach layout answer 401, the dehydrated cache is empty, and the HTML waited two API round trips for nothing. The browser then asks again, gets 401, refreshes and retries.
2. **Server data cannot paint earlier anyway.** Today and Clients choose the phone or desktop layout from `useWindowDimensions` after mount (`useTodayScreen`'s `mounted` gate), so the first HTML frame draws no screen content whatever the server knows.
3. **The phone bottleneck is JavaScript, not data.** The perf baseline (`docs/revamp/reference/perf-baseline.md`, local, simulated throttling) shows about 1 MB of script per route and Tamagui's runtime style resolution as the main cost. No rendering strategy fixes that; avoiding server waits and repeat downloads is what is left to gain.
4. **Tab switches cost a server render each.** Every route is dynamic today, because the root layout reads a theme cookie and the coach layout reads the session cookie. A dynamic route's prefetch expires at once, so the dock re-arms its prefetches on every navigation and every switch runs a Next server render.
5. **Leaving Vercel is simpler with static routes.** Static shells are files a CDN or `next start` serves; the Next server is left with the proxy and nothing per user.

The owner ruled on 2026-12-12, after reading the evaluation:

> "Lets go with static builds with layout.tsx, page.tsx and a loading.tsx with suspense queries and client side fetching and no cookies (but must ensure no flash on load for the theme) and rest as laid out in the recommendation. Write an adr for this"

On keeping data on the device he picked **"No device storage"**: no IndexedDB or other persisted query cache. The cache lives in memory only. Both rulings are O349 in `docs/revamp/rulings.md`.

## Decision

### 1. Every coach route is a statically built shell

- Each route is a `layout.tsx`, a `page.tsx` and a `loading.tsx`. The screen lives in `page.tsx` again (ADR-0027 put it in the layout). A layout holds only what its child routes share: the coach shell, and the Clients layout that keeps the roster beside a client page.
- No layout or page reads `cookies()`, `headers()` or any other request data, the root layout included. The build prerenders every coach route and the public pages to static HTML.
- `next.config.mjs` turns on `cacheComponents` and `partialPrefetching` (the evaluation's "rest as laid out in the recommendation"). Cache Components brings React's `<Activity>`: recently visited routes stay mounted but hidden, with their state, scroll and filters intact and their effects (polling) paused. Partial Prefetching keeps a prefetched static route for the router's static stale time, so a tab switch needs no server request.
- The tenant brand the root provider loads today per request (`components/next-tamagui-provider.tsx`) is not per user. It moves to a `'use cache'` function with a `cacheLife` that matches the API's max-age, so it is built into the shell and refreshed on that schedule.

### 2. The session check stays in the proxy only

- `apps/web/proxy.ts` stays the one UX gate: it sees the refresh cookie's presence and redirects signed-out requests to `/login`. It is an optimistic gate, not authorization; the Hono API's per-route checks on `/v1/*` stay the security gate, unchanged.
- The coach layout's `hasSession()` branch (the signed-out 404 drawn without the shell, inbox design 5.13) moves into the proxy: a rewrite to the 404 for a path the matcher sees, or a widened matcher. The server prefetch (`lib/prefetch-coach.ts`'s `dehydrateCoachQueries`), `lib/has-session.ts` and `lib/request-cookies.ts` are deleted once nothing calls them.
- `GateGuard` stays the browser's "refresh failed, sign out" path.

### 3. Per-user data is fetched in the browser with TanStack Query suspense queries

- `useSuspenseQuery` (and `useSuspenseQueries` where a screen needs several answers) under the route's `loading.tsx` or a nested `<Suspense>` boundary is the standard for coach screens on web, per the owner's words.
- **This reverses the evaluation and ADR-0027.** The evaluation advised keeping `useQuery` the default and allowing suspense only in leaf panels whose fallback is exactly their skeleton. ADR-0027's section "Why not `useSuspenseQuery`" gave the same advice. The owner chose suspense queries. The rules below are how the reasons behind that advice are met, not ignored.

**Return visits stay instant (ADR-0027's promise).** A suspense query suspends only when its cache has no data for the key. When the memory cache holds an answer, `useSuspenseQuery` returns it on the first render and refetches behind it once the answer is older than `staleTime` (15 s in the provider). So a return visit draws the cached screen at once with no skeleton, as ADR-0027 promised. On top of that, `<Activity>` usually keeps the route mounted, so the return is not even a render from cache; it is the same tree made visible again. The cache is memory only: a reload or a cold open starts empty, and that first visit shows the skeleton.

**Loading.**

- First visit (empty cache): the route's `loading.tsx`, or the nearest `<Suspense>` fallback, draws the skeleton. Today's 150 ms delay before the skeleton shows (Today design 4.1, O200 as changed by ADR-0027) is done in the fallback with a CSS animation delay, not a timer.
- Key changes (filters, search, scope chips, paging): suspense queries have no `placeholderData`, so a new key would flash the fallback. Every key change goes through `useTransition` or `useDeferredValue` so the old rows stay on screen while the next answer loads. This replaces the `placeholderData: keepPreviousData` the roster and Today use now. A review checklist item and an e2e check per filter catch a missing one.
- Leaf panels (a client page section, a sheet) may have their own `<Suspense>` with a fallback that is exactly their skeleton.

**Errors.**

- A suspense query throws to the nearest error boundary only when it has no cached data (TanStack's default `throwOnError` for suspense). So the first-load error moves from each screen's inline branch to the route's `error.tsx` with a `QueryErrorResetBoundary`, which keeps a Retry that resets the query. Its design must match each screen's current first-load error state.
- Background refetch errors with cached data on screen do not throw. Today's offline pill and Clients' inline retry stay inline code, reading the query's `error` and `isRefetchError`.
- `AppErrorBoundary` stays for unexpected throws. Provider retry rules are unchanged (no retry on 401, 403, 404).

**Waterfalls.** Several `useSuspenseQuery` calls in one component run one after another. A screen that needs several answers uses `useSuspenseQueries`, or sibling components each under its own boundary, or starts every query at the route's top with `usePrefetchQuery` before the first suspense read. Reviewers reject sequential suspense reads in one component.

**Static prerender.** With Cache Components on, Next prerenders client components at build time, where there is no session and no absolute API origin. The components that call suspense queries render only in the browser (the existing `mounted` gate, or a client-only boundary), so the build emits the `loading.tsx` skeleton and never runs a query.

**Native.** Native keeps its screens, stacks and `useQuery`. The shared hooks in `packages/app` expose their query options (`queryOptions` factories with the same keys), so web screens read them with `useSuspenseQuery` and native with `useQuery`, from one source. Moving native to suspense is not part of this ADR.

### 4. The rest of the recommendation, under "No device storage"

- **Dock prefetch.** The routes are static, so one prefetch per dock route at shell mount (or `<Link>` prefetching) replaces the loop in `use-dock-prefetch.ts` that re-arms on every pathname change.
- **Service worker.** Precaches the static route shells, the JS and CSS chunks, fonts and icons, keyed by build, so the home-screen icon opens with no network wait for the shell. It never caches per-user data: `/v1/*`, `/gate/*` and every response that carries a session are network-only and never stored. A new build's worker activates on the next navigation after it installs, and it deletes the old build's cache; the version skew plan uses Next's `deploymentId`.
- **No persisted query cache.** The evaluation's cold-open gain came in two parts: the service worker paints the shell from disk, and a persisted query cache paints the last-known data at once. Without device storage the second part is lost. A cold open from the icon shows the shell and the skeleton at once, then waits for the network for data (the 401, refresh and retry sequence on a stale access cookie). Data paints no sooner than it does today on a cold open; the gain is that the shell and skeleton no longer wait for the server and that tab switches cost no server request. The evaluation's optional single bootstrap call (refresh plus `me` and the unread count in one round trip) would cut that wait; it is a new API route and is not part of this ADR.

### 5. No flash of the wrong theme on load

With no server read, the static HTML carries no theme. The theme is set by the browser before first paint:

1. `themeBootstrapScript()` (`packages/platform/src/theme-mode.ts`) stays an inline script in `<head>`, before any body content. It reads the stored preference (`gymos.themePreference`, kept in a cookie that only the browser reads) or, for System, `prefers-color-scheme`, and sets `data-theme`, `color-scheme` and the `t_light` or `t_dark` class on `<html>` before the body is parsed. It already does all of this today.
2. Tamagui's theme CSS is emitted for both themes, scoped by the `t_light` and `t_dark` class on `<html>`, so the first paint follows the class the script set, whatever theme the static HTML was built with.
3. On hydration the client provider (`next-tamagui-provider-client.tsx`) takes its starting mode from `document.documentElement`'s `data-theme` instead of a server prop, so the first client render matches the page and nothing re-themes. The server no longer passes `initialTheme` or `systemScheme`; the `gymos.systemScheme` hint cookie is no longer needed and the script stops writing it.

**Unverified risk (from the evaluation).** That Tamagui in runtime mode draws the right theme from the `<html>` class alone, with no server `initialTheme` and no hydration mismatch, is not proven. If any component bakes a theme into its static markup (an inline colour, a theme class on an inner node), dark users would see light until hydration. The spike proves this before any rollout.

**The test that proves no flash** (Playwright, production build): for each of OS dark with System, OS light with System, forced light on a dark OS and forced dark on a light OS, open a coach route and the login page with every `_next/static/chunks` request held, so the page is painted but not hydrated. Assert the computed background of `<body>`, the shell's glass bar and one text colour match the expected theme. Then release the chunks and assert the same values after hydration and no React hydration warning. It runs in CI with the route skeleton tests.

## What this changes in ADR-0027

| ADR-0027 section                                                                                      | Under this ADR                                                                                                                                              |
| ----------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Decision 1: server renders shell and skeleton, checks session, prefetches `me` and `unread`           | **Superseded.** The shell and skeleton are built once as static HTML; the session check is the proxy's alone; `me` and `unread` load in the browser.        |
| Decision 2: screen in the client `layout.tsx`, `page.tsx` and `loading.tsx` render `null`             | **Superseded.** The screen is in `page.tsx`; `loading.tsx` draws the route's skeleton.                                                                      |
| Decision 3: browser fetch, first-visit loading state, 150 ms delay, cache on return visits            | **Kept**, with the mechanism changed to suspense queries and `<Activity>`. The 150 ms delay stays, done in the fallback.                                    |
| Decision 4: `useQuery`, not `useSuspenseQuery`                                                        | **Reversed** by the owner's ruling (section 3 above).                                                                                                       |
| Why not `useSuspenseQuery`                                                                            | **Answered**, not dismissed: transitions for key changes, error boundaries for first loads only, no sequential suspense reads, client-only data components. |
| Alternatives (`staleTimes.dynamic`, skip the await, server-render data)                               | **Still rejected.** `staleTimes` is not needed once routes are static; server-rendered data stays rejected for the reasons in Context.                      |
| Consequences: hard load fetches in the browser, cached return visits, nested routes after 16 December | **Kept.** Nested routes still follow after 16 December.                                                                                                     |

ADR-0027's status changes to "Superseded by ADR-0028" when the owner accepts this ADR.

## Plan

**Step 0: measuring spike (a branch that does not merge).** On a production build (`next build` and `next start`, and a Vercel preview), on the Pixel 6 baseline profile, measure before (`main`) against after (Today and Clients converted, root and coach layouts without cookies, both flags on):

- cold open with the refresh cookie but no access cookie and an empty browser cache: time to first paint, time to the skeleton, time to data, server requests;
- tab switch Today to Clients to Today: server requests, time to the screen, skeleton shown or not;
- the no-flash test above, and whether the build prerenders RN-web and Tamagui without errors.

The numbers and the decision to go on are reported to the owner before step 1. Files: `apps/web/next.config.mjs`, `apps/web/app/layout.tsx`, `apps/web/components/next-tamagui-provider.tsx`, `apps/web/components/next-tamagui-provider-client.tsx`, `apps/web/app/(coach)/layout.tsx`, `apps/web/app/(coach)/(today)/*`, `apps/web/app/(coach)/clients/(roster)/*`, `apps/web/app/(coach)/clients/layout.tsx`, a measurement script under `apps/web/e2e/`.

**Step 1: root and shell.** No cookies in the root layout or providers, theme from the script, brand under `'use cache'`, both flags on, the signed-out 404 and session gate in the proxy, the server prefetch deleted, the dock prefetch simplified, the no-flash test. Files: `apps/web/next.config.mjs`, `apps/web/app/layout.tsx`, `apps/web/components/next-tamagui-provider.tsx`, `apps/web/components/next-tamagui-provider-client.tsx`, `packages/platform/src/theme-mode.ts` and its test, `apps/web/app/(coach)/layout.tsx`, `apps/web/app/(coach)/coach-shell.tsx`, `apps/web/proxy.ts`, `apps/web/lib/proxy-matcher.test.ts`, `apps/web/lib/prefetch-coach.ts`, `apps/web/lib/has-session.ts`, `apps/web/lib/request-cookies.ts` and their tests, `apps/web/app/(coach)/use-dock-prefetch.ts`, `apps/web/lib/dock-prefetch.ts` and its test, a new e2e theme spec. The proxy change merges only on the owner's word (O147, O149).

**Step 2: top-level routes.** Today, Clients (roster), Notifications, Tools (deck) and Settings (account): screen into `page.tsx`, skeleton into `loading.tsx`, suspense queries with transitions on key changes, `error.tsx` per route. Files: `apps/web/app/(coach)/(today)/*`, `apps/web/app/(coach)/clients/(roster)/*`, `apps/web/app/(coach)/clients/layout.tsx`, `apps/web/app/(coach)/notifications/*`, `apps/web/app/(coach)/tools/(deck)/*`, `apps/web/app/(coach)/settings/(account)/*`, the query options and screen hooks in `packages/app/src/api/` and the screens' `use-*.ts` hooks, `apps/web/e2e/route-skeletons.spec.ts`. One route per PR.

**Step 3: service worker.** Files: the worker (hand-written in `apps/web/public/` or built from `apps/web/app/`), a registration component under `apps/web/components/`, `apps/web/app/manifest.ts`, headers in `apps/web/next.config.mjs`, an e2e check that `/v1/*` is never in its cache.

**Step 4: nested routes, after the 16 December weekly reset** (ADR-0027's timing). `apps/web/app/(coach)/clients/[clientId]/**`, `clients/new`, `settings/meal-planner`, `settings/nutrition`, `tools/meals`, `tools/targets`.

## Consequences

- **Static shells.** The shell and skeletons are files: a CDN on Vercel, disk or a CDN off it. No API call waits in front of the first byte. The Next server runs the proxy and serves files; its compute no longer grows with navigations.
- **Tab switches** need no server request once a route is prefetched, and `<Activity>` keeps recent routes' state.
- **Cold opens** paint the shell and skeleton sooner (from the service worker), but data waits for the network as before (no device storage). Instant data on a cold open would need either the persisted cache he declined or the bootstrap call.
- **Skeletons.** `loading.tsx` now draws the route's skeleton in the static HTML, so it must be sized by CSS media queries, not by `useWindowDimensions` after mount. Today and the roster choose phone or desktop in JS today, so their skeletons need per-screen work. The zero-layout-shift rule stays: every block the skeleton draws is marked and must sit within 1 px of the loaded screen's block (`apps/web/e2e/route-skeleton.ts`, `route-skeletons.spec.ts`).
- **Suspense discipline** is new code to review: transitions on every key change, boundaries per route, no sequential suspense reads, data components client-only.

### Risks the evaluation could not verify

- **Cache Components prerendering RN-web and Tamagui.** The build may raise prerender errors (current time, random values) in client components. The spike finds out.
- **Memory from routes kept mounted.** Hidden routes stay in the DOM; the roster was about 5,800 nodes at baseline, and Next keeps "a few" recent routes by an undocumented rule. The spike measures memory on the Pixel 6 profile.
- **Service worker update bugs.** Stale JS after a deploy is a known failure of installed web apps; the versioned cache, the activation rule and `deploymentId` above are the plan, and step 3 tests a deploy over an installed worker.
- **Tamagui theme without the server** (section 5).

### Needs the owner

- **New dependencies** (for example Serwist for the worker, if picked over a hand-written one) each need his OK in their own PR (AGENTS.md).
- **The sign-in proxy** (`apps/web/proxy.ts`) is an O147 and O149 exception: the step 1 PR merges only on his word.
- **This ADR** and every PR that carries an ADR edit merge only on his word.

## Revisit when

- The spike shows no gain over ADR-0027 on cold open or tab switch, or the build cannot prerender the shell.
- The no-flash test cannot pass without a server theme read.
- `<Activity>` memory on the baseline phone causes jank or reloads.
- Suspense key-change handling keeps regressing (filters flashing the fallback) in review or e2e.
- The owner reopens device storage (a persisted cache), or a bootstrap route is approved.
- Per-user data must be in the first HTML (for example a shared public page), or the native app moves to suspense.
- Next's next major makes `cacheComponents` and `partialPrefetching` the default and removes the flags (drop them from the config then).
