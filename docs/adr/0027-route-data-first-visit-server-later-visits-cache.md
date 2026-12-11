# ADR-0027: A coach route is drawn by its layout, and its data is fetched in the browser

- **Status**: Accepted (owner, 2026-12-12: "Accept ADR-0027, merge 443")
- **Date**: 2026-12-12
- **Relates to**: ADR-0018 (UI revamp program). Adds `docs/revamp/design/shared/design.md` section 9.57.

## Context

The owner tested the route skeletons and the dock prefetch on a production build: Clients showed its roster at once on a return visit, but Today showed its skeleton on every visit. His words: "today page always shows the skeleton then the cards, why?", then "this pattern should be global and apply to all routes", then "i like the hybrid approach then, like /clients".

Cause: Today's `page.tsx` was an async server page that awaited `GET /v1/today` on every visit. Next keeps no client-router copy of a dynamic page, so every visit went to the server and showed `loading.tsx` while it waited. Clients is drawn by a client `layout.tsx` from the React Query cache, which the router commits as soon as the route is known.

## Decision

Every top-level coach route works as Clients does:

1. The server renders the shell and skeleton HTML and checks the session; the coach layout prefetches `me` and `unread` once. No page prefetches its data on the server (Today's `dehydrateToday` and the unused roster prefetch are deleted).
2. The screen lives in its segment's client `layout.tsx`; `page.tsx` renders `null`; `loading.tsx` draws nothing, so Next commits the navigation at once and the dock's prefetch covers the route.
3. The screen fetches its data in the browser through its TanStack Query hooks. First visit: its own loading state (the same code as the loaded screen, boxes marked and tested to 1 px). Today's skeleton shows after 150 ms and no longer has to stay a minimum time once shown (owner, 2026-12-12: "Drop the minimum on first visit"; this changes the 400 ms minimum of Today design 4.1, O200). Later visits: the cached answer at once and a background refetch (provider `staleTime` 15 s).
4. The loading mechanism stays `useQuery` with each screen's own loading, error and retry states, not `useSuspenseQuery` with `<Suspense>`.

## Why not `useSuspenseQuery`

- Each screen's loading is not "show a fallback until data": Today keeps its skeleton at least 400 ms after 150 ms (4.1), the roster keeps last counts, and filters and searches keep the old rows on screen while the next answer comes. `useSuspenseQuery` suspends on every new key, so a filter or search change would flash the fallback unless every one is wrapped in `useTransition` or `placeholderData`; that is a rewrite of every screen's loading logic, not a wiring change.
- Error states and Retry live in the screens and their hooks (Today's offline pill, Clients' retry); moving them to `QueryErrorResetBoundary` boundaries changes behaviour per screen.
- Native shares these hooks; a Suspense-first design needs the same rewrite there for no gain.
- Suspense can be adopted per screen later without changing this ADR: the layout and cache arrangement is the same.

## Alternatives

- **`staleTimes.dynamic` in `next.config`.** Keeps a dynamic page's payload in the router cache for N seconds, for every route: stale for up to N seconds with no background refresh, and the skeleton again once it expires.
- **Keep the server page and skip only the await on client visits.** A client visit still waits for a server round trip, and the hard load needs an `RSC: 1` header check that is not a documented contract.
- **Server-render the data on every visit.** The owner's complaint.

## Consequences

- A hard load of Today now fetches its answer in the browser after hydration (before: with the HTML). Its skeleton shows after 150 ms if the answer is slower, as on every other screen.
- A return visit draws from the cache with no wait; data up to 15 s old shows, refreshed behind it. The deck's motion for a changed answer already exists.
- A layout that draws a screen is not unmounted between its pages. The routes' screens have no nested pages today; nested routes adopt the pattern after 16 December.
- Native is unchanged (its own screens and stacks).
