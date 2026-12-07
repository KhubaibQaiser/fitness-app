# Build log: Glass Deck

The build's own file (design/build.md, "Reporting doc gaps and tested values"). The design lane folds these entries back into the docs. Newest entries last in each section.

## 1. Doc gaps (a doc failed the builder)

### 2026-12-06, PR 1 (Foundation)

1. **`expo-linear-gradient` is named by the docs' React Native notes (shared 3, 4, 9.x "LinearGradient") but is not installed** in `apps/mobile`, `packages/ui` or `packages/platform`. Used instead, all installed: `react-native-svg` gradients for the pools (radial, `closest-side` is the default `r=50%` of a square), the vignette, the sheen and the light edge ring (a 1 px gradient stroke inside the radius, which needs no mask); `react-native-reanimated` for the drift; a tiled PNG for the grain. React Native 0.88 also has `backgroundImage` gradient styles; not used because nothing about them is tested here.
2. **`expo-haptics` is installed** (`apps/mobile` and `packages/platform` list `~58.0.8`; `packages/platform/src/haptics.native.ts` wraps it). This settles the open check in shared 10.7.
3. **Native fonts, weight 650 (shared open point 20).** Checked in the installed packages (0.4.2): `@expo-google-fonts/onest` ships static cuts 100, 200, 300, 400, 500, 600, 700, 800, 900; `@expo-google-fonts/schibsted-grotesk` ships static cuts 400, 500, 600, 700, 800, 900 (plus italics). Neither ships a variable font and neither has 650. Nothing is substituted: `font-family.native.ts` maps only the cuts the doc's weights have (Onest 400 and 500; Schibsted Grotesk 500) and throws for 650, so a screen cannot silently draw the wrong weight. The use-font-gate loads those three. Options for the owner: (a) 600 or 700 as the stand-in for 650, per role or everywhere; (b) commit a variable TTF for each family beside the Archivo files (O90 is the precedent) and drive the weight with font variation settings where React Native supports them (not checked here, and not known to work on iOS); (c) a different weight set for native only, chosen by eye on the device. A contrast and wrapping check follows any choice, since 650 to 600 or 700 changes text width. **Ruled (O217, 2026-12-06): decide by eye in the Today screen pull request.** Native keeps throwing for 650 until then; he sees 600 and 700 on the simulator beside the prototype and chooses per role.
4. **Web fonts.** Loaded as `@fontsource-variable/onest` and `@fontsource-variable/schibsted-grotesk` through `fonts.web.css` (O216). Their own families are named "Onest Variable" and "Schibsted Grotesk Variable"; the CSS registers the same files as "Onest" and "Schibsted Grotesk", the names the doc's `f-ui` and `f-display` stacks use (the Archivo precedent).
5. **Button line height.** Section 5's Button row gives a size (15 or 16) and no line height. The prototype's buttons compute 24px (`.act` 16/24, `.a-go` 15/24, inherited from the body), and the prototype wins, so both button roles use 24. The doc should add it.
6. **Ring figure tracking at 1024 to 1279.** The row says "0 (-.03em desktop)" and sizes 40/1 for 1024 to 1279. Read as: -.03em at both desktop widths, 0 on the phone. Confirm.
7. **Growth class of the card unit and the hero's second sentence.** Section 5's text-size rule names "the card figure, the ring, the hero" as not growing and says nothing of the unit ("kg") that sits beside the figure. Treated as fixed (so the pair keeps its proportion). Confirm.
8. **High-contrast light edge.** Section 4 says the 1 px edge is drawn in `ink-2` in high contrast; it does not say whether the light edge (mid and near) stays. It is dropped there, so the outline reads as one clear line. Confirm.
9. **The grain PNG (open point 23).** Not specified. Rendered from the doc's own SVG filter in Chromium (Playwright) at 160 px, 320 px and 480 px, transparent background, as `grain.png`, `grain@2x.png`, `grain@3x.png` beside `sky.native.tsx`; Metro picks the density.
10. **Shadows and the light edge on native (open point 23).** Not specified. Used React Native's `boxShadow` (stable in 0.88): it takes several layers, a negative spread, a tint and `inset`, which draws the two-layer tinted shadows, the plain edge, the thumb highlight and the well's inset shadow and lip as the CSS writes them. The doc's two 1 px gradient strips for the well are not needed.
11. **Native blur values (open point 19).** Not specified. Android: expo-blur `intensity` is the radius in px at reduction factor 1, the rule the Floodlight surface already follows, so intensity is the tuning token's px (22, 40). iOS: the system chrome material (mid) or sheet material (near) at intensity 100 under the Glass Deck tint, as `blur-surface.ios.tsx` does. Saturation (1.6, 1.7) has no native control and is lost.
12. **When the sky re-places itself on native (open point 22).** Not specified. The hour is read once and held, as the prototype does; the light does not move while the app is open.
13. **A Metro-bundled PNG needs a type declaration** (`assets.d.ts`); no repo precedent existed for images in `packages/ui`.
14. **Token "+N" at 1024 and up.** Section 5's Token initials row gives 14/1 for desktop and 1024 to 1279 and names the 13 for the "+N" token only in the phone cell. The prototype draws 13 at every width, and the build follows it (`tokenMore`). The doc row should say so; `type-doc.test.ts` checks that role at the phone width only.

