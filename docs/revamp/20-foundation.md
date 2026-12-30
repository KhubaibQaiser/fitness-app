# Phase 2: foundation

Shared layers every screen builds on. Owned paths are in [README §6](README.md#6-file-ownership-and-change-lanes-conflict-prevention); a task never edits outside them. Each task also meets the global definition of done ([README §8](README.md#8-global-definition-of-done-every-task)).

Order: F1 first. Then F2, F3, F4 and F8 in parallel. F5 after F2–F4, F9 after F2 and F4, F6 after F5 and the F7.1 and F7.2 slices, F10 after F6 and F7.3. F7 runs from U2 onwards, one slice per PR.

"Install" lines name the only packages a task may add. Under rulings O5 the run allows those with a confirmation; any other dependency stops the builder, and the parent takes it to the owner.

---

## F1: Tokens, themes and runtime tenant theming

- **Goal:** one generated Floodlight token source for web and native, with the Sunflower brand derived at runtime from one hex per tenant.
- **Depends on:** U4.
- **Evidence:** ADR-0019; [`reference/tokens.md`](reference/tokens.md) §2, §4.3, §5.2, §6.3–6.4, §11; [`reference/tokens.floodlight.json`](reference/tokens.floodlight.json).
- **Also owns:** `packages/platform/src/theme-mode*` (follow system, three states) and the provider files the runtime theme needs: `packages/app/src/provider/**`, `apps/web/components/next-tamagui-provider*`, and the theme part of `apps/mobile/src/mobile-providers.tsx`. F2 edits the font part of that file after F1 merges.
- **Requirements:**
  1. **Three layers:**
     - Primitives in `tokens.color`.
     - Semantic keys per theme (`bg`, `fg`, `border`, `action`, `focus`, `status.*`, `accent.*`, `viz.*`, `scrim`, `glass.*`), flattened for Tamagui (`$bgCanvas`, `$statusDangerWashText`).
     - `border.controlStrong` (neutral.700 in light, neutral.400 in dark; `$borderControlStrong`) is the control border on `bg.raised` and on glass, and the edge the high-contrast fallback draws. `border.control` stays for controls on `bg.canvas`, `bg.surface` and `bg.field` (F1's approved follow-up, O55). F1 adds the key to the token JSON and to `tokens.md` §6.3, and its code PR proposes how a control picks it on those surfaces.
     - Component tokens. `tabBar.itemSelected` uses the wash-text tone on the wash pill, because the brand text on the wash is under 4.5:1 (F3's approved mock, O52). The wash pill is web's; on native the selected tab is each system's own (O125).

     Values come from `tokens.floodlight.json`. No hand-typed hex outside the generated module.

  2. **Themes:**
     - `light` and `dark`.
     - `light_glass` and `dark_glass` sub-themes that override only `chromeBg`, `chromeBorder` and `sheetBg`.
     - Drop `light_client` and `dark_client` (T9).
     - Keep a `legacyAliases` block (old name → new name, `tokens.md` §2.2) for the length of the track; Q5 deletes it.
  3. **Theme mode:** follow the system by default; the stored override is System, Light or Dark (S11 builds the control). Dark is the reference design. Both modes pass the contrast test below.
  4. **Runtime tenant brand** (`tokens.md` §2.4, steps 1–8):
     - `deriveBrandTheme(hex)` returns action fill, on-colour, hover and pressed, text-safe per mode, wash and wash text per mode, the border flag and the collision report.
     - Hover and pressed step darker, unless that would drop the label under 4.5:1; then both step lighter. A brand that can't step darker (pure black) steps lighter (O73, built in F1r).
     - An invalid hex throws at the manifest boundary.
     - The red-brand policy (T5) switches actions to inverse neutrals.
     - Apply it at runtime: verify Tamagui 3's runtime theme API, or use CSS variables on web. Record which one, with a working spike, in the PR.
     - On a phone, a brand read that lands within 2 seconds is applied at that launch; otherwise the interim fallback shows (the last brand the phone read, else the built-in brand, with the cause logged; interim until F1p ships, O131) and the read applies on the next launch; iOS may serve the cached answer for up to 5 minutes (the API's `max-age`), and web picks a change up on a page load within 5 minutes (the server's cache).
     - Component tokens follow the derived brand (F5 kit sheet notes, O66), in F1b: `component.button.primary.bg` is `{action.bg}`, ultramarine in the reference JSON, so F1b maps it and the other `action.*` keys to the derived brand values (ADR-0019 decision 3). `component.input.borderFocus` is `{focus.ring}`, and it follows F3's ring, the brand's text-safe tone, not ultramarine.
  5. **Guardrails** enforced in code and tested: a tenant cannot set `bg`, `fg`, `border`, `status`, `accent`, `viz`, `glass` or `scrim`.
  6. **Sunflower:**
     - `infra/tenants/pilot.json` brand changes from `#1D4ED8` to `#FACC15` (CODEOWNERS: owner review).
     - The GymOS default brand is also `#FACC15`.
     - A test asserts the derived values in ADR-0019: fill `#FACC15`, ink label at least 11:1, light text-safe at least 4.5:1, wash, border required on light. If the generated hex differs from the ADR, update the ADR in the same PR.
  7. **Rule D1:**
     - No semantic UI token resolves to a volt step; volt appears only under `viz.*`. The approved token sheet (rulings O52) drops the `accent.volt.*` keys, and the milestone highlight uses `accent.aqua.*`.
     - Warning fills use amber step 500 or darker. Approved (O52): `status.warning.solid` is amber.500 in both modes, with a 1px `status.warning.border` on light surfaces. The light warning wash stays amber.100: it is a pale wash under an icon and a word, not a fill.
     - A test fails on violations.
  8. **Elevation tokens:** light uses border plus soft shadow on every platform, iOS cards included (O120, which replaces N9's no-shadow rule on iOS); dark uses surface steps and no shadows. Overlays (popovers, menus, dialogs and the side sheet) keep the overlay shadow in dark too (F5 kit sheet, O66): `primitive.elevation.overlay` has only a light `$value`, with the dark `rgba(0,0,0,0.65)` in its `$description`, so F1b gives it a real dark value in the generated module and F1c moves it into the token JSON.
  9. **Bundle:** import only the themes in use; `@tamagui/themes` (75 KB web) leaves the bundle if it's no longer needed.
  10. **Width ranges (rulings O8):** add tablet and desktop ranges to `packages/ui/src/breakpoints.ts` and the Tamagui media config, next to the existing `md` (kept until screens stop using it; Q5 removes it if unused). Approved with the token sheet (O52): phone below 744 px, tablet 744–1199 px, desktop 1200 px and up, so the iPad mini in portrait (744 pt) and the 11-inch iPad in landscape (1194 pt) both land in the tablet range. The owner approved these edges knowing their effects: web at 768–1199 px moves from today's desktop layout (`md` starts at 768 px today) to the tablet one, and the 12.9- and 13-inch iPads in landscape (1366 pt) get the desktop layout. The iPad Pro 11-inch (M4) in landscape (1210 pt) and a 1280 dp Android tablet in landscape get the desktop layout too.
  11. **Reference doc:** replace `docs/design-system-reference.md` with the Floodlight reference: layers, semantic table, usage rules (D1, glass where and where not, status never by colour alone), and how to add a tenant.
- **Mock:** token sheet. Scales; semantic swatches light and dark with contrast ratios; Sunflower action states; status chips; viz palette; one glass sample; the width ranges. Owner approves. Follow-up (rulings O53, approved in O55): the sheet checks control borders on raised and glass surfaces and adds `border.controlStrong`, because today's `border.control` is under 3:1 on dark `bg.raised` and on glass. The approved F5 kit sheet changes three of its drawings (O66): status chips use the chip role, 12/16 at weight 600 (the sheet drew 13 px); button labels use weight 600 (it drew 650); and in dark the severe-allergy chip has a 1px `status.danger.border` (it drew none). The page carries a note at that chip.
- **Done when:**
  - The global conditions hold.
  - A contrast test computes every text and background pair in `tokens.md` §6.3–6.4 for light and dark: body text at least 4.5:1; placeholders at least 4.5:1; large text and graphics at least 3:1; dark cards distinguishable from the canvas by surface step.
  - The same test computes each control border against the surface it sits on, at 3:1 or more: `border.control` on `bg.canvas`, `bg.surface` and `bg.field`, and `border.controlStrong` on `bg.raised` and on sheet and chrome glass at worst case. A glass figure rounds the blended colour to 8-bit channels before the ratio is taken (O55).
  - The `deriveBrandTheme` tests cover the sample tenants in `tokens.md` §2.4 (pilot, rose, sunflower, green, teal, blush, black, orange).
  - Screens still render through the legacy aliases (screenshot spot check of Home, hub and plan editor on web and iOS).
- **Reviewer focus:** hand-typed colours, tenant overrides leaking into reserved tokens, a missing throw on an invalid hex, theme mode not following the system.

## F1p: Brand reads that fail

- **Goal:** when the app can't read a gym's brand colour, coaches keep seeing their own gym's brand through network blips, while definite problems stop being silent and every failure becomes visible (rulings O131, on the owner's plan in O108).
- **Depends on:** F1r and F1c (merged). Built after F6, as its own task, when the owner says start, and before any second gym's brand goes live.
- **Install:** none.
- **Requirements:**
  1. **Network blips keep the last brand.** No network, no answer within the 2-second limit, or a server error: a phone shows the last brand it read, retries quietly when the app returns to the foreground (at most every 5 minutes), and applies a good answer on the next launch (O107). The web server serves the last good answer for up to a day when a refresh fails, instead of the built-in brand.
  2. **An unknown gym is an explicit error.** The public config answers an unknown slug with an explicit "no such gym" answer, not the built-in brand. The phone then shows the built-in brand and forgets its stored brand, because a wrong gym must never keep a real gym's brand. **A request that names no gym keeps working as today and gets the GymOS default** (every client sends none today).
  3. **A bad colour can't ship.** The API refuses to start with a tenant manifest whose brand colour isn't `#RRGGBB`.
  4. **Failures are reported.** Each failure is reported to a small GymOS API endpoint and kept as a count per gym per day, with no personal data: the gym, the cause and the app version. **The endpoint is rate-limited**, because a phone reports before sign-in. Server logs keep naming the operation, the gym or host and the cause, never secrets.
  5. **A stored brand expires.** A phone drops a stored brand older than 30 days without a fresh read.
  6. **Issue #220:** the splash signal is tied to its own launch, a late failure has a test and logs its cause chain, and the "never waits forever" wording is exact.
- **Tests:** every failure case on phone and web (no network, timeout, server error, unknown gym, no gym named, malformed answer, invalid colour, unreadable or corrupt storage, a throw while applying, an expired stored brand, the foreground retry, the report's rate limit), with fixed clocks and an injected network; a negative test for the report endpoint's limit. It touches `packages/contracts`, so the whole workspace's checks run.
- **Mock:** none (no visible change).
- **Done when:** the global conditions hold; each requirement has a test that fails before; the PR names the contract change.

## F2: Typography, RTL readiness and formatters

- **Goal:** one type system on every platform, layouts ready for right-to-left, and one formatter per fact so dates, units, adherence and status read the same everywhere.
- **Depends on:** F1.
- **Evidence:** `tokens.md` §10; critique §6 (RTL, locale), bugs 3, 4, 7, 13, 16 and 18, N7 and N8.
- **Install:** Archivo static instances (width 112 and 125, weight 700) for native, Noto Nastaliq Urdu, Noto Naskh Arabic. Inter is already present.
- **Requirements:**
  1. **Faces:**
     - Inter: UI and numbers, with tabular figures on the token set's tabular roles (hero numbers, stats and data) and in tables (approved type sheet, rulings O52).
     - Archivo expanded: display and hero numbers.
     - Noto Nastaliq Urdu: Urdu reading and headings.
     - Noto Naskh Arabic: dense Urdu UI.
     - Roboto Mono is removed (T8).
     - The Urdu fonts load only when the Urdu locale is active, so English users pay no bundle cost (web `unicode-range`; native on-demand load).
  2. **Scale:** the role scale in `tokens.md` §10.3 plus the token set's `bodyStrong` role, per platform: web desktop and phone, iOS text styles with Dynamic Type, Android sp. Phone web inputs are 16 px, so iOS Safari doesn't zoom. Per-locale line height: Nastaliq reading 2.0×, headings 1.8×, Naskh UI 1.6×, chips 1.5×. Approved with the type sheet (O52): web below 744 px uses the phone sizes; from 744 px up, tablets included, it uses the desktop sizes, with 16 px inputs on touch screens. Chips stop growing at 1.6× on iOS and Android (the token set's `maxFontSizeMultiplier`). The Urdu size delta (+2) applies on native too, scaled with the text size.
  3. **Font gate (N8):** the first native screen renders in Inter. The splash holds until fonts load; a font load failure is logged and visible, not silent.
  4. **Label fit (N7):** text components never break mid-word. Controls that can't fit a label on one line at the default size switch layout (F5 handles segmented controls).
  5. **RTL-ready:**
     - `<html lang dir>` on web, from the locale.
     - A lint rule in `eslint.config.mjs` (F2 owns that edit) bans physical direction props in `packages/app` and `packages/ui`: `marginLeft`/`Right`, `paddingLeft`/`Right`, `left`, `right`, `borderLeft*`/`borderRight*` and the corner radii. `textAlign` values are outside the rule (one `textAlign="right"` exists in `nutrition-criteria/criteria-row.tsx:39`); Q3's RTL smoke checks text alignment.
     - Convert the existing uses: 36 in 15 files, measured on 2026-11-23 (`pace-slider.tsx` 10; `weight-chart-layout.ts` 4; `app-shell.tsx` 4; 2 each in `weight-chart.tsx`, `notification-row.tsx`, `gymos-sheet.tsx`, `form-field.tsx`, `client-hub-more-menu.tsx` and `auth-hero-column.tsx`; 1 each in `pace-slider-math.ts`, `vitals-entry-skeleton.tsx`, `client-journey-map.tsx`, `client-hub-skeleton.tsx`, `check-in-detail-skeleton.tsx` and `auth-form-column.tsx`). Re-count at the start; the PR lists every file.
     - **One-time ownership exception:** F2 may edit those files, and only their direction props. No other task is active in them while F2 runs (F3, F4 and F8 own none of them), and their later owners (F5, F6, F9, F10, S01, S04, S05, S07, S09) start after F2 merges.
     - Directional icons get a mirror flag, which F5 applies.
     - Digits stay Western (T7).
  6. **Formatters** in `packages/app/src/lib/format/` (new), with hoisted `Intl` instances and locale en-PK:
     - **Dates.**
       - Formats: "6 Aug", "Thu 30 Jul", "6 Aug · 109 d ago", "10:48 pm" and relative time.
       - Date-only values (`YYYY-MM-DD`) are calendar dates with no time-zone shift (bug 4).
       - No ISO dates and no `toLocaleString()` defaults in the UI (bug 18).
     - **Units.**
       - Weight kg or lb, height cm or ft-in, circumference cm or in, from the coach's preferences (`unit-prefs.ts`).
       - Storage stays metric. The formatter takes the stored metric value and the preference.
     - **Adherence:** the engine's 1–5 in words: Off plan · A few days · About half · Most days · Every day. Never a percentage or "/10" (bug 3, A8).
     - **Phone.**
       - International display through libphonenumber-js "min" metadata (perf: 148 KB web).
       - An unparseable number shows raw with a visible "Check number" note and a log line, not a silent fallback (bug 16).
     - **Status words.** One exhaustive mapping from every engine enum to label, icon and tone: client status, check-in verdict, plan status, notification kind. Unknown values throw. Words such as "Check-in" use a non-breaking hyphen, so a line never breaks after the hyphen (O52).
       - Examples: "Check-in 109 d overdue", "Not enough data yet", "On track", "Draft v2", "Needs review".
       - A client with no weigh-ins since the start reads "No weigh-ins since 6 Aug", not "Needs focus" (bug 13).
     - **Pace.** One label source for a goal's pace (Gentle · Standard · Aggressive · Custom; O91) and its kg/week display, built on `lib/goal-pace.ts` and `lib/pace-control.ts`. The goal form, the Plan tab, intake and Tools all read it. Find why one client reads "Custom pace" on the goal form and "Standard · 0.51 kg/wk" on the Plan tab (bug 9) and fix the cause here; S09 and S06 switch their screens to this formatter.
- **Mock:** type sheet. Scale on web, iOS and Android; Latin and Urdu samples with line heights; tabular numbers; label-fit examples at large Dynamic Type. The approved F5 kit sheet changes two of its drawings (O66): the selected segment sits on `bg.raised`, not `bg.surface`, and unpressed filter chips are transparent with the control border, not `bg.surface`.
- **Done when:**
  - The global conditions hold.
  - Formatter unit tests run under `TZ=Asia/Karachi` and `TZ=UTC`, with exhaustive enum tests.
  - A pace test: the bug-9 client's goal gives the same label from every entry point.
  - The physical-props lint passes with zero exceptions for the props it covers.
  - The iOS login screenshot shows Inter.
  - Font files are not in the English web bundle (bundle report).
- **Reviewer focus:** any new `toLocaleString`/ISO display, units still hard-coded, percent adherence, enum text reaching the UI, a time-zone shift on date-only values.

## F3: Glass chrome

- **Goal:** chrome-only glass on iOS, web and Android with honest fallbacks (R2).
- **Depends on:** F1.
- **Evidence:** ADR-0019 §6; `tokens.md` §9.
- **Install:** `expo-blur`, `expo-glass-effect` (SDK 58 versions via `npx expo install`).
- **Requirements:**
  1. **`GlassSurface` and `GlassTarget`:**
     - **iOS:** system materials through `expo-blur`; `GlassView` from `expo-glass-effect` on iOS 26 when `isLiquidGlassAvailable()`.
     - **Web:** `backdrop-filter` plus `-webkit-backdrop-filter`, the noise texture, and an `@supports not (backdrop-filter: blur(1px))` rule that switches to the solid fallback.
     - **Android:** API 31 and up uses blur with `BlurTargetView` (`dimezisBlurViewSdk31Plus`); below API 31 uses the solid `glass.fallback`, never an unblurred tint.
     - **Where they live:** `GlassSurface` and `GlassTarget` are in `packages/platform/src/blur-*`, and the native-free rules (look, budget, legibility, web CSS, focus ring) stay in `packages/ui/src/glass`. The lint boundaries require it: `packages/ui` may import only `ui` and `core` (`eslint.config.mjs`), and native imports belong in `packages/platform`. This is a correction the repo's rules force, not an owner ruling.
  2. **Allowed surfaces:** top bar, tab bar, sticky client header, sheets, command-palette scrim. Never on tables, lists, forms, data cards or status chips; chips inside glass sit on an opaque pill. On iPhone the pinned chip strip counts as part of the top bar's glass, not a third layer under requirement 3's budget (O158): the strip is frosted, and no thin line sits between the title bar and the strip, so the two read as one surface.
  3. **Budget:** at most two glass layers per viewport; blur at most 20 px on phones; never on a scrolling list. Approved with the glass sheet (rulings O52):
     - The sheet blur is 20 px below 744 px wide and the 32 px token from 744 px up.
     - With a sheet open, the sticky header stays glass above the scrim and the tab bar under the scrim turns solid.
     - The web side sheet (480 px) has no scrim, and the top bar above it stays glass.
     - The command-palette scrim is glass with the scrim tint and the chrome blur; the top bar under it turns solid. (Since 2026-12-24 the scrim is the Glass Deck `scrim`, with no blur: shared design 9.60.)
     - Tab bar: on web the selected label sits on an opaque wash pill in the wash-text tone. Unselected labels are `fg.primary` at weight 500 on every platform. On iOS 26 the tab bar is the system's floating glass capsule. On native the selected tab is each system's own selection (O125, which replaces O71's wash pill on every platform): on iPhone the built-in one, with the label and icon in `fg.primary` as Today's mock draws it, on Android the built-in pill around the icon in the wash. The selected label is weight 600 and its icon draws bolder (a 2.75 px stroke on web, the filled symbol on native), so the selection never rests on the pill's colour alone (F6 requirement 8).
  4. **Text on sheet glass** (O52):
     - Links use `fg.primary` with an underline. Brand-coloured text never sits directly on glass, because one sheet tint must hold for every tenant. The selected tab label on web is no exception: it sits on an opaque wash pill.
     - Faint and placeholder text never sits directly on sheet glass. Placeholders sit inside an input's opaque `bg.field`.
  5. **Accessibility:**
     - Reduce Transparency (iOS, with a live listener) switches to solid.
     - So do `prefers-reduced-transparency`, `prefers-contrast: more`, iOS darker system colours and Android high text contrast.
     - So does the "Solid bars" preference, stored through `packages/platform` storage; S11 builds the toggle.
     - Focus rings on glass get a 2 px surface halo. The ring is the brand's text-safe tone.
     - The high-contrast fallback draws `border.controlStrong` edges (O55); the other fallbacks use `border.subtle`.
     - Controls on glass and on raised surfaces use `border.controlStrong` (O55), because `border.control` is under 3:1 on dark `bg.raised` and on glass. On sheet glass at worst case the strong border is 5.92:1 in light and 4.50:1 in dark.
- **Mock:** glass sample sheet. Top bar, tab bar, sticky header and a sheet over busy content; light and dark; each fallback.
- **Done when:**
  - The global conditions hold.
  - A legibility test computes worst-case contrast at the token alphas over the `tokens.md` §9.3 backdrops: chrome `fg.primary` at least 7:1, sheet text at least 4.5:1, and a control's `border.controlStrong` at least 3:1 on sheet and chrome glass. It rounds the blended colour to 8-bit channels before the ratio is taken (O55).
  - Playwright screenshots exist with `backdrop-filter` disabled and with reduced transparency emulated.
  - iOS screenshots exist with Reduce Transparency on and off.
  - Android API 31+ and below-31 screenshots are added when the owner runs the kit (the Android checklist, #139).
  - The Android baseline-device (Pixel 6, rulings O11) pass is a release gate in Q4, not a merge gate.
- **Reviewer focus:** glass on content surfaces, secondary text on chrome glass, a missing fallback path.

## F4: Motion package, haptics and feedback primitives

- **Goal:** the "Pressed, not bounced" motion system as tokens and primitives, one reduced-motion path, and the semantic haptic wrapper.
- **Depends on:** F1.
- **Evidence:** ADR-0020; [`reference/motion.md`](reference/motion.md) §1–§3 and §6.
- **Install:** `expo-haptics` (SDK 58 version).
- **Requirements:**
  1. **`packages/ui/src/motion/tokens.ts`:**
     - Durations: `instant` 80, `fast` 140, `base` 220, `slow` 320, `draw` 600, `stamp` 520, `reducedFade` 120 (names and uses in `motion.md` §3.1).
     - Easings: standard, emphasized, exit, ink, linear.
     - Springs: `snappy` and `soft`, with explicit `mass`.
     - Stagger 30 ms × 5; distances `nudge` 2, `rise` 8, `shift` 24, `travel` 32; press scale 0.97 for buttons and 0.98 for cards.

     These are mirrored as `--motion-*` CSS variables in `apps/web/app/globals.css`, with a parity test.

  2. **Reduced motion:**
     - `use-reduced-motion.ts` keeps a live `AccessibilityInfo` listener, because Reanimated's hook reads the setting at launch only.
     - Replace the copies in files this task owns. List the remaining copies in the PR; their owners (F9, S01) remove them.
     - Web: replace the global `*` 0.01 ms rule with per-token overrides.
  3. **Primitives:**
     - `rolling-number` (accessible final value), `draw-path`, `reveal`, `stamp`.
     - `press-scale`: scale on iOS and web, ripple on Android.
     - Rewrite `fade-in` and `stagger-item` on Reanimated; callers stay unchanged.
     - Skeleton crossfades to content.
     - `gymos-toast`: toast and snackbar with Undo. Bottom-right on desktop, above the tab bar on phone, snackbar on Android.
  4. **Reduced-motion highlight:** propose the "this changed" wash colour in the demo. Not volt (D1) and not the brand; owner approves.
  5. **Haptics:** `haptic('select' | 'step' | 'bound' | 'success' | 'attention' | 'error' | 'lift' | 'drop')` in `packages/platform`, mapped per `motion.md` §3.6. Web is a no-op. Never on taps, navigation, tabs, scrolling, toasts or sheets.
  6. **120 Hz on iPhone:** `CADisableMinimumFrameDurationOnPhone` in `app.json`.
  7. **Not used:** no Moti, and no Tamagui animation driver for new work.
- **Mock:** motion demo. Screen recordings (iOS simulator and web) of each primitive in normal and reduced motion. Owner approves before any caller adopts them.
- **Done when:**
  - The global conditions hold.
  - The token parity test and the haptic mapping test pass.
  - A Playwright reduced-motion test passes: nothing at opacity 0 200 ms after load, and no slide keyframes.
  - Interruption tests pass for `rolling-number`.
  - A native JS-busy check is recorded: a draw-in keeps running during heavy JS work.
- **Reviewer focus:** React state updated per frame, animated width or height, haptics on ordinary taps, reduced motion that only shortens a slide.

## F5: Component kit

- **Goal:** rebuild `packages/ui` components on Floodlight tokens, the type system, glass and motion, with the accessibility floor built in.
- **Depends on:** F2, F3, F4.
- **Evidence:** critique §3 (per-screen ideals), §6, §9.5 (platform differences); `research.md` §2.
- **Install:** none expected. **Remove:** `react-native-ui-datepicker`, which pulls dayjs, tailwind-merge and lodash (about 113 KB web).
- **Components:**

  | Component          | Requirements                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
  | ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
  | Buttons            | Primary uses the Sunflower fill, ink label and a 1px border on light surfaces. Secondary, ghost and destructive variants. Approved (O66): labels use the label role's size at weight 600. Secondary and ghost are transparent, with an `fg.primary` layer at 8% on hover and 14% pressed; the ghost label is `fg.primary`. Destructive has a 1px `status.danger.border`, and its fill darkens 12% on hover and 24% pressed. Sizes: small is a 36 px face with a 44 px target; default is 44 px on phone and a 40 px face with a 44 px target from 744 px; large is 52 px, only for the one main action at the foot of a phone task screen. Loading keeps the width and accessible name, sets `aria-busy` and stays enabled; a second press does nothing. Never disabled (kit-wide rule below).  |
  | Form field         | Visible label; error text in the label role with an icon, helper text in the caption role; placeholder contrast from F1. The unit suffix is placed with logical properties and read first in the field's description, so the accessible name stays the label (O66). Inputs are 16 px below 744 px and on touch screens from 744 px, and 14 px with a mouse from 744 px (F2, O66).                                                                                                                                                                                                                                                                                                                                                                                                               |
  | Segmented control  | Unmistakable selected state; selected looks raised in dark mode, not recessed (N11). On native it becomes a list or menu picker when there are 4–5 options or a label doesn't fit (N7). The selected segment shows a check icon and a 600-weight label, and segments size to their labels (approved type sheet, O52). Approved (O66): the selected segment sits on `bg.raised`, not `bg.surface`, with a subtle ring and, in light, the card shadow; hover changes only the label colour. The control becomes a list when its labels don't fit, by measuring, not at a fixed width. On native, three-option controls stay the kit's segments, not the system's segmented control. Native list pickers use the 600 label: an inset list with a trailing check on iOS, radio buttons on Android.  |
  | Chips              | Filter chips. Status chips with icon plus word. Checkbox chips with fill, check icon, bold label and `aria-pressed`/`aria-checked`, because colour alone is never the selection signal (critique, dietary). A pressed filter chip has a fill, a check icon and a 600-weight label, against 500 unpressed (O52). Approved (O66): unpressed filter chips are transparent with the control border, not `bg.surface`, and counts sit in the label ("Overdue · 12"). Status chips use the chip role, 12/16 at weight 600, and include the draft chip (dashed border, pencil icon). In dark the severe-allergy chip has a 1px `status.danger.border`, because its fill is under 3:1 on `bg.surface`. Checkbox chips are native checkboxes with a leading box icon, filled like a pressed filter chip. |
  | Card               | Surface steps in dark mode. One card on every platform: the `border.subtle` hairline and, in light mode, the card shadow (O120).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
  | Banner             | Approved (O66): a 1px `status.*.border` on all four sides, no rail. Title and icon use the wash text; body and link use `fg.primary`. Text meets AA.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
  | Rows               | Queue row (avatar, title, reason line, trailing action, whole row a link); list row with chevron; notification row. Approved (O66): the queue row's layout comes from the list's own width, 64 px from 560 px and 72 px below, so a tablet split view's list gets the phone row. The reason is one line with an ellipsis; the full text is on the hub. An overdue chip keeps F2's full form ("Check-in 109 d overdue") in phone rows too. List rows show the chevron on every platform (O120). The unread dot is `brand.text`, with a 600-weight sentence and "Unread" for screen readers.                                                                                                                                                                                                      |
  | Data table (web)   | Sticky header; sortable with `aria-sort`; built so S03 can virtualise it; static styles. Approved (O66): rows are a fixed 56 px and columns have set widths, which the loading skeleton rows share; cells pad 8 px. When the table is wider than its frame, the Client column stays put while the rest scrolls. Quick actions show on the hovered or focused row, and always on touch.                                                                                                                                                                                                                                                                                                                                                                                                          |
  | Sheets and dialogs | Web side sheet (480 px) and bottom sheet; confirm dialog. Native task sheets come from F10. Approved (O66): below 744 px of window width the side sheet opens as a full-screen solid page, with the same header and Close. The confirm dialog is solid (kit-wide glass rule), puts focus on Cancel, the safe action, and places the destructive action at the inline end. In native confirms, Cancel is `fg.primary` (bold on iOS) and the destructive action is danger text, never the brand tint.                                                                                                                                                                                                                                                                                             |
  | Menus              | Popover on desktop, bottom sheet on phone web, an action sheet on iOS for now with its labels in `fg.primary` (O124; the system context menu is open work on the board), dropdown on Android. Approved (O66): items are 44 px on desktop web and 48 px on phone web and Android. Web menus are solid (kit-wide glass rule). In native menus, a destructive item is danger text, never the brand tint.                                                                                                                                                                                                                                                                                                                                                                                           |
  | Stepper            | Grams ±10 with a typed value allowed; `step` and `bound` haptics. Approved (O66): it steps 10 g from a typed value. At 0 g both buttons stay enabled, and a message says to remove the item instead.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
  | Date field         | One calendar date picker drawn by the kit, identical on web, iPhone and Android, to the approved mock [`mocks/F5/calendar.html`](mocks/F5/calendar.html) (O117, O118): no browser date input and no system picker. A month view and a year view (the years start from the earliest allowed date) reach a birth year; minimum and maximum dates; days after the latest date look unavailable; a bottom sheet on phones and a popover on wide screens. F1c's tones (O94, O101), keyboard use on web, screen-reader labels, right-to-left mirroring and fixed-clock tests.                                                                                                                                                                                                                         |
  | Phone field        | Moved from `client-onboarding`. Two boxes, country code and number (O66).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
  | Height field       | Moved from `packages/app/src/features/height-fields.tsx` (used by intake and the Tools calculators); unit-aware through F2. The unit comes from the coach's unit setting, with no toggle on the field (O66).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
  | Signature pad      | Moved from `client-onboarding`; large, with Clear. Approved (O66): 200 px tall on phone and 240 px from 744 px, as wide as the form. Clear is always shown and enabled; on an empty pad it does nothing. Signing is drawing only: the pad is an image named "Client signature", with no keyboard equivalent, as signing is an essential path gesture. Continue stays enabled; pressed with no signature, it says what to fix and moves focus to the pad.                                                                                                                                                                                                                                                                                                                                        |
  | Avatar             | Initials; colour from a fixed set keyed by client id, never the brand. Approved (O66): six hues, ultra, iris, orchid, sky, aqua and apricot, with the fill at step 100 and initials at step 800 in light, reversed in dark. The slot is FNV-1a of the client id, modulo 6. Initials are the first character of the first and last words ("Demo client 14" is D1). A word's leading characters that are neither a letter nor a digit are dropped first, and a name with no letter or digit draws "?" (#278).                                                                                                                                                                                                                                                                                     |
  | Icon               | Project icon set (U4) with a mirror-in-RTL flag.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
  | Switch             | iOS switch on iOS, Material switch on Android and web. Approved (O66): the on state is the Sunflower fill on iOS and Material alike. On Material and web the off track has a control-border edge to reach 3:1.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
  | Pace slider        | Labelled stops (Gentle · Standard · Aggressive; O91) and a labelled floor marker; `select` and `bound` haptics. The coach may go below the client's floor, with a warning from the core's result, and the thumb stops at 800 kcal (O137, replacing O66's stop at the floor); the below-the-floor state is approved on the kit sheet (O138): below the floor and at 800 the warning is amber with a triangle icon, and the track past the floor is hatched, with the fill stopping at the floor. The `bound` haptic fires when the thumb crosses the floor and again at 800 (O143). The fill and thumb are Sunflower, the thumb with an ink ring; the floor tick and its label use `status.danger.text`.                                                                                         |
  | States             | Empty state with an F8 illustration slot; error with retry (`role="alert"`); loading (`role="status"`). Skeleton blocks use `bg.hover`, not `bg.sunken`, which reads as a hole in dark (O66).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |

- **Kit-wide requirements:**
  - On web, `accessibilityLabel` and `accessibilityRole` reach the DOM as `aria-label` and `role` (bug 19).
  - 44 pt targets. One focus ring (O66): 2 px `brand.text`, inputs included. It sits 2 px outside the control, but inset on rows, list rows, menu items, table sort buttons and the table frame, so lists don't clip it. On glass it adds a 2 px `bg.surface` halo (F3).
  - Never disabled (O66): a button stays enabled. Pressed while something is missing, it shows what to fix ("Fix 1 field to save:", linking to the field), the field shows its own error, and focus moves to it.
  - Glass (O66): on web only sheets are glass. The confirm dialog and menus are solid `bg.raised` with the overlay shadow. On iOS the system's context menu and alert keep their own material.
  - Controls on hovered or pressed rows (queue, notification and table rows) use `border.controlStrong`, because the state layer takes `border.control` below 3:1 (O66).
  - Right to left (O66): Latin number-and-unit runs sit in an LTR isolate, `<bdi dir="ltr">` on web and U+2066 … U+2069 (LRI, PDI) in native strings, so a floor reads "1,500 kcal", not "kcal 1,500".
  - The kit's text component applies tabular figures to `mono` text on native, which F2 can't do from its own files (Tamagui 3 has no per-font style on native; O113).
  - List and row components use static styles, so Tamagui doesn't resolve styles per row at runtime (perf). Check whether the optimizing compiler runs under Turbopack after U4, and record the result.
  - Spacing in pixels from the mock (O159). The numeric space tokens are the frozen v4 scale, not Floodlight's, so revamp code sets spacing straight from the mock in pixels (`gap={20}`, not `gap="5"`). After the last screen the tokens move to the mock's scale in one change and the pixel values are replaced (issue #268). The same holds where no token gives the mock's value, such as a 10 px radius.
- **Mock:** kit sheet. Every component in every state, light and dark, web 1440 and 390, iOS and Android chrome variants. Owner approves. Approved (O66): [`mocks/F5/kit-sheet.html`](mocks/F5/kit-sheet.html) as it stood at eca5ce0 (#165), with all 18 Part A choices as recommended, the 33 Part B lines as drawn and the 3 Part C notes, which go to F1's code (requirements 4 and 8). The rows and rules above are what F5's code must follow; for the rest (every state, the platform drawings, and each component's role and accessible name on web) the page is the reference.
- **Done when:**
  - The global conditions hold.
  - Every component has render, role and label tests and state tests.
  - A web test renders the kit with React's console watched: no unknown-prop warnings.
  - The roster CPU profile is recorded before and after on the 170-client synthetic data (Q0 harness). F5a recorded `@tamagui/web`'s share at 54.3% after against 54.5% before, inside the noise, so the share isn't claimed as improved; S03 measures it again once the roster renders the kit's row (O123). The screen budget itself is enforced in S03.
  - The date picker dependency is gone from the bundle.
- **Reviewer focus:** pre-disabled buttons, colour-only states, physical props, missing web ARIA mapping, per-render style objects in rows.

## F5c: Kit additions for Today and Clients

- **Goal:** the kit parts Today's approved mock needs, so S02 and S03 only compose kit parts and stay inside their owned paths (README §6).
- **Depends on:** F5 (merged). In Phase 1's lane it comes after F8 and before S02 (O144).
- **Evidence:** issue #238; rulings O140 to O142; the approved Today mock, [`mocks/S02/today.html`](mocks/S02/today.html).
- **Requirements:**
  1. **The status chip takes each status's own icon** from F2's status words (`StatusWords.icon`), not one glyph per tone (#238). Tones stay as they are. The icons follow the kit sheet (O66): overdue a clock, red flag a flag, due today a calendar, a blocked plan a triangle, a draft a pencil. Icons the kit's set lacks (Clock, Flag, Calendar) are added from Lucide, one file each with its export lines, the way F6 and F8 added theirs (O129, O145), and F2's `StatusIcon` union grows to match.
  2. **F2's status map:**
     - CHECKIN_OVERDUE moves to the warning tone with a clock, "Check-in 109 d overdue" (O140);
     - a red flag's icon becomes a flag, and check-in due's a calendar, as the kit draws them (O66);
     - a blocked plan reads "Plan blocked" (O140), and the blocked-plans filter "Plans blocked" (O142);
     - a new intake-draft status reads "Intake, step 3 of 5", taking the step and the total from the draft;
     - F2's status tones take the chip's tone names plus `neutral` (`calm`, `warningSolid`, `draft`), so screens pass status words straight into the chip (O151).
  3. **The queue row gets its narrow form, row C (O141, O142),** for lists under 560 px wide. It switches on the list's own width, not the device:
     - a quiet row: avatar, name (wrapping to two lines before it's cut), the status chip and a chevron, 72 px, and a tap opens the hub;
     - a lead row: the name, the status chip, the full reason in F2's body role, and one filled full-width action;
     - a red-flag or blocked-plan row: the full reason under the status, in the body role;
     - an optional quiet "Coach: name" line under the name, for "All coaches" (O142).
       The wide row (O66) is unchanged, except that its chip column fits the widest chip ("Check-in 109 d overdue"), as the approved Today page draws it.
  4. **Accessibility:**
     - on native, a row is one element labelled with every text it shows, in reading order (name, status, the reason whenever shown, the coach line), and the lead row's button stays separate (O151);
     - on web, the name link points at the chip with `aria-describedby`;
     - targets are 44 pt, and 48 dp on Android.
- **Mock:** the approved Today mock's phone frames (O142) for the narrow row, and the kit sheet (O66) for the chips and the wide row.
- **Done when:**
  - The global conditions hold.
  - Tests:
    - each status's chip shows its own icon and words;
    - overdue is amber with a clock;
    - the intake words;
    - the narrow row's three forms and the coach line render under 560 px, and the wide row at 560 px and up;
    - the accessible names above.
  - Screenshots of the chip set and the narrow rows, in light and dark, on web phone and wide.
  - The React guard's rules apply to new files (O135).

## F5e: Today's kit and shell gaps

- **Goal:** the kit and shell parts Today's approved mock needs that F5c didn't cover, so S02 stays inside its owned paths (README §6, O153).
- **Depends on:** F5c (merged). In Phase 1's lane it comes after F7.10 and before S02's follow-up and screenshots (O149, O153).
- **Requirements:**
  1. **`QueueRow`:**
     - the wide row draws an optional coach before the reason, "Demo coach 3 · reason", and "You · reason" for the viewer's own clients (O142);
     - the row forwards a ref, so a screen can move native focus to the new lead row;
     - an optional `tabIndex`, defaulting to today's 0, so S02 can build its roving list (S02 layout 6).
  2. **`AppScreen`** (F6's file, a listed path exception): an optional refresh control (pull to refresh, no haptic) and an optional pinned-header slot, so the chip row stays pinned under the title on phones. F6 requirement 9 describes the slots as built.
  3. **A list-row motion primitive, `ListRowMotion`,** from the approved values only (O74), in `motion.md` §5.1's order, the exit and then the move:
     - the exit plays alone: a row marked `leaving` stays mounted and fades in place at `fast` with exit easing, and nothing else moves;
     - then `onExited` fires and the caller removes the row (inside `startTransition` on web), and the rows below, their hairlines, the card's bottom edge and the later groups close the gap together at `base` with standard easing;
     - `onExited` fires on the token timer, never on an animation event, which may not arrive (`motion.md` §1: state first, motion second);
     - the new lead grows at `base` with standard easing, and its reason and button fade in (`FadeIn`, `base`). The grow is clipped to the row's own box, so the taller row never draws over the next one;
     - under reduced motion the leaving row fades in 120 ms, then everything snaps;
     - it animates transforms and opacity, never width or height per frame. That means page layout on web. On native, Reanimated's layout transitions on the UI thread may move the card's frame, as `motion.md` §5.1 names them (the coordinator's reading, not an owner ruling).
  4. **A grouped row list, `RowGroup`** (`row-group/row-group.tsx` on web, `row-group/row-group.native.tsx` on native, and their shared components in `row-group/components/`). This is the approved mocks' group card: Today's `.qlist.card` with `.qrow + .qrow`, and Clients' `.clist.card` with `.crow + .crow`. Built with existing tokens only:
     - the card is `Card`'s face with no padding and no gap between rows: `bg.surface`, a 1 px `border.subtle` border, radius 14, and the light card shadow, with none in dark;
     - an inner frame clips the rows to the radius, so a row's hover and press fill and its inset focus ring stop at the rounded edge. The card itself doesn't clip, because on iOS that would also clip its own shadow (O120);
     - a 1 px `border.subtle` hairline sits above every row but the first. It takes no layout room, so every row has the same height, first or not. It sits inside its row's motion (requirement 3), so it moves and fades with the row, and when the first row leaves, the hairline above the new first row fades out;
     - the group's heading stays outside, above the card, and the screen composes that spacing;
     - the inner frame is a list (`role="list"`) named by the label its caller passes ("Red flags, 1 client"), and each row is a list item;
     - it recognises a `ListRowMotion` only as its direct child and gives any other child a plain one, so a row that leaves is wrapped at the call site;
     - static styles (F5's perf rule). Today's groups and Clients' phone list both compose it.
  5. **Kit fixes from Today's first conformance pass.** The coordinator's placing: where the approved kit sheet and Today's mock agree, the kit is wrong and is fixed here.
     - K1: the queue row's name takes its own headline title (`QueueRowTitle`, 16/22 at weight 600). The shared `RowTitle` is unchanged, so list rows and notification rows keep body size;
     - K2: the wide row's reason uses the body role;
     - K3: the row's `action` may be a function of the density, `sm` (36 px) in a wide row and `md` on a narrow lead row, since only the row knows whether it's wide;
     - K4: 12 px between a narrow row's name and its chevron;
     - K5: the draft chip's dashed border steps to `border.controlStrong` on a hovered or pressed row, like the row's buttons;
     - K6: the banner's action (`action={{ label, onPress }}`) is the kit's text link: the label role at weight 600, underlined, with a 44 px target. From 744 px it trails the text, and below 744 px it sits under the text. It is a button (`role="button"`) that keeps the text-link look, because it acts in place: a deliberate departure from the mocks' link (the coordinator's call);
     - K7: the empty state's hint is body size in `fg.secondary`. The title stays headline by default, and an optional `titleRole` (`headline` or `title`) lets Today's first run and error pass `title`;
     - K9: the `WifiOff` and `CircleCheck` icons from Lucide, one file each with its export lines, the way F5c added its icons (O129, O145).
  6. **Kit fixes from the second conformance pass** (#270), by the same test:
     - the segmented control's check sits after the label;
     - keyboard focus on a queue row's name rings the whole row, inset;
     - a kit button takes an optional `icon` before its label;
     - a percent-wide skeleton bone gets its width;
     - the empty state's hint balances its lines on web (`text-wrap: balance`);
     - a banner has no gap between its title and body.
- **Done when:**
  - The global conditions hold.
  - Tests:
    - the wide row's coach and "You";
    - the forwarded ref;
    - `tabIndex`'s default and a passed value;
    - the refresh control and pinned header, present when passed and absent otherwise;
    - the motion primitive: a row stays rendered while `leaving`, `onExited` fires after the exit, the reduced-motion path, and the hairline belongs to the moving element;
    - `RowGroup`: n rows draw n − 1 hairlines, with none above the first row, and none above the new first row after the first leaves; the card has no padding and its inner frame clips; the list role, the caller's label and a list item per row.
  - Screenshots of the wide row with a coach and the pinned chip header, light and dark, on web phone and wide, and of a group of three rows inside its card, light and dark, at a true 390 × 844 and 1440 × 1000.
  - The React guard's rules apply (O135).

## F6: Navigation shells

- **Goal:** the Today · Clients · Tools · Account IA (A6) as a real native app on iOS and Android, and a fast, keyboard-friendly web shell. Screens stay shared; only the shell splits (ADR-0020).
- **Depends on:** F5; F7.1 (the bell reads the pulse) and F7.2 (`⌘K` client search); the B4 pathname façade.
- **Evidence:** critique §4, §9.1, §9.3 (N1, N3, N4, N10, N12) and §9.5; `motion.md` §4.
- **Install:** none expected. The native tabs and stacks ship with Expo Router. `expo-screen-orientation`, at the version Expo SDK 58 ships with, so Android holds phones upright and lets tablets rotate (item 6; rulings O5, O128).
- **Requirements:**
  - **Superseded on web by the Glass Deck shell (pull request 391, O281 to O283, O301).** Requirements 1 to 3 and item 6's web line record what F6 built; the web no longer works that way. One Glass Deck navigation with five items (Today, Clients, Inbox, Tools, Account) and the Inbox count is mounted once above every signed-in route: the sidebar with words from 1024 px wide, the floating dock under 1024, chosen by width only (shared design 9.3 and 9.33). The 248 px solid sidebar, the four-item bottom bar and the bell are removed on web; the count is every unread notice and does not clear when the Inbox opens (O262). Inbox, Tools, Account, the client page and `/clients/new` keep the old top bar's title and Close on a task screen under 744 px and its breadcrumbs and search field from 744 px, without the bell, until each is rebuilt. On native, pull request 391 changed only the Glass Deck dock (its five items and the count); F6's native tabs and bell are as before.
  1. **Web desktop:**
     - Sidebar with Today, Clients and Tools; Account in the footer with the coach's avatar. Approved (O71): the sidebar is 248 px of solid `bg.surface`, never glass (F3). The Account footer row is one link straight to Account, with no menu; Sign out lives on the Account page (S11). Under "GymOS" the brand row shows the signed-in coach's own gym name, read from `Me.orgName` (O161, F7.11), in the caption role and `fg.secondary`, on one line with an ellipsis. While `me` is loading, or if it fails, the line is absent and the row keeps its 52 px height, so nothing shifts.
     - Glass top bar with the `⌘K` command palette (client search; actions such as "Check-in Adnan" and "New client") and `/` to focus search. Approved (O71):
       - The top-bar search field, `/` and `⌘K` (`Ctrl K` on Windows and Linux) all open the same centred palette. The field is a button shaped like a field: its text sits on the opaque `bg.field`, its edge is `border.controlStrong` (O55), and it shows both hints. Its corner radius is 10 px, as the kit's field box (#294; in pixels, O159). The top bar is 64 px tall from 744 px (O160).
       - The palette is 640 px wide. Its look is the Glass Deck search window since 2026-12-24 (shared design 9.60), in place of the solid raised surface, F3's glass scrim and F5's inset ring. The arrows move, Enter opens and Escape closes. Focus stays in the input with `aria-activedescendant`.
       - Results group Clients, then Actions. With nothing typed it shows recent clients and the actions. No match names the query and keeps New client. While searching it shows static skeleton client rows, with the actions listed at once. A failed search says so and offers Try again.
       - There is no palette below 744 px; phones search on the Clients tab.
     - A bell with the unread count opening the inbox (S12). Approved (O71): from 744 px the bell sits in the top bar on every page. The count comes from the pulse (F7.1): "99+" above 99, and no badge at zero or when the count fails to load. The badge is a neutral pill in the inverse colours, never red, because red stays for safety. The bell's accessible name includes the unread count. The bell's screen is called Inbox everywhere, as S12 says; the word "Notifications" on the approved F6 page is superseded (O72). Opening the inbox clears the bell's unread count, while each notice stays unread until it is opened (O72).
     - Breadcrumbs ("Clients / Adnan / Check-in") and a skip link. Approved (O71): breadcrumbs sit in the glass top bar from the second level, with none on a tab root. Each level is an underlined `fg.primary` link with a 44 px hit area (F3); the last is plain text with `aria-current="page"`. The skip link is the first Tab stop and jumps to the main content.
  2. **Web phone:** bottom bar with 4 items (glass) and safe-area insets when installed. The bell sits in the Today header. Approved (O71): a glass top bar too. It is 56 px tall (O160): the approved shell's 56 stands over the 52 px Today's mock drew. The bell is in Today's header only on phones and native. A task screen has a Close button that asks first when there are unsaved edits, the client line with the severe-allergy chip, and a footer that reaches the bottom edge.
  3. **Web transitions:** React `<ViewTransition>` route crossfade or slide per `motion.md` §4.2, degrading to none. Approved (O71), with the motion itself owned by F4: destinations crossfade over 220 ms; deeper routes slide 32 px with a 140 ms fade out and a 220 ms fade in; the sidebar and top bar stay put; an in-app back link mirrors the slide; browser Back doesn't animate. With reduced motion every route change is a 120 ms crossfade in place.
  4. **Native:**
     - Expo Router native tabs (Today, Clients, Tools, Account) with SF Symbols on iOS and Material icons on Android, and one native stack per tab. Approved (O71): iOS uses `checklist`, `person.2`, `wrench.and.screwdriver` and `person.crop.circle`, with `bell` for the bell; Android uses the Material Symbols `checklist`, `group`, `build`, `account_circle` and `notifications`.
     - Verify the native-tabs API is stable in SDK 58 before relying on it (SDK 57 shipped it as `unstable-native-tabs`). If not, use JS tabs over native stacks, and record which one in the PR. Also check, and record in the PR (O71): iPadOS's sidebar for landscape (item 6); whether native tabs can draw the Material navigation rail on Android tablets (item 6); the iOS 26 search tab and minimise behaviour, so both can stay off; and a custom selected look, F3's wash pill on the iOS 26 capsule and Material's bar with the bolder or filled icon (item 8). The owner has picked: the system's own selected look on phones (O125) and the bottom bar on Android tablets for now (O126).
     - Large titles that collapse. Approved (O71): on all four roots, with the system back button and edge-swipe back on iOS.
     - iOS 26 (O71): the system's floating glass capsule stays full size on scroll, and there is no search tab: client search stays on the Clients tab. Earlier iOS versions draw the system tab bar (F3).
     - Android (O71): a top app bar per screen and the Material navigation bar, glass on API 31 and up and solid below (F3). On forms the content ends at the keyboard's top; long forms are full-screen dialogs with Save in the app bar and no navigation bar.
     - All four safe-area insets, plus IME insets on Android.
     - The status bar's text follows the app's mode (Light, Dark or System in Account), not the phone's setting alone, and so do the native bars (#191; fixed in #280 for every screen but a full-screen modal: client intake still follows the phone, so #191 stays open).
     - Remove `animation: 'none'`, `headerShown: false` and the `<Slot />` groups, so pushes, pops and edge-swipe back work.
     - Android predictive Back (`predictiveBackGestureEnabled`) and correct system Back from deep screens. Approved (O71): system Back pops one level at a time; from another tab's root it returned to Today, and from Today's root it leaves the app. O420 withdraws the return to Today for the Inbox (no back button on any platform) and leaves Android's system back to be decided when Android is built (O409).
     - Remove B4's interim safe-area padding on the shell's content column. It shows the shell background as a thin band below task-screen footers and above the client hub header (rulings O18). Native headers and footers own their insets.
  5. **Routes:**
     - Move mobile routes into the per-tab stacks, keeping each route file's content (screens edit them later). Approved (O71): the mock's section 7 table is the route map: the four stacks, and where every pre-revamp URL lives now.
     - Alerts leaves primary navigation; `/notifications` stays reachable from the bell. Approved (O71): the inbox belongs to Today. It sits in Today's stack, and on `/notifications` Today stays active and the breadcrumbs read Today, then the inbox.
     - Settings is labelled Account; the URL `/settings` stays. Home is labelled Today and keeps `/` (O71).
     - Every existing URL still resolves (redirects where needed).
  6. **Orientation and tablets (rulings O8):**
     - Phones stay portrait. iPad and Android tablets rotate between portrait and landscape.
     - Keep `supportsTablet: true`. Verify in SDK 58 whether config alone can lock phones and free tablets; if it can't, lock phones at runtime with `expo-screen-orientation`. Record which, in the PR.
     - Tablet shells, chosen by the F1 tablet width range (744 to 1199 px of window width). Approved (O71): inside that range the window's shape picks the navigation.
       - iPad uses iPadOS's floating tab bar at the top when taller than wide, and iPadOS's own sidebar when wider than tall, with Account as its fourth item (O127).
       - Android tablets use the system's bottom tab bar for now (O126); the Material rail waits for the Android pass.
       - The web uses the bottom bar when taller than wide and the desktop shell when wider than tall, so a desktop window 744 to 1199 px wide switches when only its height changes. The palette works from 744 px.
     - Rotating keeps the route, scroll position and form input. Approved (O71): focus too. Only the shell around the screen changes, and the screen never remounts.
  7. **Remove Solito's pathname from the native shell** (use the B4 façade or the router). Approved (O71): the tabs and the route-chrome policy read the B4 façade or Expo Router.
  8. **Every shell (O71):**
     - **The tab bar hides on task screens only:** intake, check-in, check-in detail (a task, F10 requirement 4), vitals, goal, dietary and the plan editor. Pushed read screens keep it, such as the inbox, the guides and the meal planner settings, as the hub does. The current web route-chrome policy also hides it on those read screens; F6 changes that.
     - **Selected item:** on web, F3's wash pill around the icon and label. On native, each system's own selection (the iOS 26 capsule on iPhone, Android's pill around the icon in the soft yellow), with a filled icon and a bolder label (O125). On iPhone the selected tab's icon and label draw in `fg.primary`, not the system's blue tint and not the wash-text tone, which belongs to the web pill (as Today's approved mock draws it, under O125; built in #280, on iOS only). The label is weight 600, with `aria-current="page"` on web. The icon draws bolder, at a 2.75 px stroke, or as the filled SF Symbol or Material symbol on native, because the pill is only 1.1 to 1.3:1 against its bar. The sidebar's Account row has an avatar instead of an icon, so it rings the avatar in 2 px `brand.text`. Other items are `fg.primary` at weight 500, with `fg.secondary` icons in the sidebar. Tab labels are 12 px, and 11 px on the iOS 26 capsule.
     - **Active item per route:** Clients on every client route, tasks included; Tools on both guides; Account on every `/settings` page; Today on the inbox.
     - **Today:** a checklist icon, not Home's house, and no badge on the Today tab, because Today's top line already gives the counts (S02).
     - **Glass chrome:** the shells import `GlassSurface` and `GlassTarget` from `@gymos/platform` (F3 requirement 1).
  9. **`AppScreen`, the frame a screen sits in** (built by F5e, #254; `beforePinned` and the stuck flag by #266):
     - **`pinnedHeader`:** a row, such as Today's filter chips, pinned under the title. It pins on native, and on web below 744 px, where it's one glass surface with the top bar. On web it doesn't pin after a task screen's client line.
     - **`beforePinned`:** content that scrolls above the pinned header, such as Today's scope switch and top line. The header then sits under it at rest and pins once it reaches the bar.
     - **The stuck flag:** with `beforePinned`, the header takes its glass only once it's pinned, never at rest. On web a sentinel line, watched by an `IntersectionObserver`, writes `data-stuck` on the header, and the CSS keys on it. On native the flag comes from the scroll offset, so the glass can land a frame or two after the pin. Without `beforePinned` the header counts as stuck from the start.
     - **An optional refresh control:** pull to refresh on native, with no haptic.
- **Mock:** shells on web 1440 and 390, iOS and Android (Material), and tablet in portrait and landscape, light and dark, with the correct active tab. Approved (O71): [`mocks/F6/navigation-shells.html`](mocks/F6/navigation-shells.html) as it stood at fe4c221 (#177), with all 13 Part A choices as recommended, the 33 Part B lines as drawn and the 3 Part C code checks, which go to F6's code (requirements 4, 6 and 7). The rules above are what F6's code must follow; for the rest (every state, the platform drawings and the route table) the page is the reference.
- **Done when:**
  - The global conditions hold.
  - Navigation config tests pass (items, active state per path, and which routes hide the tab bar, O71).
  - A route-map test over the mock's section 7 table proves every pre-revamp URL resolves (O71).
  - The Playwright login smoke passes.
  - iOS screenshots show each tab root and a pushed screen with its back button.
  - iPad simulator screenshots show the tablet shell in portrait and landscape, and a test proves the shell switches at the tablet range's edges and on the window's shape inside it (O71).
  - Rotating an iPad on a form keeps the typed input (screen recording).
  - A screen recording shows edge-swipe back.
  - iOS screenshots show no band of shell colour below task-screen footers or above the client hub header (O18).
  - Android evidence is added when the owner runs the kit.
- **Reviewer focus:** `Platform.OS` in `packages/app`, task routes showing the tab bar or read routes hiding it, a red bell badge, a lost deep link, haptics on navigation.

## F7: Data lane

The parent owns this lane. Each slice is its own small PR (`feature/data-<slice>`) against `apps/api`, `packages/modules`, `packages/contracts`, `packages/app/src/api` and `apps/web/lib/prefetch-*`. Screens consume merged contracts and never edit them.

**Every slice:**

- Routes registered in `apps/api/src/routes/`, never appended to `app.ts`.
- The committed OpenAPI spec updated (CI drift check).
- Contract tests, plus an authorization negative test (another coach's client returns 404 or 403).
- Luxon only in `packages/modules`, never `new Date()`.
- Read the existing module functions first, and reuse rather than duplicate.
- Any change under `packages/core` needs the owner's review (CODEOWNERS).
- **Additive only.** A slice adds endpoints or optional fields and never removes or changes a shape that live screens still read (today's roster, Home, `prefetch-coach.ts` and the shell read `/v1/clients`, the due check-ins and the unread count). Once the last consumer has migrated, the parent removes the old shape in its own `feature/data-` PR. Q5 lists any old shape still left. **One exception:** F7.8 makes check-in fields required (rulings O9).
- **B tasks first.** B2 (publish handler) and B6 (notification serializer and contract) edit files in this lane. A slice that touches the same file waits for that B task to merge, or rebases on it.
- **Call sites belong to the screen.** A slice delivers hooks and prefetch helpers. The task that owns a route file wires them in, after the slice merges:
  - F6: `(coach)/layout.tsx` (the bell and palette data);
  - F10: `clients/[clientId]/layout.tsx` (the client record for the header);
  - S02: Today; S03: Clients; S04–S06: the hub tab routes.
- **Public config.** F7.3 caches `/v1/config/public` at the API (ETag and `Cache-Control`). If it is also inlined into the HTML, F6 wires that in `apps/web/app/layout.tsx`.

| Slice                                                     | What                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | For                    |
| --------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- |
| **F7.1 Today queue and pulse**                            | `GET /v1/today` returns the grouped queue and the counts from one source: red flags, plans blocked (NEEDS_REVIEW), overdue (sorted by days), due today, drafts awaiting publish, and intake drafts once F7.9 lands. Each item carries a reason in data (kind, days overdue, last weight date) for the UI to phrase. `GET /v1/pulse` returns the unread count, the Today counts and an ETag; it answers `304` to `If-None-Match`. The client hook polls with backoff (30 s active, 2 min idle, paused in background) and invalidates queries when the ETag changes. Consumers (F6 bell, S02, S12) switch to it and drop the old pollers; the old endpoints stay (additive rule). Scope (rulings O35): the queue, the pulse counts and the Attention counts default to the signed-in coach's own clients; `scope=mine\|all`, through one shared resolver that F7.2 and the coach-scope fix (O33) reuse. It defaults to mine with a coach profile and to all for an admin or outlet manager without one; a COACH-only coach never widens; the counts use the same selector.                                                                                                                                                                                                          | S02, S12, F6 bell      |
| **F7.2 Roster v2**                                        | Keyset pagination (50 per page), server-side search, status filter and sort. Row fields: status reason (same rule as F7.1), last check-in date, next due date, current weight and change since start (metric), plan status and version, last adherence (1–5). Today's `/v1/clients` shape stays until S03 and F6 have moved off it. It takes the same scope as F7.1 (O35), so the roster's counts match Today's.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | S03, F6 palette search |
| **F7.3 Prefetch and public config**                       | Server prefetch helpers for the hub, Progress, Plan and Profile routes in the pattern of `apps/web/lib/prefetch-coach.ts`; S04, S05 and S06 call them from their route files. `/v1/config/public` served with the HTML or cached (ETag and `Cache-Control`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | S04, S05, S06          |
| **F7.4 Progress series**                                  | Check-ins with weight, change and adherence on one time axis with vitals and plan events. Date-only fields cross the API as `YYYY-MM-DD`. Find the cause of the one-day shift between History and Journey (bug 4), fix it at its source, and test it. A measurement date on vitals entries so a reading can be back-dated, if the contract lacks one.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | S05, S09               |
| **F7.5 Plan versions and review data**                    | All versions with status (live, draft, needs review, superseded); per-day drift against target; the allergen check result before and after solving (FR-C7); enough data for a diff against the live version (or proof that the client can compute it from two payloads); discarding a draft, if no endpoint exists. Generate on an empty draft replaces that draft instead of leaving a second empty DRAFT (rulings O17). Per-day drift counts a day with no items as off target, so publish needs the acknowledgement for it; the server enforces this, with a negative test (O17). The plan's meal pattern (the generation's `mealCount`) on `PlanSummary`, so the editor and `regenerateMeal` stop inferring it (found in B2).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | S06                    |
| **F7.6 Dietary impact preview**                           | A dry run of a dietary profile change that reports which live plans would flip to NEEDS_REVIEW, without writing.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | S09                    |
| **F7.7 Signature later**                                  | A "collect signature" endpoint for an existing unsigned client that stores the signed intake exactly as onboarding does. Not blocked.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | S04                    |
| **F7.8 Check-in validation and verdict reasons**          | Rulings O9: `vitals` with `vitals.weightKg`, and `adherenceRating`, become required in `completeCheckInBody` (`apps/api/src/schemas.ts:166`, used by `POST /v1/clients/{clientId}/check-ins` and `PATCH /v1/check-ins/{id}`) and in the module's `CompleteCheckInInput`. A missing one returns 422 whose title is a sentence ("Enter today's weight and the week's adherence"): the pre-revamp form prints `code: title` (`ApiError`, `packages/contracts/src/client.ts:22`) until S07 lands, and the default validation hook (`apps/api/src/app.ts:101`) would only say "Request validation failed", so use a route-level hook or an explicit check. Add a 422 test for each missing field; update `checkins.test.ts:58`, which calls `updateAndRerunCheckIn` with adherence only; regenerate the OpenAPI spec and the client types. Accepted gap: the native app isn't published (its EAS project id is a placeholder), so no old builds post check-ins; the deployed web form shows the 422 message until S07. This is the one slice that changes a live shape. Verdict reasons cross as structured data (code plus parameters) so the UI phrases them, fixing "have 3 over 0.04" (bug 8). If the reason text comes from `packages/core`, the change needs the owner's review. | S07                    |
| **F7.9 Intake drafts**                                    | Rulings O7: server-side draft save, resume, list and discard, scoped to the coach, deleted on create or after 30 days.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | S08, S02 (via F7.1)    |
| **F7.10 Today's coach, week, activity and reason detail** | Rulings O150. Additive optional fields on the existing `GET /v1/today`, with no new route, no change to what existing fields mean, and no change to who may call it. Proposed names and types (the builder may refine them, keeping the access rules): `TodayItem.coach: { name: string; isViewer: boolean } \| null`, only where the viewer's roles already let them list that client under "All coaches"; `TodayReason` detail for red flags (the check-in's reason text) and blocked plans (the blocking detail), the red-flag reason only for a viewer with both `checkin.read` and `vitals.read` (O154) and the blocking detail only where the viewer may already read that client's restrictions, null otherwise; `Today.week: { done: number; total: number; endsOn: string }` and `Today.activity: { kind: 'planPublished' \| 'clientAdded'; clientId; clientName; at; coach }[]`, both following the applied scope, so a coach never sees another coach's activity under "Mine". Each field has a negative authorization test. Health detail never goes into a log, an error message or audit free text, nor to Layer 3. No migration (stop and ask if one is needed); no activity read from the audit log without asking. It merges on his word.                        | S02                    |
| **F7.11 The coach's own gym name**                        | Rulings O161. `Me` gains `orgName: string`, the name of the signed-in coach's own organisation. It is read from the organisation row for the principal's organisation, never from the tenant manifest and never from a request input: no query, header or body field chooses it. It is in `GET /v1/me` and `PATCH /v1/me`, and in the `me` of the login and refresh responses. Nothing else about the tenant is added, and `/v1/config/public` is untouched. A negative test with two organisations: each coach gets their own organisation's name and never the other's, whatever id or slug the request sends. No migration. Merged on the owner's word (#275).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | F6 sidebar             |

- **Done when (per slice):** the global conditions hold, plus the tests above; the API p50 stays in the baseline range on the synthetic data (Q0 harness); for F7.2, the roster response size at 170 clients is recorded before and after.

## F8: Illustrations and images

- **Goal:** lighter images, and one illustration slot per use, filled with interim art until L1 redraws it after the track (rulings O6).
- **Depends on:** F1.
- **Requirements:**
  1. Export an auth hero component from `packages/ui/src/illustrations/` that shows the current art (`apps/web/public/auth/hero.jpg`) at sized AVIF and WebP (item 3). Approved (rulings O52): `AuthHero`, with `variant: 'column' | 'band'` and `testID?`. S01 decides which variant tablet portrait uses.
  2. Export an empty-state illustration component per slot, each showing interim art (a kit icon on a token-tinted disc, light and dark). Approved (O52): each takes `size?: 'regular' | 'compact'` and `testID?`, and each disc has a 1px `border.subtle` ring. The slots, with their approved names:
     - First run (no clients): `IllustrationNoClients`, Sunflower wash
     - No search matches: `IllustrationNoMatches`, neutral disc
     - No plan yet: `IllustrationNoPlan`, Sunflower wash
     - Inbox clear: `IllustrationInboxClear`, neutral disc with a success-coloured icon and no status fill (T6)
     - 404: `IllustrationNotFound`, neutral disc
     - Generic error: `IllustrationError`, danger wash
  3. Prefer theme-aware SVG. Where raster is needed, deliver AVIF or WebP at responsive sizes for web and WebP for native (approved, O52: a PNG of the painted hero is about 13 times heavier). F8 ships the sized variants as files (for the login hero, 435 KB today: AVIF and WebP at 648 and 864 px wide, the widths S01's layout uses, with `sizes="max(50vw, calc(100vw - 560px), 75vh)"` and no 432 px file, under `apps/web/public/auth/`). The screen that shows an image chooses where: S01 replaces the image at `auth-hero-column.tsx:8` with F8's hero component and adds no image files itself.
  4. The sign-in proxy lets only `.avif` files directly under `auth/` through signed out, so the hero's AVIF files load on the login page (O147).
  5. Re-export the 512×512 app icon (`apps/web/app/icon.png`, 385 KB, fetched on every page; and `apps/mobile/assets/icon.png`) with the same artwork, optimised.
- **Mock:** the interim slots and the sized hero on light and dark surfaces next to the Floodlight UI.
- **Done when:**
  - The global conditions hold.
  - Byte sizes before and after are in the PR, for every image F8 replaces.
  - Lighthouse's "modern image formats" and "properly size images" audits no longer flag the app icon on Today. The login hero is S01's done condition.
  - Every illustration has empty `alt` or an accessible label, as fits its role. Approved (O52): all six slots and the auth hero are decorative, with an empty `alt`.
  - Each slot's export name and props are fixed by a test, so L1 can swap the art without touching a screen.

## F9: Charts

- **Goal:** a truthful, fast, animated weight chart, plus the goal and macro visuals that replace rings.
- **Depends on:** F2, F4.
- **Evidence:** critique 13–15 and 22; bugs 5 and 13; `motion.md` §5.3–5.5 and §5.15; perf (hub hotspots).
- **Requirements:**
  1. **Weight chart:**
     - A labelled "Today" marker.
     - The projection dashed and labelled "projection", with the goal date at its end ("80 kg ~24 Jan 2027").
     - The visible window includes the projection end (bug 5).
     - A table toggle as the accessible fallback.
     - Scrubbing with the `step` haptic, and a range switch with a morph.
     - Draw-in on the UI thread (Reanimated animated props on react-native-svg, M4); reduced motion shows the final state.
  2. **Chart colours:** fixed `viz.*` tokens, never the brand. Volt only for marks (D1). Lines at least 3:1 on both themes (today's dark line is 2.64:1).
  3. **States:**
     - Single weigh-in: "1 weigh-in so far. Log weight at each check-in to draw the trend," with the projection only.
     - No goal.
     - Loading.
     - Error.
  4. **Perf:**
     - Hoist the date formatter (`weight-chart.tsx:70` builds one per label, 200 ms on the hub).
     - No `getBoundingClientRect` during render (61 ms).
     - Use the F2 date formatters.
  5. **Goal progress and macros:**
     - Goal progress becomes one line ("43% · 4.5 kg to go · on pace for 24 Jan 2027").
     - Macro bars (`packages/ui/src/components/macro-bar.tsx`, new; F9 is the only owner) show value against target with the tolerance band, fiber included.
     - Build the WeaveLine for the Progress tab (A20, `motion.md` §5.15).
     - Leave the old ring and donut components in place for their callers; Q5 deletes them once unused.
- **Mock:** chart states (normal, single weigh-in, no goal, scrub, table view) in light and dark, plus the WeaveLine.
- **Done when:**
  - The global conditions hold.
  - The existing path and layout tests still pass, with new tests for the window and the states.
  - The hub CPU profile shows neither hotspot, and its longest task is 200 ms or less at 4× CPU (Q0 harness).
  - The Android baseline-device (Pixel 6, rulings O11) frame check is recorded in Q4.

## F10: Client shell

- **Goal:** the client is never lost. The same header sits on every client route, with the loop's actions in reach. The hub has four tabs, and task screens open as sheets over it.
- **Depends on:** F6; F7.3 (client prefetch helper for the layout).
- **Evidence:** critique top-10 #4 and #5, screens 13–15, §4, §9.5; A9, A18, M3.
- **Requirements:**
  1. **Header:**
     - Avatar, name, and the status chip in words (F2).
     - A fact line ("34 y · 175 cm · Lose 88 → 80 kg · Plan: none · Last check-in 6 Aug").
     - The severe-allergy chip: danger tone, icon and words, never tinted by brand or glass. In dark it has a 1px `status.danger.border` (F5 kit sheet, O66).
     - A labelled **WhatsApp** button.
     - Primary **Start check-in**, secondary **Log vitals**, and an overflow "…" (Edit goal, Dietary profile, Intake PDF). The hamburger goes.
     - Present on every client route, including tasks and the plan editor.
     - **Data:** the client layout (`[clientId]/layout.tsx` on web, the client stack layout on native) reads the client record through the existing `useClientDetail` hook and F7.3's prefetch helper. Screens below it read the same query, so the record is fetched once.
     - **Hub composition:** F10 rewrites `packages/app/src/features/client-detail/index.tsx` to the four tabs and the new header; it owns that file until it merges, then S04 does.
     - Glass when sticky on web.
  2. **Native header:**
     - The client name is the native large title, collapsing on scroll.
     - The chips sit in the first content row, and on iOS so does **Start check-in** (F6 mock, O71).
     - On iOS the trailing "…" opens a system menu.
     - On Android: a top app bar with overflow, and an extended FAB "Check-in" on the hub, above the navigation bar (O71).
  3. **Hub tabs:**
     - Overview · Progress · Plan · Profile: tabs on web, a segmented control on iOS, top tabs on Android.
     - Create the `progress` and `profile` route files on web and native. Until S05 and S04 replace them, Progress renders the existing Journey and Profile renders the hub's existing identity and contact facts. Turn the `journey` and `history` route files into redirects to `progress`. F10 owns these route files until it merges; then S05 owns Progress and S04 owns Profile.
  4. **Task presentation** (vitals, goal, dietary, check-in, check-in detail):
     - **Desktop:** a 480 px side sheet over the hub, with the URL changing. A direct load renders the full page with the header (for example Next parallel and intercepting routes; record the choice).
     - **Phone web:** a full-screen route with the header and no tab bar. The hub and its tabs keep the tab bar (F6 requirement 8, O71).
     - **Native:** form sheets with detents (medium for check-in, large for vitals, goal and dietary), with Cancel and Save in the sheet bar.
     - **Unsaved changes:** a dirty-state guard confirms before dismissing.
- **Mock:** header, tabs and sheet presentation on all platforms; overdue, allergic and empty clients. This is the highest-leverage mock (critique §8 #2).
- **Done when:**
  - The global conditions hold.
  - A screenshot matrix shows the header on every client route.
  - Redirect tests pass.
  - The deep-link test passes: a direct URL renders the full page; in-app navigation opens the sheet.
  - The unsaved-guard test passes.
  - Native sheet screenshots show no tab bar.
