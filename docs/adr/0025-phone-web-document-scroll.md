# ADR-0025: Phone web scrolls the document, with one shared inset and clearance (B9)

- **Status**: Accepted (owner, 2026-12-11)
- **Date**: 2026-12-11
- **Amends (on acceptance)**: `docs/revamp/design/shared/design.md` section 9.33 ("One way a screen's column scrolls") and section 11 (safe areas, overscroll) for web under 1024 px. ADR-0018 and ADR-0022 are not changed.

## Context

Bug B9 is two reports from the owner's iPhone:

1. **Installed app (home screen):** headers sit under the status bar and the soft blur below it ("around 4 pixel"), and with `black-translucent` a dark band about 48 pt tall shows under the dock.
2. **Safari (not installed):** a solid band at the top, and scrolled lists stop at a hard edge under it instead of passing under Safari's bars.

The research note (`.agent-notes/bug-B9-research-opus.md`, on the owner's machine, not in the repo) traced both to how the web shell is built, and reproduced report 2 on an iOS 26.5 Simulator.

**What the code does today (main at `e51c0c5d`):**

- Every signed-in screen sits in a `height:100dvh; overflow:hidden` frame (`packages/app/src/features/shell/shell-frame.tsx`). The document never scrolls; each screen scrolls its own column in `GdScreenScroll` (`packages/app/src/glass-deck/gd-screen-scroll.tsx`), as section 9.33 rules ("One shared screen scroller", 2026-12-11). Each screen root is `position:absolute; inset:0; overflow:hidden` and draws its own sky (`packages/ui/src/glass-deck/sky-web-css.ts`, `.gd-sky{position:absolute;inset:0}`).
- The web `useSafeAreaInsets` (`packages/platform/src/safe-area.ts`) returns zeros. Today (`today-deck-layout.ts`, `pad.top: 0`), Clients (`clients-layout.ts`, `safeTop + 12`) and Inbox (`inbox-layout.ts`, same) therefore ignore the top inset on web. The dock (`use-gd-dock.ts` through `gdDockPlace`) sits `0 + 12` above the bottom, ignoring the home indicator. Tools, Account, check-in and the client page use `env(safe-area-inset-top)` in their own CSS with a 12 px or 8 px gap. Two methods, nothing shared.
- `apps/web/app/layout.tsx` sets `statusBarStyle: 'default'` and a white / `#0A0A0A` `themeColor`; `apps/web/app/globals.css` paints html and body `#f5f8ff` / `#0b1220`, not the sky's base (`#e4eceb` / `#0a2329`, `packages/ui/src/glass-deck/colors.ts`). Safari fills the bands at its bars with that body colour.

**Evidence:**

- Owner shot 1 (`default`, 428x926 pt, notch): an opaque light band to 47 pt, then a soft gradient into the content reaching the title's glyph top at about 61 pt; the dock about 12 pt from the bottom edge.
- Owner shot 2 (`black-translucent`): the title again at about 61 pt; a band about 48 pt tall under the dock in the html colour. The `100dvh` frame is one status bar short, matching [WebKit 316008](https://bugs.webkit.org/show_bug.cgi?id=316008) (bug report).
- iOS 26.5 Simulator, Safari, minimal pages: with an inner `100dvh; overflow:hidden` scroller, scrolled content is clipped with a hard edge at the band below the status bar and above the bottom toolbar; with the same content scrolling the document, it passes under both bars with Safari's edge blur. `env(safe-area-inset-top)` is 0 in portrait Safari, so `viewport-fit=cover` does not change this. Not run on iOS 27.x (no runtime on this Mac).
- A first fix, pull request 425 (closed 2026-12-11), shared one top clearance (`GD_STATUS_BAR_GAP`, tuned with the owner on his iPhone through 4, 36, 24, 12, 16, 24 and 18 px), read the top inset on web with a probe, set `black-translucent` and used `100vh` in standalone. It fixed headers at rest in the installed app, but not report 2.

**Platform facts (sources):**

- `viewport-fit=cover` lays the page edge to edge; pages pad by `env(safe-area-inset-*)`, and the inset area is filled with the html/body background. [WebKit, Designing Websites for iPhone X](https://webkit.org/blog/7929/designing-websites-for-iphone-x/); [MDN `env()`](https://developer.mozilla.org/en-US/docs/Web/CSS/env); [CSS Environment Variables](https://drafts.csswg.org/css-env-1/).
- `apple-mobile-web-app-status-bar-style`: with `black-translucent` "the web content is displayed on the entire screen, partially obscured by the status bar" (Apple, [Safari HTML Reference](https://developer.apple.com/library/archive/documentation/AppleApplications/Reference/SafariHTMLRef/Articles/MetaTags.html)). The style is fixed at install time: [WebKit 260508](https://bugs.webkit.org/show_bug.cgi?id=260508), [WebKit 316008](https://bugs.webkit.org/show_bug.cgi?id=316008) (bug reports, not docs).
- Since iOS 26 every site added to the Home Screen opens as a web app ([WebKit, Safari 26.0](https://webkit.org/blog/17333/webkit-features-in-safari-26-0/)).
- In installed web apps since iOS 26.1 the status bar stays drawn, and on iOS 27.2 a frosted blur bar covers the top, measured by one reporter at about 20 px below a 47 px inset; `env() + 4px` did not clear it ([WebKit 301994](https://bugs.webkit.org/show_bug.cgi?id=301994), reopened by an Apple engineer; the depth figure is a reporter's comment, **community evidence**). No API exposes the depth. Related open regressions: [WebKit 301108](https://bugs.webkit.org/show_bug.cgi?id=301108), [WebKit 305546](https://bugs.webkit.org/show_bug.cgi?id=305546).
- iOS 26 Safari appears to ignore `theme-color` and tints its bars from the page background or a fixed or sticky element at the edge: a WebKit engineer in [WebKit 301756](https://bugs.webkit.org/show_bug.cgi?id=301756) (bug report) and Ben Frain's [write-up](https://benfrain.com/ios26-safari-theme-color-tab-tinting-with-fixed-position-elements/) (**community**). [MDN theme-color](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/meta/name/theme-color).
- `dvh` follows the browser's bars; `svh` and `lvh` are stable ([web.dev, viewport units](https://web.dev/blog/viewport-units); [CSS Values 4](https://www.w3.org/TR/css-values-4/#viewport-relative-lengths)). [MDN `display-mode`](https://developer.mozilla.org/en-US/docs/Web/CSS/@media/display-mode) tells standalone from a tab.
- Apple HIG: content and controls stay inside the safe areas, backgrounds run to the edges ([Layout](https://developer.apple.com/design/human-interface-guidelines/layout)).
- React Native Web's `ScrollView` draws `stickyHeaderIndices` children as `position: sticky` (`react-native-web` 0.21.4, `dist/exports/ScrollView/index.js`, `styles.stickyHeader`), so the pins in Clients and Inbox are already CSS sticky.

## Decision

The owner's rulings of 2026-12-11, recorded here:

1. **On web under 1024 px the document is the scroller** (the note's Option B). Content scrolls under Safari's top and bottom bars with the system blur, and Safari's toolbar can collapse. The sky and the dock are fixed to the viewport; pinned plates and panes are CSS sticky; no Glass Deck screen scrolls inside its own boxed scroller on phone web.
2. **One generic mechanism for every route**, owned by the shared shell frame and the shared screen scroller, not per-route patches. Screens adopt it; they do not reimplement it.
3. **Installed app: `apple-mobile-web-app-status-bar-style: black-translucent`** (the owner likes the sky under the status bar). Headers at rest start at the top safe area plus the screen's own approved spacing, with **no extra gap** for the frosted blur iOS 27 draws below the status bar (owner ruling 1 below: Apple has fixed that blur in Safari 27.3 beta).
4. **The web dock clears the bottom inset** (home indicator), in this work.
5. **The installed app fills the screen**: no band under the dock.
6. **Native (Expo) keeps its own safe-area path** (`react-native-safe-area-context`, `safe-area.native.ts`); nothing changes there.
7. **Desktop (1024 px and up) is unchanged**: the `100dvh` frame, the inner scrollers and the sidebar shell stay as they are.

How the mechanism works (the shared places, by file):

- **One inset source.** `apps/web/app/globals.css` publishes `--gd-safe-t: env(safe-area-inset-top, 0px)` and `--gd-safe-b: env(safe-area-inset-bottom, 0px)` on `:root`. There is no gap constant and no `--gd-top-clear` (owner ruling 1): the clearance is `--gd-safe-t` itself. The web `useSafeAreaInsets` reads the same `env()` values with a probe after hydration (pull request 425's approach, extended to the bottom), so JS layouts never assume 0. No screen on the shared layer names `env(safe-area-inset-*)`.
- **The frame.** `shell-frame.tsx` under 1024: in normal flow, `min-height: 100%` of a full-height html/body, no `overflow:hidden`, no `100dvh`. From 1024: as today. The signed-out windows (`features/auth/auth-frame.tsx`, `features/not-found/not-found-deck-screen.tsx`) follow the same rule.
- **The screen layer.** One shared stylesheet (next to `gd-screen-scroll-web-css.ts`) defines the screen root and column classes: under 1024 in flow and unclipped; from 1024 the absolute, clipped boxes screens use now. Screens swap their own root and `.col` rules for these classes.
- **The scroller.** `GdScreenScroll` keeps its props. Under 1024 on web its CSS makes it unclipped and auto-height, so the window scrolls; its content starts at `--gd-safe-t` and ends at `--gd-safe-b + 96` (dock) or `+ 12` (bar) as now. A web-only hook (`use-gd-document-scroll.ts`, with a no-op `.native.ts`) binds to the window while `(max-width: 1023.98px)` matches and to the element otherwise, and gives the screen the same interface it has now: `onScroll` gets an event shaped like React Native's (`contentOffset.y` = `scrollY`, `contentSize`, `layoutMeasurement`), the ref's `scrollTo({ y })` scrolls the window, `onLayout` reports the viewport. Screens that read a DOM element's `scrollTop` (Tools) read the hook instead. The scroll owner is chosen in CSS by a media query, so the server render matches.
- **Pins.** Sticky children pin at `top: var(--gd-safe-t)` under 1024, the same line a header sits on at rest. The "Round only while pinned" cut (`data-gd-pin`) has no scroller edge to round under 1024 and is not applied there; what shows above a pinned plate is open question 2.
- **Fixed layers.** Under 1024 the sky is `position: fixed`, sized to the large viewport (`100lvh`) and at `z-index: -1` inside the screen root's own stacking context (built in `gd-screen-web-css.ts`, not `sky-web-css.ts`). iOS 26 Safari paints a solid band at its bars from a viewport-constrained (fixed or sticky) element at the viewport's edge (a WebKit engineer, [WebKit 301756](https://bugs.webkit.org/show_bug.cgi?id=301756) comment 2); WebKit's sampler skips a fixed box the size of the viewport whose z-index is negative (`NegativeZIndex` in `LocalFrameView::fixedContainerEdges`, [source](https://github.com/WebKit/WebKit/blob/main/Source/WebCore/page/LocalFrameView.cpp)), so content slides under the bars over the real sky. Checked on the iOS 26.5 Simulator in Safari and installed (owner ruling 5 below); the dock (`packages/app/src/glass-deck/gd-dock.tsx`) is `position: fixed` at `bottom: calc(var(--gd-safe-b) + 12px)`, and the Clients scrubber (`gd-scrubber.tsx`) is fixed beside the column. The sheet and menus are fixed already.
- **The bands.** html and body take the sky's base colour per theme (`#e4eceb` / `#0a2329`), so whatever the bars, the rubber band or a view transition reveal matches the sky. `themeColor` in `layout.tsx` and `background_color` / `theme_color` in `apps/web/app/manifest.ts` take the same colours (Android Chrome tints its bar from them; iOS 26 ignores `theme-color`).

**Exceptions** (no document scroll under 1024, but they take the shared clearance, dock inset and fill): Today's phone deck (it does not scroll); the client page, whose content scrolls inside its full-size glass card (section 9.33 named exception; ruling O329); and the screens not yet rebuilt in Glass Deck (`old-screen-frame.tsx`, `app-screen.tsx`: `/clients/new`, the vitals, goal and dietary tasks, journey, history, meal plan, plan, `/tools/meals`, `/tools/targets`, `/settings/meal-planner`), which get document scroll when they are rebuilt on `GdScreenScroll` (open question 3).

## Alternatives considered

- **Option A of the note: shared insets, a sky-coloured band, inner scrollers kept.** Small, and fixes the installed app at rest and the dock. Rejected as the end state: in Safari, scrolled content still stops at a hard edge under the status bar and the toolbar never collapses; the owner wants content under the bars. Its shared-inset part is delivery step 1 below, so nothing is thrown away.
- **Status-bar style `default` or `black`.** The system draws an opaque band and no content goes under it; shot 1 shows `default`'s white band fading over the headers. The owner prefers the sky under the bar. `black-translucent` costs white glyphs on the light sky (risk below).
- **`theme-color` to paint the band.** iOS 26 Safari appears to ignore it (WebKit 301756; community write-up), and in a translucent installed app there is no band to paint. Kept only aligned to the sky for Android.
- **Content under Safari's bars from an inner scroller.** Not possible: the simulator repro shows only the document's own scroll is drawn under Safari's chrome.
- **Per-route fixes.** Rejected by the owner: two methods already drifted apart (JS insets of 0 against CSS `env()`).

## Consequences

**Easier:** one inset model on web; Safari behaves like a native app (content under the bars, collapsing toolbar); the installed app fills the screen; the dock clears the home indicator; a later iOS change to the blur is a one-constant retune.

**Harder, and the risks each delivery step must handle:**

- **Scroll handlers.** Every `onScroll` that today reads a `ScrollView` (Clients `use-clients-screen.ts`, Inbox `use-inbox-screen.ts`) or a DOM element (`use-tools-motion.ts` with `tools-pane.ts`) moves to the window through the shared hook. A screen that bypasses the hook silently stops tracking.
- **`stickyHeaderIndices`.** Sticky now resolves against the viewport, not the scroller: the pin line must be `--gd-safe-t`, and no ancestor under 1024 may set `overflow` other than visible, or sticky silently stops working.
- **`scrollTo`.** Clients (`scrollTo` in `use-clients-screen.ts`), Inbox (`use-inbox-screen.ts`), check-in (`use-check-in-screen.ts`) and auth (`use-auth-screen.ts`) call `scrollTo` on the ref; the hook maps it to `window.scrollTo`.
- **Scroll restore.** `clients-scroll-store.ts` and the "back to where it was" jump (`backTo`, `clientsKept`) must restore the window's offset, and opening or closing a client must not let the Next.js router scroll the window to the top (navigate with `scroll: false` there).
- **List windowing.** `use-gd-list-window.ts` gets the window's offset and height; the Clients phone column's offset already includes the title and plate (its overscan of six covers that). Safari's collapsing toolbar changes `innerHeight` while scrolling; layout heights that feed windowing and `clientsLayout` must use a stable height (`lvh` or the larger measured one) so a toolbar collapse does not re-lay the list.
- **Pin logic.** `gdPlatePinned` (`packages/ui/src/glass-deck/gd-search-spec.ts`) and `toolsPaneStuck` keep their formulas, since the content's top padding moves the title and the pin line by the same amount; tests must prove it.
- **View transitions.** The route transition (`shell-styles.ts`) snapshots the viewport; the old route's scroll offset and the new route's top must not jump. The pinned view-transition names (`shell-pinned`, `shell-pinned-glass`) now name sticky elements.
- **Keyboard with fixed elements.** iOS moves or hides fixed elements when the keyboard opens; check the search plate (sticky), check-in fields, the dock's "away" state during a form (check-in 5.23) and the sheet.
- **Gestures.** With the document scrolling, drags must keep their `touch-action` so Safari does not scroll the page or collapse its toolbar mid-drag: the scrubber (`none`), Inbox swipe to mark read (`pan-y`), sliders.
- **Overscroll.** Section 11's "overscroll is off on the body" and `overscroll-behavior: contain` on the scroller no longer apply under 1024. iOS rubber-banding reveals html's colour (the sky base after this change); Android Chrome would gain pull-to-refresh unless html sets `overscroll-behavior-y` (open question 4).
- **Time-of-day sky.** The sky's base colour depends only on the theme; the pools move by the hour. The overscroll and bar bands show the base, not the pools, so the band can differ slightly from the sky behind the top of the content at some hours. Judged by eye on the phone.
- **iOS updates.** The blur depth is not exposed by any API; until Safari 27.3 ships, an installed app on iOS 27.2 may show the blur over the top of a header (owner ruling 1). The status-bar style applies only to a fresh install, so testers must delete the old icon.
- **`black-translucent` glyphs** are always white, which may be hard to read on the light sky in the light theme.
- **Native.** The shared files (`GdScreenScroll`, the layouts) also run on native; every web-only part sits in CSS or a `.ts` / `.native.ts` split, and the Expo build must pad exactly as before.

**Revisit when:** WebKit fixes 301994 or iOS changes the blur depth (check the installed app on the release); Safari starts drawing inner scrollers under its bars; document scroll drops frames on the low-end Android floor; or the old screens are all rebuilt (drop the exception).

## Verification plan

**On the owner's iPhone (iOS 27.x), installed (old icon deleted, then Add to Home Screen) and in Safari, light and dark:** Today; Clients at rest, scrolled, plate pinned, scrubber drag, open a client and back (position restored); Inbox (pinned plate, swipe to mark read); Tools (results pane pinned); Account; check-in (fields with the keyboard open, the dock away); the client page (card, menu); the sheet; sign-in and the hand-off into Today; 404; one old task screen (`/clients/new`) for no regression. For each: headers clear of the bar and its blur at rest; content passes under the bars when scrolled (Safari also collapses its toolbar); no band at the top or bottom; dock clear of the home indicator. Each picture carries a probe line with `env(safe-area-inset-top/bottom)`, `innerHeight`, `screen.height` and `display-mode`. The gap is tuned here.

**Android Chrome (a real phone):** the same routes; toolbar collapse; no pull-to-refresh (or as the owner rules); the status bar colour; insets.

**Desktop and tablet (1024 px and up):** unchanged. Playwright screenshots at 1440x1000 and 1100x760 before and after each step, compared pixel for pixel; an iPad in landscape keeps the desktop layout.

**What automated checks can cover:** unit tests for the hook (event shape, `scrollTo`, rebinding when the media query flips, the `.native` no-op), the stylesheet strings (`gd-screen-scroll-web-css`, sky, dock), the clearance constant and the inset probe; Playwright Chromium at 390x844: the document is the scroller (`document.scrollingElement.scrollTop` moves, the column does not), sticky plates stop at the clearance line, the dock and sky stay fixed, Clients restores its offset; the desktop screenshot diff; `pnpm --filter @gymos/web build` and the iOS Metro export for native.

**What they cannot cover:** the iOS status bar, its blur, real `env()` insets (0 in Chromium and Playwright WebKit), standalone mode, Safari's toolbar collapse and edge blur, and the keyboard with fixed elements. The iOS 26.5 Simulator can show Safari's behaviour and standalone on 26.5, not iOS 27. The owner's phone is the final check.

## Delivery plan

Small PRs in order, each linking this ADR, one fresh review each. The design doc edits ride with the step that changes the behaviour.

1. **Shared insets, clearance, status bar, fill and dock (no scroll change).** `apps/web/app/layout.tsx` (`black-translucent`, `themeColor`), `apps/web/app/manifest.ts`, `apps/web/app/globals.css` (`--gd-safe-t`, `--gd-safe-b`, html and body in the sky base), `packages/platform/src/safe-area.ts` (web probe, top and bottom), `packages/app/src/glass-deck/use-gd-dock.ts` (bottom inset); every phone header starts at the top safe area: `today-deck-layout.ts`, `clients-layout.ts`, `inbox-layout.ts`, `tools-web-css.ts`, `account-web-css.ts`, `check-in-web-css.ts`, `client-page-web-css.ts`, the auth and 404 frames; full-height windows in standalone (`shell-frame.tsx`, `auth-frame.tsx`, `not-found-deck-screen.tsx`). Starts from the closed pull request 425's branch. Shared `design.md` section 11 updated. **Done when:** on the owner's installed iPhone every header clears the bar and the blur at rest, the dock clears the home indicator and there is no bottom band; Safari and desktop show no regression; native unchanged; tests for the probe and the fill.
2. **The document-scroll mechanism, proved on Account and 404.** `shell-frame.tsx`, `full-viewport-frame.tsx`, `gd-screen-scroll.tsx`, `gd-screen-scroll-web-css.ts`, the new shared screen-root stylesheet, `use-gd-document-scroll.ts` (+ `.native.ts`), `packages/ui/src/glass-deck/sky-web-css.ts` (fixed), `gd-dock.tsx` (fixed), `globals.css` (overscroll), then `account-screen.tsx` / `account-web-css.ts` and `not-found-deck-screen.tsx` adopt it. Shared `design.md` sections 9.33 and 11 amended for web under 1024. **Done when:** in Safari, Account's content scrolls under both bars with the edge blur and the toolbar collapses; installed, it passes under the status bar; the desktop screenshot diff is empty; the hook's unit tests pass; the Expo export builds.
3. **Clients.** `clients-column.tsx`, `clients-layout.ts` (column top 0, stable height), `use-clients-screen.ts` (scroll, `scrollTo`, restore, pin, list window), `use-clients-scrubber.ts` and `gd-scrubber.tsx` (fixed), the open-client navigation (`scroll: false`). **Done when:** the Clients rows of the verification plan pass on the phone and in Playwright, including the restore after a client.
4. **Inbox.** `inbox-column.tsx`, `inbox-layout.ts`, `use-inbox-screen.ts`, `use-inbox-swipe.ts`. **Done when:** pinned plate, swipe to mark read and the return-to-head jump work in Safari and installed.
5. **Tools.** `tools-screen.tsx`, `tools-web-css.ts` (`.res` sticky at the clearance), `use-tools-motion.ts` and `tools-pane.ts` through the hook. **Done when:** the results pane pins at the clearance and its fill follows the scroll.
6. **Check-in.** `check-in-screen.tsx`, `check-in-web-css.ts`, `use-check-in-screen.ts`. **Done when:** fields work with the keyboard open, the dock goes away and comes back, and the scroll-to-top after save lands.
7. **Sign-in.** `auth-frame.tsx`, `auth-stage.tsx`, `use-auth-screen.ts`. **Done when:** sign-in scrolls the document under 1024 and the hand-off into Today still runs (its overlay stays fixed).

The old screens join when each is rebuilt on `GdScreenScroll`; no step touches them beyond step 1.

## Owner rulings (2026-12-11)

1. **The gap.** No gap or clearance constant (owner, 2026-12-11, replacing the open ruling). A header starts at the top safe area plus the screen's own approved spacing. The heavy blur in installed web apps is an Apple bug that Apple has fixed in beta: "Fixed an issue where Home Screen web apps showed an overly pronounced blur at the top of the screen. (190659242)", Safari 27.3 Beta Release Notes, Web Apps, Resolved Issues, released December 7, 2026 (27.3 beta 20626.1.29), for iOS 27.3 beta: https://developer.apple.com/documentation/safari-release-notes/safari-27_3-release-notes. The owner's iPhone is on iOS 27.2.1; revisit when 27.3 ships.
2. **Above a pinned plate.** Rows stay visible: they scroll on above the pinned plate, between it and the status bar. No frosted band.
3. **Old screens.** They keep their inner scroller until each is rebuilt in Glass Deck.
4. **Overscroll on phone web.** Keep iOS's rubber band (it shows the sky base). Turn off Android's pull-to-refresh without turning off iOS's rubber band. Step 2 checks the method on both devices: `overscroll-behavior` also stops the rubber band in Safari 16 and later.
5. **The sky behind Safari's status bar.** In a Safari tab the real sky shows behind the status bar and content slides under it, as in the installed app; no solid or sky-coloured band (owner, 2026-12-11: "i dont want a brand/solid color i want the sky itself and i want content to slide through it, kinda like the translucent fix"). Built with the negative z-index above; the sky keeps its approved look and stays fixed.