### 2026-12-06, PR A (Motion helpers)

1. **`withSpring({stiffness: 380, damping: 32})` as the doc writes it (10.1) omits `mass`.** The doc's `linear()` function is mass 1. Reanimated 4.7.1's default mass is 4 (`springConfigs.ts`), so the snippet as written would be a different, slower motion. Built with `mass: 1` explicit for all three springs; `gd-motion.test.ts` reads stiffness and damping from the doc table and checks mass 1. The doc snippets should add `mass: 1`.
2. **Open point 31 (native thumbs: physical spring or `withTiming` over the sampled curve) stays open.** Built both ways the doc gives: web runs the sampled `linear()` curve over fixed clips; native uses the physical spring (416 ms, not the 390 ms and 420 ms clips). The sampled curve is exported (`gdSpringCurve(...).points`) for a native `withTiming` if the owner rules for it.
3. **The doc does not give CSS `ease-out` for the press in (10.3).** Used the standard `cubic-bezier(0,0,.58,1)` on both platforms; the prototype's `ease-out` is the same.
4. **Reduced motion drops keyframe offsets (10.6, `anim()`).** The prototype keeps only `opacity` of each keyframe and re-spaces them evenly (an `offset` is lost). Built the same; no current Today animation depends on an offset under reduced motion (the ring's flight is skipped outright).
5. **The roll's fill and the old figure's end state are not in the doc (10.4).** The prototype removes the old figure after its fade; the build keeps it hidden (`fill: both`, `aria-hidden`) until the next change, so no completion callback is needed. Looks the same.
6. **The doc does not say how the roll box lays out on native** beyond "two stacked `Animated.Text`". Built a clipped `View` whose line height is a required prop (the travel is 80% of it).
7. **Card spring (`sp-card`) and the layout spring's "about 440 ms" note.** Nothing built for `sp-card` beyond the constants (`GD_BEZIER.card`, 440 ms); the stack and done stamp that use it belong to later pull requests.

### 2026-12-06, PR A (controls, dock, shell)

1. **Where the controls live.** The doc names no package. Glass surfaces need the platform package (`GlassDeckSurface`), which depends on `@gymos/ui`, so the components are in `packages/app/src/glass-deck/` and only their numbers (`gd-controls-spec.ts`), thumb maths, button looks and the dock's place are in `packages/ui`, where tests compare them with the doc.
2. **Dock side padding.** The doc's dock table gives no button padding; the prototype's `.dock button{padding:0}` wins, so the dock's buttons have none (the full control's are `0 14px`).
3. **Quiet phone tabs have no outer shadow.** The doc says only "3 px padding, 6 px side padding"; the prototype's phone rule (`today.html` line 164) replaces the glass shadow with the inset edge. Built as far glass inside a clip, since the shadow falls outside the box.
4. **Quiet tabs keep a 44 px touch area** through `::after { inset: -6px 0 }` in the prototype. Built as a 6 px slop: an absolutely placed child on web, `hitSlop` on native.
5. **The label colour's 140 ms `linear` fade (9.1) is web only.** The doc gives no native mechanism ("`interpolateColor`" is named only for form fields); native cuts the colour. To add on native if the owner wants it.
6. **`30ch` and text wrapping in the empty note (9.7).** React Native has no `ch`, `overflow-wrap` or `text-wrap`; they are applied on web only. The native line is as wide as its container. A native width in px needs the owner's call (the doc's `ch` depends on the font).
7. **Empty note title colour (open point 28):** built `ink` (Today's), since `ink` and `ink-sky` are equal in light and the doc leaves dark open.
8. **How the dock behaves with the soft keyboard open (open point 26)** is not specified; the dock does nothing special (it stays at its place).
9. **The dock in right-to-left.** The thumb's offset is measured from the track's inline-start edge and mirrored (`thumbPlace`); not run in an RTL browser or on a device.
10. **Native label weight 650 throws** (O217, unchanged): the active label of every segmented control uses the `segmentedLabel`, `filterTabLabel` and `button` roles' heavier weight, so on native an active segment or a primary button throws until the owner picks the substitute.
11. **The Gesture Handler root on web (build.md).** `GestureHandlerRootView` now wraps the web shell; `react-native-gesture-handler` is added to `transpilePackages` in `apps/web/next.config.mjs`. Not run in a browser or built locally (the build is CI's gate); the jsdom shell test mocks it, as jsdom has no native module. The doc has no gesture notes beyond the scrubber's `Pan` (10.9), so the Today card's drag set-up is for its screen pull request. Native has no root either (apps/mobile has none today): not added, since no native screen uses a gesture yet.
12. **The shell opt-in is web only.** `RouteEntry.fullViewport` makes the web shell draw no top bar, sidebar or tab bar; no route sets it. Native draws its own tabs in `apps/mobile/app/(coach)/_layout.tsx`: hiding them for a Glass Deck screen is for the Today screen pull request.

### 2026-12-06, PR 8 (Today, web)

1. **A blocked plan has no date** in `GET /v1/today` (`PLAN_NEEDS_REVIEW` carries a plan id and version only), so its card has no "N d" in the list and no waiting days in the token's name. Built: no figure; the name says the kind only.
2. **A red flag with no reading, or a reading the doc does not word**, has no sentence in 3.6. Built: "Red flag at the {date} check-in." then "+ and N more flags" and "Nobody has reviewed it yet."
3. **The wells and the detail pane hide when they have nothing.** With no earlier weigh-in (each row needs one before it), no earlier note and no live plan, the well is not drawn; the desktop pane is not drawn either (prototype `.detail:empty`). A client who is not a draft and has no live plan gets no plan well. The doc is silent.
4. **List rows for drafts and blocked plans.** 9.16 names no status kind for them; built `new` (no icon), with the card's strip words as the status line.
5. **The phone week total has no type role**: `weekTotal` is drawn at 1024 px and up only. Built: the "of N" line's own size at 650 (prototype `.roll`).
6. **The desktop detail pane has no name.** The prototype's `detailHTML` draws only the wells (what the front does not say); `cardBackName` is phone-only. Built as the prototype.
7. **Cmd+K does nothing on Today.** The web command palette is drawn only by the old shell's bars (`app-shell.tsx`), which a full-viewport screen does not draw. Neither Today's doc nor the shared doc says whether a Glass Deck screen keeps the palette. Today's keys ignore any key with Cmd, Ctrl or Alt held, so a palette added later is not taken over. Settled by O226 ("Drop it for Glass Deck"): full-viewport Glass Deck screens have no command palette, so nothing is built.
8. **The shared dock threw on every render with an active item**: the segmented control asked the `dockLabel` role for its heavier weight, which section 5 does not give it (500 only). Fixed in `use-gd-segment.ts`: a role with no alt weight keeps its weight when active. No screen drew the dock before Today, so no existing screen changes.
9. **The deck entrance plays on every visit** (the screen remounts when the coach comes back from an action); the deck's place (top client, filter, done clients) survives through module state, so the card is as it was (O215). The doc does not say whether the deal replays on return. Pass 2 (browser) left this as built: whether the deal, the token rise and the nudge replay on return is the owner's call.
10. **The skeleton is web-only** with the shared skeleton block; the 6 waiting tokens (phone) and 8 waiting rows (desktop) show before the count is known, and a later load keeps the last count (O225).
11. **Pass 2, `__DEV__` on the web server.** React Native Gesture Handler reads Metro's `__DEV__` global at module load; Next does not define it, so any page under the shell's Gesture Handler root threw a ReferenceError during server render (seen as a 500 on the Today harness). Fixed with `compiler.define` in `apps/web/next.config.mjs`. Signed-in pages on `main` likely have the same fault; not checked there.
12. **Pass 2, shared parts the screen proved wrong or missing** (no existing screen draws them in these states):
    - `GdSegment` laid a text-only segment out as a column, so the phone dock's labels stacked; a segment with no icon is now a row.
    - `GlassSurfaceBase` spreads its `style`: an array style throws in the browser ("Failed to set an indexed property"). Today's card now passes objects; the base is unchanged.
    - `GdSegmented` takes optional button padding, gap and hidden counts: Today's desktop tabs (372 wide) need padding 6, compact padding 2 and gap 4 to fit, and the counts hide while loading (4.1).
    - `GdWeekRing` takes `empty` (the disc only, while loading, 4.1).
    - `GdButton` takes an icon, an accessible name, icon-only and `aria-keyshortcuts` (Skip, 3.10) and a `hero` kind for "Open Clients" (today.html `.hero-go`: 48 high, padded 20, far glass, arrow), not named in shared 9.2.
    - `GdAvatarToken` and `GdListRow` take `quiet`: on the cleared day a done disc is `g1` with an `ink-2` check (today.html `.cleared .tok.done .disc`); Today 3.8 does not say it.
13. **Pass 2, glass depth of the waiting card and the detail pane.** The prototype draws both on far glass (`.card.wait`, `.detail`); pass 1 built them mid. Built far.
14. **Pass 2, a bug in the deck: several clients leaving in one answer.** Each was marked done from the same stale deck, so only the last stuck. Fixed; a jsdom test covers it.

## 2. Contradictions

### 2026-12-06, PR 1 (Foundation)

1. **No-blur fallback.** Section 4 first says that with no `backdrop-filter` mid and near glass "take the near tint `g3` (solid, no blur)", then, in the same paragraph, rules (O200) an opaque fill (`#f9fbfb` / `#061c21`; far `#f4f7f7` / `#061b20`). Built the ruling; the `g3` sentence is stale.
2. **The glass tint tokens appear twice** (sections 2.2 and 4.1) with equal values. `tokens.test.ts` checks every code tint against each table that lists it, compares the two doc tables with each other, and fails when a token the doc names in 2.1, 2.2 or 4.1 is missing from code, so changing one table without the other fails a test.

### 2026-12-06, PR 8 (Today, web)

1. **O222 and the brief.** Where the ruling's wording and the PR 8 brief's order of work differ on what the web build covers first, the brief's web-first scope was built; native is a later phase (section 3 below).

## 3. Tested native values (doc says / tested value / device)

### 2026-12-06, PR 1 (Foundation)

No native value was run on a device in this pull request: the unit's brief limits it to what tests can verify. Every row below is therefore "not run" and is a first value to test, not a tested one.

| Value                                                 | Doc says                               | Value built                                               | Device  |
| ----------------------------------------------------- | -------------------------------------- | --------------------------------------------------------- | ------- |
| Mid and near blur, Android 12 and up                  | not specified (open point 19)          | `intensity` 22 and 40, reduction factor 1                 | not run |
| Mid and near blur, iOS                                | not specified (open point 19)          | system chrome and sheet material, intensity 100           | not run |
| Saturation 1.6 and 1.7 on native                      | not specified                          | dropped                                                   | not run |
| Weight 650 on native                                  | not specified (open point 20)          | none, throws (item 3 of section 1)                        | not run |
| Shadows, inset edges and wells                        | not specified (open point 23)          | `boxShadow` layers                                        | not run |
| Light edge ring                                       | not specified (open point 23)          | SVG gradient stroke, 1 px, inset 0.5                      | not run |
| Sky pools                                             | "a Skia canvas, or two gradient views" | SVG radial gradient, Reanimated drift 46 s and 58 s       | not run |
| Icon path strings with `.500.500` and `01-` arc flags | exact strings of section 8             | kept character for character, drawn by `react-native-svg` | not run |

### 2026-12-06, PR A (Motion helpers)

No native value was run on a device (the brief forbids the simulator and emulator). First values to test, all "not run":

| Value                                            | Doc says                                               | Value built                                                          | Device  |
| ------------------------------------------------ | ------------------------------------------------------ | -------------------------------------------------------------------- | ------- |
| Control spring on native                         | `withSpring({stiffness: 380, damping: 32})`, 416 ms    | the same plus `mass: 1`                                              | not run |
| Layout spring (FLIP, panel)                      | `withSpring({stiffness: 260, damping: 28})`, 492 ms    | the same plus `mass: 1`                                              | not run |
| Turn spring                                      | `withSpring(1, {stiffness: 240, damping: 24})`, 512 ms | constants only (`GD_SPRINGS.turn`); the turn is a later pull request | not run |
| Card curve                                       | `withTiming` 440 ms `Easing.bezier(.3, 1.4, .5, 1)`    | constants only                                                       | not run |
| Press in and release                             | `Pressable` plus `withSpring`                          | `withTiming` 80 ms bezier(0,0,.58,1), `withSpring` control           | not run |
| Count roll                                       | two stacked `Animated.Text`, 200 ms `IN`, 260 ms `OUT` | `withTiming` per figure, travel 80% of line height                   | not run |
| Arrival                                          | fade and scale in from .5 over 300 ms `OUT`            | `withTiming` on opacity and scale                                    | not run |
| `withSpring` rest thresholds (`energyThreshold`) | not specified                                          | Reanimated defaults                                                  | not run |

### 2026-12-06, PR 8 (Today, web)

No native screen is built in this pull request: the native app keeps the old Today (`HomeScreen`) and its tabs. The one native value set here is the 650 substitute.

| Value              | Doc says                         | Value built                                                                                                                       | Device  |
| ------------------ | -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- | ------- |
| Weight 650, native | O217: one substitute, 600 or 700 | 600 (`GD_NATIVE_650_SUBSTITUTE` in `packages/ui/src/glass-deck/font-family.native.ts`); the font gate loads both 600 and 700 cuts | not run |

### 2026-12-07, PR 8 pass 4 (Today, native, device run)

Seen on the iPhone 17 simulator (iOS 26.5, Expo Go, Metro in watch mode) by eye, beside the pass 3 prototype captures. No value below was measured with an instrument: "seen" means it renders and looks right next to the prototype, not that it was compared number for number. The host's load average was 29 to 42 during the run, so no timing here is reliable. Android: see the note under section 4.

| Value                                    | Doc says                                               | Tested value                                                                                       | Device                                                                                                        |
| ---------------------------------------- | ------------------------------------------------------ | -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Mid and near blur, iOS (intensity, tint) | not specified (open point 19)                          | as built: chrome and sheet material, intensity 100, Glass Deck tint over it                        | iPhone 17 sim: seen, light and dark; not compared number for number                                           |
| Light edge                               | not specified (open point 23)                          | as built: SVG gradient stroke, 1 px, inset 0.5                                                     | iPhone 17 sim: seen on card, tabs, dock and tokens                                                            |
| Shadows                                  | not specified (open point 23)                          | as built: `boxShadow` layers                                                                       | iPhone 17 sim: seen; the card shadow shifts with drag direction                                               |
| Text metrics                             | section 5 type roles                                   | as built                                                                                           | iPhone 17 sim: seen; no clipping on the tabs, tokens or card                                                  |
| Card curve                               | `withTiming` 440 ms `Easing.bezier(.3, 1.4, .5, 1)`    | as built                                                                                           | iPhone 17 sim: drag snap-back seen; duration not measured (host load)                                         |
| Turn spring                              | `withSpring(1, {stiffness: 240, damping: 24})`, 512 ms | as built                                                                                           | iPhone 17 sim: turn to back and to front seen; duration not measured                                          |
| Frozen backdrop swap                     | not specified                                          | as built                                                                                           | not checked on its own: no frame was caught at the swap                                                       |
| Glint angle                              | not specified                                          | as built                                                                                           | not checked: no frame was caught mid-glint                                                                    |
| Gesture velocity (throw)                 | as `today-drag` thresholds                             | as built; velocity read from the pan's `onDeactivate` (Gesture Handler 3 hook API)                 | iPhone 17 sim: a fast upward fling skips; a slow short drag snaps back                                        |
| Weight 650, native                       | O217: one substitute, 600 or 700                       | 600 is the value left in the branch; 700 was shown for comparison and reverted                     | iPhone 17 sim: `native/ios-650-as-600-light.png` and `native/ios-650-as-700-light.png` for the owner's choice |
| Grain                                    | a tiled texture                                        | a grid of 160 px tiles (`grainTilesPerSide`), since iOS Fabric does not tile `resizeMode="repeat"` | iPhone 17 sim: no lighter 160 px patch any more                                                               |

## 4. Evidence notes

### 2026-12-06, PR 1 (Foundation)

1. **Turning card (g2f), decided.** The prototype's turning `.side` wears only the inset 1 px edge (`today.html` lines 199 and 203); the lift under it is a separate `.shd i` layer drawn with `lift-sh`. The prototype wins, so `g2f` has no outer shadow on web (`--gd-shadow-now:0 0 0 0 transparent`) and on native (`shadow` is empty); a test in `glass-spec.test.ts` fails if it comes back. The doc (lines 57, 163, 176) says only "no live blur" and is silent on the shadow; it should say so. The lift (`lift-sh`) is not built here: it belongs to the card turn, a later pull request.
2. **No prototype sample for the solid fallback.** The prototype has only a stale `@supports` rule for g3; `solid-build-*` has no pair.
3. **No Today sample for `chartNotePill`**, and the `alert` and `off` icons come from the clients and auth prototypes (their `<symbol>` markup is injected into today.html for the icon pairs).
4. **Compact (1024 to 1279) type metrics** are not in the 1440 pair. `type-doc.test.ts` reads section 5's type-role table and compares the roles built here (size, line height, face, weight, tracking) at the phone, 1024 to 1279 and desktop columns. It resolves "same" cells, and a variant the doc names inside another role's cell (a short card, filter tabs, the "+N" token, the Today-row button, the hero's second sentence, the week total) is checked only at the widths where the doc names it (item 14 of section 1). The button's line height is not in the doc (item 5), so it is checked for size only.

### 2026-12-06, PR A (Motion helpers)

1. **Frame sequences** are in `docs/pr/feat-gd-02-motion/`: each shows the prototype (`today.html`) above the build, frozen at 0, 25, 50 (midpoint), 75 and 100% of the clip, by pausing every Web Animation and CSS transition and setting its time. The build is rendered on a temporary harness (deleted) that bundled the real helper sources with react-native-web in Chromium; the harness is not in the branch. The three springs' `linear()` strings and settle times are identical to the prototype's `SP.ui`, `SP.layout` and `SP.flip` (compared as strings in the browser).
2. **No prototype counterpart:** the turn spring (the prototype's card turn is a rotation, not a helper-level motion) and the card curve `sp-card` (used by the stack, drag snap-back and stamp, which are later pull requests). Their constants are checked against the doc text only. The layout-spring frames compare the prototype's rail tokens (different tokens, same spring and FLIP step) with the harness tokens.
3. **Native frames were not captured**; the native hooks are checked by a Reanimated-mocked test (press) and by typecheck.

### 2026-12-06, PR B (avatar token, week ring, weigh-in chart, list parts)

Checked by tests against the doc's own text and tables (`gd-avatar-logic`, `gd-ring-maths`, `gd-chart-maths`, `gd-list-logic`), by typecheck and lint. Nothing was rendered: no browser, device or simulator was run, so every web CSS or Web Animations path and every native Reanimated path below is **not run on a device**.

1. **The doc's ring figure sizes do not follow one rounding.** The 120 px ring's 56 to 45 to 38 and the 88 px ring's 40 to 32 to 28 cannot both come from the phone's ratios (.81, .69, or 13/16 and 11/16) with one rounding rule (56 x .69 = 38.6 gives 38 only by cutting; 40 x .69 = 27.6 gives 28 only by rounding). Built: the doc's stated numbers as a table for the 44, 88 and 120 rings; the hero uses its size x .81 and x .69 unrounded.
2. **"1.0k" is cut, not rounded** (1999 gives "1.9k"), so the figure never overstates. The doc does not say. Counts from 10000 would give five characters; not specified.
3. **"+N" counts hidden to-do clients only** (Today 3.4). Hidden done clients are not counted; the doc is silent on a mix. Order: current first, then to-do, then done.
4. **The shared press is .96 only** (`useGdPress` takes no scale), but a list row presses to .98 (9.16). Built a row hook with .98 that reuses `gdPressTransition` and the press springs. Suggest `useGdPress` take a scale.
5. **Checkmark in the token:** 9.4 gives its size (20 px) but not its stroke; built with the default icon use (20 px, 1.75).
6. **The status-line icons are not named in 9.16.** Built from the Clients prototype: `flag`, `clock` (overdue, due), `se` (off track), none for new and on track.
7. **Native dash and gap of the no-data line** are not specified (open point 30): built 4 and 4. Native area and end-dot draw-in values are open too: built as a fade with the line's progress. Not run on a device.
8. **The waiting row does not breathe**: that is the skeleton's (9.8), another part's. Bars are static `field`.
9. **Row focus ring (offset -2) is not built**; it is the screen's focus style (section 12).
10. **`GlassSurfaceBase` always draws far glass's drop shadow**, which the tray and the token disc must not have (O200), so `GdFarPlate` is a shadowless far-glass plate (same spec, fill, sheen, edge).
11. **react-native-svg has no `pathLength`**, so the arc is drawn in the circle's own units (circumference 119.38); the doc's 100-unit formula is tested and scaled.
12. **The motion helper `withGdSegments` is native-only** (`gd-sequence.native.ts`); the web parts use Web Animations with the curve per keyframe segment through `gdAnimate`.
    Shared-parts pull requests carry no screenshots or frame sequences (new ruling, 2026-12-06). The motion helpers are proved by tests against the doc's values. In a throwaway browser run (not kept) the three springs' `linear()` strings and settle times matched the prototype's `SP.ui`, `SP.layout` and `SP.flip` exactly, and the press, roll and thumb frames matched by eye. No prototype counterpart: the turn spring and the card curve `sp-card` (later pull requests). Native was not run; the native press hook is checked by a Reanimated-mocked test.

### 2026-12-06, PR 8 (Today, web)

Checked by unit tests (data, queue, drag, layout, keys), a jsdom render of the screen on the web (deck, action hand-off, keys, bad data, lost connection, 10 s time-out, cleared day, desktop list and detail) and `pnpm --filter @gymos/web build`. No browser, simulator or device run was made by the builder; screenshots and frame sequences are the coordinator's. Motion (deal, drag, throw, turn, done moment, ring flight) is therefore **not seen in a browser** yet; jsdom ends every Web Animation at once.

Pass 2 (browser, Playwright Chromium on a temporary harness route with fixture answers, the prototype's clock and data): each state in 4.x beside the prototype at 390 by 844 and 1440 by 1000, light and dark, as prototype, build and difference, in `docs/pr/feat-gd-08-today/states/`. Skip, back, filter change, turn and deal were paused at their start, middle and end beside the prototype, light only, in `docs/pr/feat-gd-08-today/motion/`. Not frame-compared: drag and throw, the done moment and the ring flight (checked by the end state and a jsdom test only), the count roll, the nudge. The deal's middle frame is not in step: the build's deal starts on the data answer and the capture paused it late.

### 2026-12-07, PR 8 pass 4 (Today, native, device run)

1. **The crash (SIGABRT a few seconds after the deck mounts).** Cause: the card's shadow style worklet called `shadowShift`, a plain function, on the UI thread. Reanimated throws there, and inside the frame callback the error is uncaught, so the app aborts. Fixed by working the value out before the worklet (`use-today-card.native.ts`). Before: 3 of 3 runs crashed. After: no crash in more than 2 minutes with the deck mounted, nor through the rest of the run. Jest has no worklets runtime, so no unit test covers it.
2. **Native views collapsed to their padding** (thin bar for the filters, flat oval for the dock, clipped token row): `flex: 1` gives a zero basis inside a parent with no set height. `GdSegmented` and `GdPressable` now use `flexGrow: 1` (test: `apps/mobile/src/__tests__/gd-native-collapse.test.tsx`). The NaN path errors (`CGPathCloseSubpath`) seen 48 times before were 0 after; tied to the zero-size views by inference, not proven one by one.
3. **The grain showed as one lighter 160 px patch**: iOS Fabric does not tile `resizeMode="repeat"`. Now a grid of tiles.
4. **The week ring stayed hidden** when it moved within the same view (no new `onLayout`). It now measures when the move commits as well (test: `today-ring-flight.test.tsx`).
5. **States and motions on the iPhone 17 simulator**, screenshots in `docs/pr/feat-gd-08-today/native/`: loading, populated, empty filter, light and dark; turn (both ways), drag snap-back, skip throw, filter change. Not checked: day cleared, error, offline, done moment, ring flight, long names, keyboard back, nudge, jump, the deal and chart wipe at their midpoint, many clients beyond the 151 seeded. These need data or network states the seeded account does not give, or a frame capture faster than the simulator screenshot (about 1.5 s per frame under load).
6. **The skeleton showed for about 33 s** in two cold launches (frame clock, light and dark), against 4.0 s from mount to data in an earlier logged run. The host's load average was 29 to 42; the cause is not isolated.
7. **The week line "of N this week" sits under Expo Go's gear button** at the right edge, so whether it overflows was not checked.
8. **Android not run.** The `Medium_Phone_API_37.0` emulator cold-booted (no `default_boot` snapshot) and stayed "offline" to adb for about 20 minutes, also after an adb server restart, so the app was never opened there. No Android value, state or screenshot is recorded; the grain tiling and the layout fixes are unverified on Android.
9. **Android dropped** (owner, 2026-12-07): mobile focus is iOS for now. Item 8 stands as the record of the one attempt.
10. **UI thread audit.** Every per-frame value (drag follow, tilt, stamps, stage light, turn, nudge, throw, ring flight, roll, press) is a Reanimated shared value written in a worklet; the pan's `onUpdate` calls only worklet helpers (`rubberBand`, `tiltDeg`, `intentOf`). JS is reached only once per event through `scheduleOnRN` (pan start and end, tap, an animation's end). Timers and `requestAnimationFrame` in the deck start discrete steps, not frames. No legacy `Animated`, no `useAnimatedReaction` back to JS.
11. **Haptics (shared 10.7, O200).** Today has two of the five moments, both wired through `@gymos/platform` `haptic` on `expo-haptics` (installed): the done moment (`success`: iOS notification success) and the ring settling as the hero on a cleared day (`drop`: iOS light impact). None on turn, skip, filter or opening a client, as ruled. Doc gap: "the stamp lands" does not say which instant (the stamp starts at 0 ms and scales in over 300 ms on an overshooting curve); built at 0 ms. The simulator plays no haptics, so they are unverified on a phone.
12. **Open to deck shown: 33.6 s** on a cold `openurl` into Expo Go (dev bundle from Metro, load average about 3): blank until at most 12.3 s (bundle), Today and the skeleton by at most 21 s, the deal ending at 33.6 s. Dev mode, so not a release figure. Frame rate during drag, throw and turn was not measured: the Expo Go performance monitor was switched on but drew no overlay, and simulator frame rates do not stand for a phone.
13. **Pixel comparison.** The native app runs on the live seeded API (151 clients, the real clock and hour), the prototype on fixture data, so the two cannot be diffed pixel for pixel; a native fixture mode would be needed. By eye beside `states/*-phone-*`: layout, spacing, type, card, peeks, tokens, tabs and dock match. On 7 December (a Monday) the week had no total and the header ring was hidden, matching the prototype's no-week state (`native/ios-noweek-overdue-dark.png`).
14. **Seen once:** coming back from Account through the old tab bar, both the old tab bar and the Glass Deck dock showed for a frame.

### 2026-12-07, PR 8 pass 5 (fixtures, long queue, render cost)

1. **Fixtures.** `today-fixtures.ts` holds the prototype's "mine" clients (Demo client 1, 4, 5, 2, 6, 8, 10, 12; week 3 of 9) as raw `GET /v1/today` answers, plus loading, empty filter, no week, cleared, error (server and network), offline, bad data, done (the top client leaves after 2.5 s), clearing (the last client leaves), long names (two-line names, 1200 days, week 1250 of 2360) and 500 clients. Dates count back from the real day, so the day counts match the prototype and the dates sit two days later than its 5 December. Order follows O200 (drafts last), so Demo client 2 is eighth, not fourth as in the prototype.
2. **Desktop list, 500 clients, `next dev` (not a release build), headless Chromium at 1440x1000, `/dev/today?fixture=many`.** Before: 500 rows in the DOM, first row drawn 2365 to 2513 ms after navigation (three warm loads), and the mouse wheel did not move the list (no scroll container; the frame's `overflow: hidden` clipped it). After: 21 rows in the DOM, first row 718 to 853 ms, the wheel scrolls. Frame intervals while scrolling 1000 px/s: p95 33.4 ms, longest 50 ms, against an idle p95 of 33.4 ms in the same headless browser (it runs at 30 frames a second), so no frames lost beyond its own rate. A 9000 px/s programmatic sweep (end to end in 3 s) drops to p95 100 ms in dev. Method: a MutationObserver marks the first row; `requestAnimationFrame` deltas while `scrollTop` moves.
3. **Keyboard.** 40 Tabs from row 11 visited rows 12 to 51 in order, every focused row in view; the focused row's neighbours are always drawn, so Tab never leaves a windowed list early. Each row is a list item with `aria-posinset` and `aria-setsize` (500).
4. **Renders, dev build, 500 clients, counted with React DevTools' rule (a fiber with PerformedWork, unvisited subtrees skipped).** Desktop: a skip re-renders 2 list rows (the old and new current), a filter change re-renders the 21 drawn rows, a 60 px drag and release has 2 commits and 11 component renders in all (no render per frame). Phone (390): skip 4 commits, drag 2 commits and 12 renders. Cards are not memoised yet: a skip re-renders the 4 drawn cards' fronts 15 times over its commits.
5. **Native fixture route not seen on device.** In Expo Go on the iPhone 17 simulator, `exp://127.0.0.1:8082/--/dev/today?fixture=populated` and even `exp://127.0.0.1:8082/--/clients` both opened the live Today screen (signed in from an earlier session): deep-link paths do not route in this setup. The route is in the bundle (checked in the Metro bundle). Token initials read "AD" for "Adnan (Demo)" on device after the fix.

### 2026-12-07, PR 8 pass 6 (iOS fixtures on the device; stopped early)

Written by the coordinator from the builder's report; the device findings are the builder's, seen by eye on the iPhone 17 simulator (Expo Go, Metro on 8082), not re-run.

1. **Why the fixture link opened live Today.** Expo Go on iOS gives expo-router no launch URL: `expo-linking`'s `getLinkingURL()` returns null while React Native's `Linking.getInitialURL()` holds `exp://…/--/dev/today`. The root layout now reads the launch path once the session guard and splash settle and replaces the route (`apps/mobile/src/expo-go-launch-path.ts`), only when `executionEnvironment` is `StoreClient`, so dev clients and release builds are untouched. A signed-out link to a coach screen still lands on Sign in (test). Cold links only: a second link opened while the app runs still does not route.
2. **react-native-svg on iOS ignores the alpha in an `rgba()` `stopColor`**, so every token's far plate had an opaque white sheen. The alpha goes in `stopOpacity` (`gd-far-plate.tsx`, test `gd-far-plate-sheen.test.tsx`).
3. **A Reanimated animated style's opacity wins over a static opacity on the same view**, so the quiet done token kept a solid lens on the cleared day. The `opacity: 0` sits on a wrapper view (`gd-avatar-token.native.tsx`, test `gd-avatar-token-quiet.test.tsx`).
4. **React Native `Text` in a row needs `flexShrink` to show an ellipsis** (the offline line in `today-header.tsx`; seen in light mode, no unit test).
5. **The done fixtures hold for 8 s** (was 2.5 s) so Expo Go's red box (issue 332) can be dismissed before the done moment plays.
6. **States.** All 13 fixtures were shot in light and dark; `offline` and `loading` dark were not retaken after the header fix. The shots are not in the branch yet. Differences left: the simulator is 402 by 874 pt with 62 and 34 pt insets against the prototype's 390 by 844 with none, so cards and charts are shorter and long text cuts at other points; Expo Go's gear covers the week ring label, so the long-names week line is still unchecked.
7. **Motion.** Recorded and frames pulled for the done moment (glint, stamp, next card), the clearing day (ring flight, cleared day, quiet token) and the deal's start; not compared with the prototype's midpoints. Not checked: turn, drag, snap-back, skip throw, nudge, jump, chart wipe, frozen backdrop swap, glint angle, filter change, reduced motion.
8. **Not done:** card render cost (pass 5 item 4 stands), haptics beyond pass 4 item 11, the old tab bar with the dock (not reproduced in one try, on live data). **Found, not fixed:** tapping Account from `/dev/today` showed a blank red native screen.
