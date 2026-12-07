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

### 2026-12-07, PR A1a (form parts: field well, reveal, code cells, shake)

1. **`pattern="[0-9]*"` (9.13) has no React Native prop.** `TextInput` takes no `pattern`. The numeric keyboard comes from `inputMode="numeric"` on the web and `keyboardType="number-pad"` on native; the digits-only rule is the input filter, which does not need the attribute. `GD_FORM.cells.input` keeps only `inputMode` and `autoComplete`.
2. **The doc's `<label for>` has no React Native element.** The input carries `aria-label` (the label text without the asterisk), and the label `Text` is drawn over the well. The asterisk is `aria-hidden` on the web and hidden from accessibility on native.
3. **Native has no `aria-describedby`.** The web input points at its message line; on native the input's `accessibilityHint` carries the error (or helper) sentence, and the error line is a polite live region. `aria-required` and `aria-invalid` are passed on both.
4. **The asterisk's weight 600 (9.11) has no native cut.** `font-family.native.ts` maps only Onest 400 and 500. The asterisk is a nested `Text` with `fontWeight: '600'` over the label's face: true 600 on the web (variable font), the label's 500 on a device. Part of the owner's weight call (O217).
5. **The code digit is display 650, so it throws on native** (O217, unchanged): `GdCodeDigit` cannot draw on iPhone or Android until the owner picks the stand-in. The new `codeDigit` role follows `type-doc.test.ts` like the others.
6. **Autofill hold-off (9.11) not built.** The doc marks it untested; it needs a pseudo-class rule on the input, and React Native Web's `TextInput` takes no class. A web-only input would be needed. Left out.
7. **Digit arrival delay is the cell's own index times 28 ms** (the prototype's `i*28`), so a paste that fills cells 3 to 5 starts 84 ms in. The doc says "28 ms apart, left to right", which fits both; the prototype wins.
8. **The "caret kept at the end on focus, click and key up" is a controlled `selection`** (`start` and `end` at the value's length on every render), not three event handlers. Same result for the user; not run in a browser or on a device.
9. **The shake's "error" haptic also fires under reduced motion.** The doc says the shake never plays under reduced motion and says nothing of the haptic, which follows the phone's own setting (10.7). Built so: motion off, haptic on. Confirm.
10. **The reveal puts focus back with `focus()`**, which React Native Web gives no `preventScroll`. The prototype passes it; a page that scrolls on focus would need the screen to hold its scroll.
11. **"Changing to another form resets every reveal to hidden" (9.12)** is by remount: the reveal's state lives in the field, so a screen that keys each form (the panel's `contentKey`, A1b) resets it. A field that stays mounted across forms would keep its state.
12. **The slash is an SVG presentation attribute moved by a CSS transition** (`.gd-reveal-slash`), as the ring's arc is. It relies on the browser transitioning `stroke-dashoffset` set through the attribute; not run in a browser.

### 2026-12-07, PR A1b (form parts: panel, resize, exchange, waiting and success)

1. **The top edge is not carried on native (9.10, 10.8).** The doc asks for `translateY` as well as height. A native panel's top edge moves only when the screen's layout moves it, and reading that needs the panel's window position, which depends on the screen's scroll and fit rules (auth 4). Built: height only on native; the web carries both. For the screen's pull request.
2. **The web resize is triggered by the content's size.** A `ResizeObserver` on the content tells that something changed; a page that moves the panel with no change to its content (a scroll) is not a change, so the resting box is refreshed on scroll and resize instead. The doc's "neither the height nor the top changed" test is `gdPanelResize`; not run in a browser.
3. **The exchange animates the top edge too when it moves.** The doc says the exchange runs on the height only (the top is not carried, auth's file notes); one resize hook serves both, so a content change that also moves the panel carries the top. To split if auth's desktop notes show it matters. **Corrected in PR A2 fix round 3:** on a change of content the web carries only what the layout does not move by itself; see there.
4. **The leaving content (web) is a static copy, not a live tree** (fix round 1; see there).
5. **The panel's other buttons and links doing nothing while the primary waits (9.14) is the screen's rule.** `GdButton` ignores a press while its `form.phase` is not `idle` and says `aria-busy`; it cannot reach the links beside it.
6. **`expo-linear-gradient` is not installed (build log, PR 1, item 1),** so the band is a View with the `backgroundImage` linear-gradient style (React Native 0.88 and React Native Web), translated and clipped by the button. Not run on a device.
7. **The native label slide (14 px) uses the control spring,** not the sampled curve over 390 ms (open point 31, unchanged).
8. **`GdRoll` is typed as its web file for native callers** (`@gymos/ui` exports one name; the bundler picks `gd-roll.native.tsx`). Fix round 1: `GdRollNative` in `gd-roll-native.ts` holds the one cast; removing it needs both roll files to share a props type, and the Today branch changes both, so it is left for after it merges.
9. **The `ls` and `ls0` tokens are in `gd-form-tokens.ts`,** not in `GLASS_DECK_COLORS`: `tokens.test.ts` compares every colour with the tables of sections 2 to 4, and these two are in 9.14.
10. **Words rolling back ("Try again", then the button's own).** The button takes `label` and `form.waitingLabel`; the screen passes "Try again" as `label` after no answer and the roll does the rest. Success keeps the waiting words while the label fades.

### 2026-12-07, PR A1a fix round 1

1. **The native reveal's pressed state.** React Native 0.88 has no `aria-pressed`. It has `accessibilityRole="togglebutton"` and `accessibilityState.checked`; the reveal uses those (it exposed `selected` before). A screen reader says "on" or "off" where the web says "pressed". Closest supported; owner to confirm on a device.
2. **The code cells' label stays `ink-2` on focus** (9.13 and the prototype's `.otp .lb`); 9.11's label-to-`ink` rule is for the field well only. Fixed.
3. **An empty string is no line.** A helper or error of `""` takes no space and sets no `aria-describedby` (9.11); one function, `gdLine`, decides.

### 2026-12-07, PR A1b fix round 1

1. **The leaving content on the web** (was a second live React tree: forwarded refs overwritten then nulled, ids twice, mount effects replayed). Now a static copy of the old content's DOM: as the old content unmounts, a layout effect's cleanup (which React runs before it removes the node) takes `cloneNode(true)` of it; the exchange puts the copy in an absolutely placed layer at the panel's 12 px padding, strips `id`, `name`, `for` and the `aria-*` references from every element of the copy, makes the layer `inert` and `aria-hidden`, and removes it when its 100 ms fade ends. A copy keeps no input state beyond the value attribute React writes and no event handlers, which is right for 100 ms. A newer change cancels the running fade and the older fade's end clears nothing (a token).
2. **Strict Mode:** the exchange compares the key with a previous-key ref instead of flipping a first-run flag, so a double-run effect on mount does not play it.
3. **Accessible name:** while the primary waits or after it succeeds it is named by the words on show (`gdGoWords`); `aria-busy` stays.
4. **Addition to 9.10:** the web panel has `role="group"` so its `aria-labelledby` is honoured (a `div` with no role is not named by it). Native has `aria-labelledby` as before.
5. **Native exchange:** the old content is a snapshot shown once more in an absolutely placed layer at the panel's 12 px padding, fading and sliding out over 100 ms `linear`, cleared by a timer of the same length (guarded by its key); it replaces `exiting`, so the new content never sits below it and `onLayout` measures only the incoming content. On native the old content is still a second live tree (there is no DOM to copy); it is `pointerEvents="none"` and hidden from accessibility.
6. **The waiting primary's native motion depends on primitives** (`labelShift`, `label`, `arrow`, `check`, `band`), so a parent re-render no longer restarts the spring, the fades or the check.

### 2026-12-07, PR A1b fix round 2

1. **Leaving context (native).** The old content of an exchange is rendered under `GdLeavingContext` (true). The parts inside forward no refs (the screen's `inputRef` stays on the live field), do not shake or buzz, and the error line plays no arrival. Fix round 3 added the success haptic to that list. It shows the last committed values, static, for 100 ms. Not verifiable without a device.
2. **Success haptic (10.7).** On native, as the check starts to draw (140 ms in; at once under reduced motion), once per success; not in the leaving copy.
3. **Resize rework.** Height from `offsetHeight`; the box is re-read while the screen is not ready and as it turns ready; the observer is set up in a layout effect, so the "from" box is taken before the first paint of new content; a page scroll or resize refreshes only the top, passively, and not while the content's height differs from the last settle.
4. **The copy is taken and stripped before the ready check.** It is stripped as it is taken (in `onLeave`), so a copy that is never shown holds no secret in a ref; the layer is cleared in a `finally`, and a failed fade is not swallowed.
5. **Secret marking.** The password field's input and the code input carry `dataSet { gdSecret: 'true' }` (web `data-gd-secret`), and so does each digit drawn in the code cells. `gdStripCopy` empties every element matching `input[type="password"], [data-gd-secret]`: an input's attribute and property, any other element's text. A revealed password is `type=text` and is caught by the mark.
6. **Reduced motion:** the primary's arrow fades over 120 ms (10.6), as the label and the check do. `GD_FORM.panel.reducedInMs` is removed (nothing read it).
7. **Known limit, not fixed here:** a scroll during the 492 ms resize is ignored by the page-scroll refresh (it skips while an animation runs) and the top is not refreshed after the animation ends, so the next content change can carry a wrong offset by the scroll distance.

### 2026-12-07, PR A1b fix round 3

1. **The code cells' digits are secret too.** The six digits sit as text in the cells of the copy, so each digit is marked and the copy's stripper empties it; the cells show empty for the 100 ms.
2. **The leaving copy's tests** run the real selector string (a small evaluator for `tag[attr="v"]` and `[attr]`), and the marking itself is asserted (`gd-field.test.ts`, `gd-code-cells.test.ts`, `gd-code-digit.test.ts`).
3. **Tests that named more than they checked** are renamed or tightened (the exchange test for a copy taken before ready; the leaving timer asserts its `withTiming` target and 100 ms, linear). The resize test's observer now reports on `observe()`, and a change of key is driven end to end.
4. **Tests of the leaving behaviour** on native: the shake, the success haptic, the message line's skipped entering, and the provider that says "leaving".

### 2026-12-07, PR A2 (auth screens, S01)

The first time the form parts were drawn in a browser. Web only: see section 3 for native.

1. **One panel, three routes.** The doc draws five contents of one panel (auth 1, 7.6) and keeps the three routes (auth 2). On the web the screen is drawn by the public layout, which stays mounted across `/login`, `/signup` and `/forgot-password`; each page draws nothing; a link changes the content and pushes the route, and the browser's back and forward are followed. On native a route change in the stack replaces the whole screen, so each route starts the screen at its content and the screen then moves between contents by itself, with no route change.
2. **What "ready" means for auth (7.1).** Auth loads no data. Built: the screen is ready when its two first faces (Onest 400, Schibsted Grotesk 650) have loaded; a face that fails to load is logged and the stack's next face is drawn. The server render draws only the sky, because the layout depends on the window's width.
3. **Before the skeleton's 150 ms (7.1).** The doc says when the skeleton shows, not what the panel holds before. Built: the skeleton's blocks at opacity 0, so the dealt panel has its final size.
4. **The theme switch on a 390 px phone (open point 17), measured.** The control is 128.7 by 52. Centred on the wordmark's line it would span y 106.2 to 158.2 and x 245.3 to 374, over the sentence row (which starts at y 150.2 and runs to x 314 for sign in): 8 px of overlap. Built: its foot on the wordmark's foot (y 94.2 to 146.2), 4 px clear of the sentence, 16 from the right edge. Desktop: 32 from the top and the right, as the doc says. A choice for the owner.
5. **The brand during a panel resize (open point 16).** Built: when a change inside one content moves the brand (the phone fit, or a desktop pair taller than the window), the brand rides the same layout spring as the panel's top edge, at every width. When the content itself changes the brand re-centres at once, as 5.1 describes. On the phone the prototype's brand jumps while the panel's top is carried; the build rides. A choice for the owner.
6. **"A real form with a submit button" (8.2, 9) is not met to the letter.** The shared primary is a pressable with `role="button"`, not a submit button, and `packages/app` may not write raw elements. Enter submits from every input through the input's own submit handler; there is no `form` element.
7. **Shared part changed: `GdCodeCells` takes `onSubmitEditing`.** React Native Web's `TextInput` stops key events from reaching a parent, so the screen could not hear Enter in the code input. Test: `gd-code-cells.test.ts`.
8. **Shared part fault, worked around, not fixed: the form primary collapses to its label's height on the web.** `GdButton`'s row is `flex: 1`, and on the web the row's style is merged onto the pressable that also carries `height: 56`; in a column of unset height the flex basis wins and the button measured 24 px tall. The auth form gives the button's wrapper its height (56 plus the 4 above). The fix belongs in `gd-button.tsx`, which the Today branch also changes, so it is left for after that merges.
9. **The entrance and the panel's resize.** The deal's transform is on a wrapper around the panel. The panel's resize was "ready" while the deal was still in flight, so its last box was seeded mid-flight and the first change afterwards (an error, a change of content) started about 150 px too low. Seen in the first frame sequence of 7.6. Built: the panel's `ready` turns true 440 ms after the screen first draws (at once under reduced motion).
10. **Locked out (state 9) cannot be reached** until the API answers `ACCOUNT_LOCKED` (10.4, the next pull request). A lock-out shows the rate-limit notice. The answers are a table by problem code per call (`auth-outcomes.ts`), so the lock-out is one more line; the `lock` icon is not added until then.
11. **`INVALID_JOIN_CODE` at confirm.** 10.3 puts it "under Gym join code", which the code step does not have. Built as the duplicates at confirm: back to the details, under the join code.
12. **No answer on forms other than sign in.** 5.7 gives "Try again" to sign in only. The other forms show the same `off` notice and keep their own words.
13. **A reset that succeeds and a sign-in that then fails.** Not in the doc. The reset form shows the trouble notice.
14. **Icons of the notices 10.3 leaves without one** (a failed resend, a 422): `warn`.
15. **Success and the session.** The session flag is set after the 400 ms (700 ms after a reset) of 7.8, not before, so the native root guard does not replace the screen while the check draws.
16. **A link's icon fades with its words** over 140 ms `linear` (corrected in fix round 1: it first cut to `ink`, which the prototype's `currentColor` icon does not). The icon's colour is a stroke attribute; a style rule on the link's icon gives the stroke the same transition, and the two colours were sampled equal through a hover.
17. **The alert region keeps its last sentence across a change of content,** as the prototype does.
18. **The app's global focus ring** (`*:focus-visible`, offset 2 px, the Floodlight colour) is replaced inside the auth screen by the doc's ring: 2 px `focus` at -3 px, `on-lens` at -4 px on the primary.
19. **`AuthHero` (the F8 illustration) has no user now.** It is a kit part with its own tests, so it is left for the removal at the end (O210).
20. **Shared part fixed: the web sky kept drifting under reduced motion.** The rule that stops the drift (`.gd-pool`) was less specific than the one that starts it (`.gd-pool[data-pool="sun"]`), so it lost. Now `.gd-pool[data-pool]`. Found by the reduced-motion browser test, which sees the sky for the first time on `/login`. Test: `sky-web-css.test.ts`.
21. **Shared parts, types only: the mobile typecheck now reaches the web files of the form parts** (the mobile routes import the auth screen), and its Tamagui style type rejects their styles. Casts added in `gd-field.tsx`, `gd-code-cell.tsx`, `gd-go-body.tsx`; `gd-panel-copy.ts` iterates through `Array.from`. `glass-deck-recipe.tsx` and `glass-surface-base.tsx` are the Today branch's own two fixes, taken as they are so the two branches merge without a conflict.
22. **The reduced-motion browser test excuses the primary's check** (`.gd-check`): it sits at opacity 0 until the form succeeds, which is an outcome, not an animation that never ran.

### 2026-12-07, PR A2 fix round 1

Shared parts changed, each with a test:

1. **The field's input fills its well** (`gd-field.tsx`: `width` and `height` 100%, as 9.11 says). Without them the value and the password dots sat 1 px high at every width. Measured after, ink rows of the value: equal to the prototype at 390x844, 390x664, 800x1000, 1100x760 and 1440x1000, light and dark. The code cells' hidden input gets `width: 100%` too.
2. **The code input carries `pattern="[0-9]*"` on the web** (9.13), set on the element by `use-gd-code-pattern.ts`, since React Native Web's `TextInput` has no such prop. This replaces item 1 of PR A1a for the web.
3. **The panel's resize does not run for a change under half a pixel** (`gdPanelResize`). It ran for 316 to 316 with a top change of 0.018 px, which put the text under a fractional transform for 492 ms.
4. **Under reduced motion the focus ring cuts in.** The app's reduced-motion rule lets every outline colour fade, and the ring's resting colour is black, so it faded in from black. The well's reduced-motion rule now limits its own transition to fill and shadow.
5. **One style helper, `gdWebStyle`, for the web parts that the mobile typecheck also reads** (`gd-field.tsx`, `gd-code-cell.tsx`, `gd-go-body.tsx`): it takes the style as a plain object, so there is no cast and no lint directive. `glass-deck-recipe.tsx` and `glass-surface-base.tsx` keep the Today branch's own lines, directives included, so the two branches merge without a conflict.

The screen:

6. **A real `form` element.** React Native Web renders a view with `role="form"` as a `form` and a pressable with `role="button"` as a `button`, but passes on neither a submit handler nor the button's type. Both are set on the elements (`use-auth-form-element.ts`): validation off, the primary is `type="submit"`, the submit event's default is prevented. Measured in the browser: the fields are inside the `form`; `autocomplete` is `username`, `current-password` and so on as 5.3 says. React Native Web also stops Enter's default in a text input, so Enter never reaches the browser's own implicit submission (0 clicks, 0 submit events counted); Enter submits through each input's submit handler and a press through the button, and both call the one submit function. This replaces item 6 of the first entry.
7. **The calls moved out of the hook into `auth-flow.ts`,** plain functions with their dependencies passed in, so the orchestration is tested without a renderer (`auth-flow.test.ts`): what was sent is what the next step uses; success order; the double-submit guard; an unmount; a late answer.
8. **A reset that goes through and a sign-in that then fails** moves on to sign in, the email carried, with the notice "Your password is updated. Sign in with your new password." (`warn` icon). The words are the coordinator's default: a choice for the owner. This replaces item 13 of the first entry.
9. **"No answer" is a failed fetch only,** told by the engines' own words ("Failed to fetch", "Load failed", "NetworkError when attempting to fetch", "Network request failed", Expo's "fetch failed: "). Any other error after a call is the trouble notice, and a fault after a successful answer is thrown, not shown as an answer.
10. **The phone's switch at the fit floor** keeps 4 px from the top (it ended at y 0). 4 px is what fits: the switch is 52 tall and the sentence row it must not cover starts at 56. Measured at 390x664, sign-up with four errors: switch y 4 to 56, panel y 100 as before.
11. **The switch is first in the tab order** on desktop (it is drawn before the scrolling layer and sits above it); on the phone it was already before the panel. The entrance still puts focus in the first input of the content showing, whichever route was loaded.
12. **The skeleton that fades out is the one that was showing,** not a new copy, so its breath does not restart.

Not changed, with the measurement:

13. **The footer row's text sits on an exact half pixel in the approved design** (20 px text centred in a 47 px row), and Chrome breaks that tie differently per layer chain. At 390x664 sign in the build draws it 1 px lower than the prototype (ink 444 to 457 against 444 to 456); the geometry is equal to 1/64 px. The prototype itself rounds both ways: down at 390x664 sign in and at 1440 sign-in errors, up at 1440 sign-up errors (the UI re-review's measurement), so no fix matches it in every state. Left as it is, and listed for the owner (round 2): leave it, or snap the footer text to a whole pixel and accept 1 px against the file where the file rounds the other way.
14. **The switch's labels at 1024 to 1279 were 13 px;** fixed in round 2 (below).
15. **One answer's parts start one frame apart in the animation records** (the label, then the roll, error line, shake and resize). The painted frames match the prototype at normal speed and at a 4x slow-down (the UI re-review's measurement), so it is left as it is.

### 2026-12-07, PR A2 fix round 2

1. **A reset that goes through and cannot sign in moves the route too.** Round 1 moved the content to sign in but left the route on forgot, so the route-follow rule sent the screen back to forgot and the notice was lost. Now the answer asks for the sign-in route as it is dispatched. The follow rule, the answer guard (a count, so A to B to A still drops an old answer) and the order in which a session begins are pure functions in `auth-route.ts`, tested. Checked in the browser with the reset's sign-in answering 401 and 500, at 390x844 and 1440x1000, light and dark: the route is sign in, the email is carried, the password is empty, the notice is in the slot above the primary with its icon, 64 tall (two lines, as the other two-line notices), the panel 388.
2. **Shared part: the theme switch has its own label role, 14 px with line height 1 at every width** (`switchLabel`, variant `switch` of the segmented control). The filter tabs' and Today's chips' 13 px are unchanged. Measured at 1100x760: 14px/14px.
3. **The phone fit counts the switch.** Its foot stays on the wordmark's foot at every height, and the brand's top floor on the phone is 40 instead of the doc's 24 (16 + 52 - 28), so the switch keeps 16 px from the top. Measured at 390x664, sign-up with four errors: switch y 16 to 68 and never above 16 during the move (the brand's ride no longer overshoots its end), wordmark y 40, sentence y 72, panel y 116. This state scrolls 16 px more than the prototype (76 against 60), and sign-up's duplicate states at 390x664 sit 4 px lower than the prototype (floor 40 against a fitted 35.96). Round 1's 4 px clamp is gone.
4. **A fault of the app after a good answer** (the cache write, the route change) is logged with its operation and shown as the trouble notice with the form open again; it was an unhandled rejection with the panel left shut.
5. **"Resend code" pressed twice in one frame sends one request.**
6. **"No answer" also covers** React Native's "Network request timed out", Chromium's "network error" (the body's stream breaking), and older Safari's "The network connection was lost." and "The Internet connection appears to be offline.".

### 2026-12-07, PR A3 (the lock-out's own problem code, state 9)

1. **The wait is derived from the stored row, no schema change.** The back-off keeps `count` (failures in the streak) and `window_start` (the latest one) in `rate_limits`. A refused attempt reads the wait as `window_start + back-off - now`, using the limiter's own back-off expression, rounded up to a whole second and at least 1. It travels as `retryAfterSeconds` in the problem body and as a `Retry-After` header.
2. **The client rounds minutes up from seconds.** 1 to 60 s read "in 1 minute", 61 s "in 2 minutes", 900 s "in 15 minutes"; no wait (or 0) reads "in a few minutes".
3. **"reset your password" is plain text.** Section 6 and 10.4 give the notice as one sentence and say nothing of a link, and 5.4 draws the notice well as a sentence with an icon, so it is not one. A link would be a choice for the owner.
4. **Sign in only.** Section 10.3 gives the other calls one 429 sentence, so `ACCOUNT_LOCKED` is mapped for sign in alone; another call that got it would show its own 429 notice.
5. **Shared part changed: the `lock` icon** is added to the Glass Deck icon set from section 8 of the shared doc, character for character (`gd-icon-paths.test.ts`).
6. **Fix round 1 (2026-12-07).** A lock-out stays a lock-out when the wait cannot be read: the answer is `ACCOUNT_LOCKED` with no wait, which the screen reads as "in a few minutes". The wait is clamped to the back-off's 15-minute cap.
7. **The doc's open words stay as ruled (O200).** 10.2 still says "RATE_LIMITED" for the lock-out in its table row; the code now answers `ACCOUNT_LOCKED`. The pairs for state 9 are added by the screens builder.

### 2026-12-07, PR A4 (the hand-off into Today, auth 7.9, web)

1. **The panel is not moved in the page; the auth screen outlives the route change.** The file lifts the panel into `body`. In the app the three public routes and Today are different routes, so the auth screen is now drawn above the routes (the web root layout) and stays mounted until the landing; the panel is set `position: fixed` where it is and its box animated, as the file does. Everything else of the auth layer fades under it.
2. **Today's route loads from the answer, not from the hand-off's start (O200).** The session and the route change begin when the answer comes, so Today's route and data load while the check draws. Today draws nothing until the hold is over (a gate around its route), so its entrance starts with the hand-off.
3. **0 ms is the frame Today first draws in.** The slot can only be measured once Today has drawn, which is one frame after the hold ends. Every time in 7.9 counts from that frame. If Today's route has not mounted when the hold ends (a slow route change), the hand-off starts when it has: it waits for the route, never for the data. After 10 s without the route it is called off and logged.
4. **When "the data is there" is decided (the doc gives no time).** Built: the deck must be dealt by 600 ms, which leaves the face its 260 ms before the landing at 880 ms with 20 ms for the frame that deals it. Data that arrives later is held until the skeleton has landed and had its 400 ms (Today 4.1), then Today deals as on any load.
5. **Landing as the skeleton: the glass differs.** The panel is mid glass and Today's skeleton is far glass (build log, PR 8 pass 2), so "the same box" would still show a change of glass at the landing. Built: the panel shows the skeleton's bars from 120 ms; if the data is still not there at 600 ms, Today's own skeleton is drawn in the slot under the panel and the panel fades over it (260 ms), so nothing changes at 880 ms. If the data comes before 600 ms the face fades in over the bars.
6. **A cleared day, a failed load, an empty saved filter: no slot.** The panel fades where it is over 240 ms (`ease`) from the frame Today says it has no card, and Today's own entrance (the hero ring) runs. O200 gives the cleared day only; the other two were built the same.
7. **Today's chrome has no single element.** The file fades each `.t`; the build fades every element beside the path from Today's content root down to its stage, plus the stage's light. The dock, the tokens and the cards keep their own entrances; the tokens start at 160 ms.
8. **Today's own entrance still runs under the panel** (7.9's React Native note says so; the file's Today is a still): the counts roll, the week ring's arc draws, and on the phone the card's turn nudge plays 1 s after the deal, which is 120 ms after the landing.
9. **Native is not built.** `authHandsOff()` is false on native: the session begins after the hold and the root stack's guard changes the screen, as before this pull request.

### 2026-12-07, PR A2 fix round 3

1. **Shared part: a change of content no longer counts the top's move twice** (`gdPanelCarry` in `gd-form-logic.ts`, used by `use-gd-panel-resize.ts`). The resize carried the top edge by `t0 - t1` on every change. Where the layout centres the panel (desktop), the animated height already moves the top, so on an exchange the top lurched: at 1440x1000, sign in to sign-up, 342/658 then 436/752 on the first moving frame. The rule now: a change inside one content carries the whole move of the top, as the prototype's reflow does; a change of content carries only what the layout does not move by itself, which is the old top less where the new layout puts the top at the old height (read by holding the old height for a moment). That is nothing where the panel is centred, and the fit's move where its top is anchored (a phone, O200). It is one rule, not a desktop case. This corrects the earlier entries that say the exchange carries the top on the web (PR A1b item 3, and the first PR A2 entry's item 9 where it speaks of a change of content).
2. **Measured after, the panel's painted top and bottom at 0, 50, 100, 150, 200, 300, 400 and 492 ms, prototype against build** (animations paused and stepped by hand), at 390x844, 390x664, 1100x760 and 1440x1000, for sign in to sign-up, sign in to forgot, sign-up back to sign in, details to code, forgot to reset, and sign-in errors arriving: equal to within 0.1 px in every frame, and no edge ever moves away from its end. Two cases differ by design and glide: at 390x664 the build fits the arriving sign-up, so its top travels 169 to 136 while the prototype's stays (33 px, O200); and reset to sign in after a failed sign-in ends 72 px (phone) or 36 px (desktop) taller in the build, because the build arrives with its notice and the prototype has no such state.
3. **A fault in the route change after a good answer.** React reports a throw from a transition's callback itself, so the flow's catch never saw it. The route change now hands its fault on (`authInTransition`), the session hint is cleared in the fault branch, and the fault carries `from` like every other answer. A router can also fail later, out of any caller's sight (the reviewer's injected fault throws inside the router after the call returned): for that, the flow waits 8 s after the session began, and if the auth screen is still there it treats it as a fault. Measured with the injected fault at 390x844 and 1440x1000: after the wait the trouble notice shows, the form takes a second submit, the hint is cleared, and one line is logged with the operation. The router's own uncaught error still reaches the page; the screen cannot catch it.
4. **After a fault on a code step the screen goes to sign in,** the email carried, with the trouble notice and the sentence no longer saying the reset is done: the one-time code is spent, so the form could not be sent again. The coordinator's default; a choice for the owner.
5. **The notice that arrives with a content does not also rise** (the reset that cannot sign in): it slid in with its content and rose 8 px at once, so it travelled diagonally.
6. **The asker, the routed dispatch and the content counter are pure functions in `auth-route.ts`, tested;** the switch's height is spec data (`AUTH.themeSwitchHeight`); the ride's easing (its clamp and its fallback) is `authRideEasing`, tested.

### 2026-12-07, PR A4 fix round 1

1. **One clock for a route change that never comes.** The auth stack's flow gives up 8 s after the hold (`AUTH.leaveGiveUpMs`) when the auth screen is still showing; the hand-off's own 10 s time-out is removed. A screen still showing because its panel is travelling to Today is not a fault (the move ends by itself). On the give-up the hand-off is called off (a lifted panel goes back to its place), the session hint is cleared and sign in opens again with the trouble notice, as the flow already did.
2. **A hand-off interrupted from outside.** A 401 during it (the session hint goes): called off, and sign in opens with the trouble notice. Back to an auth route during it with the session on: the app goes on to Today.
3. **What was typed in secret.** The password, the code and the kept sign-up details leave the state and the inputs when the form has faded out of the panel (140 ms after the lift; at once under reduced motion) and on a call-off. The form is inert from success on.
4. **Today under the auth layer** is inert and hidden from assistive technology while the hand-off is arriving or flying; the phase itself releases it. At the landing focus goes to Today's screen as a whole, so the next Tab enters at its first control: Today's doc sets no `tabindex` and names no first focus (a doc gap).

### 2026-12-07, PR A4 fix round 2

1. **One clock.** Every animation of the hand-off starts from one zero on the document's timeline, the time of the first frame drawn after the lift, with the doc's time as its delay; nothing subtracts wall-clock time. The dock's own entrance and the tokens are put on the same clock. The timers (the cards behind, the chart, the landing) read the same zero.
2. **The panel's shadow is drawn in Today's slot,** under Today's buttons, as the Today prototype's card has it; the panel in the auth layer keeps only its edges. The buttons no longer change at the landing.
3. **A fault in Today that the hand-off does not hide:** Today's real top card paints no drop shadow on the web (its face wrapper clips it), so the shadow the panel carried goes at the landing, in one frame.
4. **The glass fades, not the panel's box** (a cleared day, the skeleton landing): opacity on the box made it the backdrop's root and the glass stopped blurring Today. On a cleared day the hero is held under the chrome's fade and the panel fades from 120 ms. Landing as the skeleton, Today's skeleton fades in under the panel's glass as it fades out.
5. **Reduced motion:** Today draws during the hold, under the auth layer and inert, so the cut finds its entrance over.
6. **The current client's ring** arrives with the first token (160 ms, the layout spring).
7. **An entrance that starts under the panel does not replay the dock:** the dock's key skips entrances that start during a hand-off.
8. **Today's line** ("Today. 8 clients need you.", with the real count) is spoken once by the auth screen's polite region when the move starts or as soon as the count is known; when the data comes after the landing, by Today's own region. The count is the queue's length.
9. **The face in the panel is inert.**

## 2. Contradictions

### 2026-12-06, PR 1 (Foundation)

1. **No-blur fallback.** Section 4 first says that with no `backdrop-filter` mid and near glass "take the near tint `g3` (solid, no blur)", then, in the same paragraph, rules (O200) an opaque fill (`#f9fbfb` / `#061c21`; far `#f4f7f7` / `#061b20`). Built the ruling; the `g3` sentence is stale.
2. **The glass tint tokens appear twice** (sections 2.2 and 4.1) with equal values. `tokens.test.ts` checks every code tint against each table that lists it, compares the two doc tables with each other, and fails when a token the doc names in 2.1, 2.2 or 4.1 is missing from code, so changing one table without the other fails a test.

### 2026-12-06, PR 8 (Today, web)

1. **O222 and the brief.** Where the ruling's wording and the PR 8 brief's order of work differ on what the web build covers first, the brief's web-first scope was built; native is a later phase (section 3 below).

### 2026-12-07, PR A1a (form parts)

None found in this unit. The doc and the prototype agree on every number the tests compare (`gd-form-spec.test.ts`, section 9.11 to 9.13 and 9.15).

### 2026-12-07, PR A2 (auth screens, S01)

1. **Sign-up arriving at 390x664.** The prototype leaves the panel at y 169 and the page scrolls (its fit does not run on a change of content, auth 14.2); the build fits it (O200, section 4): top padding 60, panel y 136, the column exactly 664. The pair for state 11 at 390x664 shows this difference, and it is the ruled one.
2. **3.2's "the page scrolls by 33 px"** describes the file; with O200 the built page does not scroll there.

### 2026-12-07, PR A2 fix round 1 and 2

1. **The switch's label size at 1024 to 1279.** Shared section 5's row "Segmented control label" gives 13 px there; auth 5.6 and shared 9.1 give the segmented control 14 px. The approved prototype decides: its `.seg button` is 14 px with line height 1 at every width, and its only 13 px rule in that range is `.chips button`, Today's filter chips, which is where section 5's 13 comes from. Built (round 2): the switch is 14 px at every width through its own role; the shared control's other uses keep the table's sizes. For the design lane: section 5's row should say the 13 is the chips'.

### 2026-12-07, PR A4 (the hand-off into Today)

1. **7.9 names the face's curve `OUT` `cubic-bezier(.22,1,.36,1)`; the shared `out` is `(.16,1,.3,1)`.** The face uses the script's (`GD_BEZIER.scriptOut`), as the file does; the veil uses the CSS `out`, as the file does.
2. **14.1: the reset's hold is 700 ms by hand and 1400 ms in the file's "Reset done" preview.** Built 700 ms (`AUTH.leaveMs.reset`, unchanged from PR A2).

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
| Sky pools                                             | "a Skia canvas, or two gradient views" | SVG radial gradient, no drift (O237)                      | not run |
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

### 2026-12-07, PR A1a (form parts)

Nothing was run on a device or in a browser (the brief forbids both). First values to test, all "not run":

| Value                       | Doc says                                          | Value built                                                                         | Device  |
| --------------------------- | ------------------------------------------------- | ----------------------------------------------------------------------------------- | ------- |
| Focus fill and label colour | `interpolateColor` on a shared value              | `withTiming` 0 to 1: fill 240 ms `ease`, label 140 ms `linear`                      | not run |
| Focus ring                  | "a 2 px `focus` ring cuts in, drawn inside at -2" | an inset `boxShadow` layer of 2 px (no outline in React Native), on top of the edge | not run |
| Error edge                  | `inset 0 0 0 1px` of `flag` 62%                   | an inset 1 px layer in `flag` at .62 alpha (`hexWithAlpha`)                         | not run |
| Error line arrives          | `entering` fade plus a 4 px drop                  | custom entering worklet, 240 ms `OUT`; reduced motion: `FadeIn` 120 ms              | not run |
| Reveal slash                | `useAnimatedProps` on the path                    | `strokeDashoffset` `withTiming` 240 ms `out`, dash array 22                         | not run |
| Code digit arrival          | `withSpring(control)` per cell, `withDelay`       | `withDelay(i * 28, withSpring(1, control))` on scale and opacity                    | not run |
| Caret blink                 | `withRepeat` of an opacity step                   | `withRepeat(withSequence(withDelay(550, 0), withDelay(550, 1)), -1)`                | not run |
| Shake                       | `withSequence` of `withTiming` steps              | five `withTiming` steps of 72 ms, the doc's bezier on each; "error" haptic          | not run |
| Code input                  | hidden `TextInput`, `oneTimeCode`, `sms-otp`      | as written, plus `keyboardType="number-pad"`; opacity 0, 16 px text                 | not run |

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

### 2026-12-07, PR A1a (form parts)

Nothing was run on a device or in a browser (the brief forbids both). First values to test, all "not run":

| Value                       | Doc says                                          | Value built                                                                         | Device  |
| --------------------------- | ------------------------------------------------- | ----------------------------------------------------------------------------------- | ------- |
| Focus fill and label colour | `interpolateColor` on a shared value              | `withTiming` 0 to 1: fill 240 ms `ease`, label 140 ms `linear`                      | not run |
| Focus ring                  | "a 2 px `focus` ring cuts in, drawn inside at -2" | an inset `boxShadow` layer of 2 px (no outline in React Native), on top of the edge | not run |
| Error edge                  | `inset 0 0 0 1px` of `flag` 62%                   | an inset 1 px layer in `flag` at .62 alpha (`hexWithAlpha`)                         | not run |
| Error line arrives          | `entering` fade plus a 4 px drop                  | custom entering worklet, 240 ms `OUT`; reduced motion: `FadeIn` 120 ms              | not run |
| Reveal slash                | `useAnimatedProps` on the path                    | `strokeDashoffset` `withTiming` 240 ms `out`, dash array 22                         | not run |
| Code digit arrival          | `withSpring(control)` per cell, `withDelay`       | `withDelay(i * 28, withSpring(1, control))` on scale and opacity                    | not run |
| Caret blink                 | `withRepeat` of an opacity step                   | `withRepeat(withSequence(withDelay(550, 0), withDelay(550, 1)), -1)`                | not run |
| Shake                       | `withSequence` of `withTiming` steps              | five `withTiming` steps of 72 ms, the doc's bezier on each; "error" haptic          | not run |
| Code input                  | hidden `TextInput`, `oneTimeCode`, `sms-otp`      | as written, plus `keyboardType="number-pad"`; opacity 0, 16 px text                 | not run |

### 2026-12-07, PR A1b (form parts)

| Value               | Doc says                                          | Value built                                                                             | Device  |
| ------------------- | ------------------------------------------------- | --------------------------------------------------------------------------------------- | ------- |
| Panel height        | `withSpring(layout)` on height and `translateY`   | height only, from the content's `onLayout`; first layout and reduced motion set at once | not run |
| Content exchange    | keyed children with `exiting` and `entering`      | custom `entering` (16 px, 100 ms in, layout spring) and `exiting` (100 ms `linear`)     | not run |
| Band of light       | `withRepeat(withTiming)` on a translated gradient | `translateX` -110% to 290%, 1100 ms, `bezier(.4,0,.2,1)`, `backgroundImage` gradient    | not run |
| Label to the middle | 14 px over 390 ms on the control spring curve     | `withSpring(control)` on `translateX`                                                   | not run |
| Success check       | `withDelay(140, withTiming(0, {duration: 240}))`  | the same plus the doc's `out` bezier, on `strokeDashoffset` 30 to 0                     | not run |

### 2026-12-07, PR A1b fix round 1

| Value                          | Doc says                                         | Value built                                                                  | Device  |
| ------------------------------ | ------------------------------------------------ | ---------------------------------------------------------------------------- | ------- |
| Native exit of the old content | `exiting`, out of the flow at the padding (9.10) | an absolute layer, `withTiming` 100 ms `linear`, timer clear; not run        | not run |
| Native entering                | `entering` from 16 px, 100 ms in                 | only on the commit that follows a change of key, not on first mount; not run | not run |

### 2026-12-07, PR A2 (auth screens, S01)

Nothing was run on a device or the simulator. On this branch's base native still throws for weight 650 (item 3 of the foundation's gaps; O217): the wordmark, the primary's label, the strong link, the theme switch's active label and the code digits are all 650, so the screen cannot draw on an iPhone until the substitute cut, which is on the Today branch, has merged. The code is written for both platforms and typechecks. Not built on native, all cuts for now (`auth-motion.native.ts`): the entrance deal and brand rise, the skeleton's crossfade and the blocks' stagger, the sentence's exchange, the notice's rise, the brand's ride. Native differences by design of the platform: the top veil keeps the shared height (the phone's taller veil of 3.6 is a web style rule); the quiet link's underline is the system's (open point 12); no balanced wrapping (shared open point 21); the fit rule runs from `onLayout`, one frame after the change; the top edge is not carried (PR A1b, item 1).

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

### 2026-12-07, PR A1a (form parts)

Checked by tests against the doc's own text and tables (`gd-form-spec.test.ts`: numbers and timings of 9.11 to 9.13 and 9.15; `gd-form-logic.test.ts`: the code input rule, the active cell and caret, the arrival delays, the accessibility attribute set, the error edge colour, the reveal state, the shake steps; `gd-form-look.test.ts`: the well shadow string against 9.11 and the stylesheet's timings; `type-doc.test.ts`: five new type roles; `gd-icon-paths.test.ts`: `warn`), by typecheck, lint and format check. Nothing was rendered: every web CSS or Web Animations path and every native Reanimated path is **not run**.

1. **This pull request is the first half of S01.** The whole unit (these parts plus the panel, its resize rule and content exchange, and the waiting and success primary) came to about 2,450 changed lines without tests, past the brief's 1,200. It is cut as the brief proposes: A1a (field well, reveal, code cells, shake, the `warn` icon, five type roles) here; A1b (panel, resize, exchange, the primary's waiting and success, `ls` and `ls0`) on its own branch cut from this one.
2. **Accessibility attributes are tested through `gdFieldA11y`** (`aria-required` only when required, `aria-invalid` always, `aria-describedby` when there is a message line), which both field files and the code cells spread onto the input. The hidden asterisk and cells are `aria-hidden` (web) and hidden from accessibility (native) in the component files; there is no renderer in the unit-test setup (`.test.ts` only, node), so the components themselves are checked by typecheck and lint, not rendered.
3. **Parts and numbers.** The numbers live in `packages/ui/src/glass-deck/gd-form-spec.ts`, the maths in `gd-form-logic.ts`, the well shadow in `gd-form-look.ts`, the web motion in `gd-form-web-css.ts`; the components are in `packages/app/src/glass-deck/` (`gd-field`, `gd-password-reveal`, `gd-code-cells`, `gd-shake`, each with a `.native.tsx`).

### 2026-12-07, PR A1b (form parts)

Second half of S01 (see PR A1a, item 1). Checked by `gd-form-spec.test.ts` (9.10 panel numbers, 9.14 numbers and the `ls` and `ls0` table), `gd-form-logic.test.ts` (the resize decision, the exchange travel, the primary's state per phase and under reduced motion, the check path), typecheck, lint and format check. Not rendered or run. `GdButton`'s new `form` prop is the only change to an existing part: it adds a prop and changes nothing for a button without it.

### 2026-12-07, PR A1a fix round 1

1. **Decided (owner, 2026-12-07, "Keep the haptic"):** the shake's "error" haptic also fires under reduced motion; the motion is off, the haptic follows the phone's own setting.
2. **Tests added.** `use-gd-error-arrive.test.ts` reads the hook as the effect it registers (React and the ui package stood in for): the arrival is keyed on an error being present and plays the 240 ms fade and 4 px drop, and does not re-key for an unchanged line; the forwarded ref is re-attached when it changes. `gd-field-wiring.test.ts` reads the field and code-cell files for the wiring a renderer would see (the well gets `shakeTrigger`; the code label stays `ink-2`), because the package has no renderer. `gdLine` is tested in `gd-form-logic.test.ts`.

### 2026-12-07, PR A1a fix round 2

1. **The shake plays only when its trigger rises** (9.15: "goes up"); a lower value resets what was seen. The haptic follows the same rule and still fires under reduced motion.
2. **Tests.** `fake-react.ts` is a small React for hook tests (this package has no renderer): refs, state and memo slots by call order, effects that run when their deps changed, cleanups on re-run and unmount. `use-gd-shake.test.ts` (web and native), `use-gd-error-arrive.test.ts` and the forwarded-ref test run the real hooks through it. `gd-field.test.ts` and `gd-code-cells.test.ts` call the components and read the element tree they return (the well receives the shake trigger and wraps the input, the message line gets the normalised helper and error, the code label stays `ink-2`). The source-text assertions are gone.

### 2026-12-07, PR A1a fix round 3

1. **Test helper renamed** `fake-react.ts` to `fake-react-test-runtime.ts` (the repo's own test helper is `blur-test-mocks.ts`: a `-test-` word before the noun), and its header now lists every way it differs from React (cleanups and setups one effect at a time, `===` for deps, `useImperativeHandle` deps, `setState` that does not re-render, Strict Mode per effect, no providers).
2. **The code cells' label colour is tested on native** as well as on the web (`gd-code-cells.test.ts` runs the same assertions on both files).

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

### 2026-12-07, PR 8 pass 7 (render cost, haptics, iOS faults)

1. **Card render cost.** The turn button was passed to the card front as a new element on every render, so every drawn front re-rendered on a skip. The front and back are now memoised; the card draws the button in a seat laid over the strip (`today-turn-seat.tsx`), and the short-card flags are one object per height. Method: `next dev` (not a release build), headless Chromium at 390x844, `/dev/today?fixture=many`, a stub React DevTools hook counting a component as rendered on mount, or on update when its fiber has PerformedWork, with bailed-out subtrees skipped (pass 5's rule), counted over 1.5 s after each action. Same script before and after:

   | Action                 | Commits | `TodayCardFront` before / after | All components before / after |
   | ---------------------- | ------- | ------------------------------- | ----------------------------- |
   | Skip (Up arrow)        | 4       | 15 / 5                          | 1544 / 1168                   |
   | Turn (focus + Enter)   | 5       | 8 / 0                           | 1208 / 801                    |
   | Turn back              | 4       | 8 / 0                           | 1099 / 690                    |
   | 60 px drag and release | 2       | 8 / 0                           | 1202 / 795                    |

   `TodayCard` and `TodayTurnButton` still render 15 times on a skip (the card's place and turn state change). The "all components" counts include Tamagui and provider fibers, so they cannot be compared with pass 5's figures. Test: `apps/web/components/today-deck.test.tsx`, "a skip redraws only the card fronts that change": the new top card's front draws once and the two cards that only move up one place do not redraw. Before the change it failed on its first count: the new top card's front drew 3 times. The iOS render counts were not measured.

2. **The hidden card side took the turn button's presses.** Both sides are laid over each other. The hidden one (opacity 0) still took the pointer, so a click on the front's turn button landed on the back. It now has `pointerEvents` none, on web and native. Found by Playwright on web (click intercepted; `elementFromPoint` hit the back side before the change and the button after it). Test: "the hidden back does not take the shown front turn button presses". On iOS it was not tapped to check.
3. **Haptics (shared 10.7, O200).** Today owns two of the five moments; both were already wired (pass 4 item 11). The others (wrong password, form success, scrubber) belong to other screens. Tests now assert `success` in the step the done stamp lands (200 ms after the answer, 0 ms of the moment), one `drop` as the ring settles, 460 ms after the day clears (jsdom ends the flight at once), nothing for the quiet done, and nothing for a skip, a turn or a filter change. For Khubaib: "the stamp lands" still has no instant in the doc (kept at 0 ms). Under reduced motion the done moment skips the stamp and fires no haptic; the doc does not say whether it should. The simulator plays no haptics.
4. **Account from `/dev/today` (blank red screen).** Cause: issue 332's red box (react-native-screens `setStatusBarStyle`, "UIViewControllerBasedStatusBarAppearance") fires again when Account's screens mount. A second copy stacks on the first one and draws blank. Dismissing both shows Account working behind them. Comes from `main` (issue 332), not from this branch; not fixed here.
5. **Old tab bar beside the dock.** Reproduced on live data (signed in from an earlier session; no sign-in in this pass): Account, then the old bar's Today tab. For the first frames both bars showed, then the bar slid away. The bar hides only when the path changes, and the hide was animated. `disableHiddenAnimation` on the coach `NativeTabs` hides it at once. In two runs after the change (burst screenshots) no frame showed both bars. Left: Today is still laid out for about one frame with the bar's bottom inset (dock raised, card shorter), then grows. Likely cause, not verified: `useSafeAreaInsets` in a tab screen counts the bar until it hides. A fix would touch `@gymos/platform`'s inset hook, used by every screen. Test: `coach-tabs-hidden.test.tsx`.
6. **Long-names week line.** Expo Go's floating "Tools button" can be switched off in its own menu (or the line is seen while that menu is open). With it off, "of 2.3k this week" fits beside the 1.2k ring in light and dark, with no overflow.
7. **Seen while shooting, not fixed:** on the long-names card the chart's end dot overlaps the first line of the "Last note" text (the plot is squeezed by the two-line name). The loading fixture times out to the error at 10 s, before the cold launch's red box can be dismissed; the skeleton was seen after "Try again".
8. **Screenshots and motion are left for the owner's manual review** (Khubaib, 2026-12-07). The pass 7 iOS series was stopped: no screenshot from this pass is in the branch. Motion never recorded or compared on iOS: turn (both ways), drag, snap-back, skip throw, nudge, jump, chart wipe, frozen backdrop swap, glint angle, filter change, reduced motion. Also not compared: pass 6's done moment, clearing day and deal start against the prototype's midpoints.

### 2026-12-07, PR 8 pass 8 (skip fix; tests only, ruling O233)

1. **The skip left state behind.** A skip that kept the card in the top four (2 to 4 clients) only reordered it: the face kept the drag's transform, tilt, scale and Skip stamp, and a skip by key or button threw nothing. Found while reproducing: leaving cards were added to the stack one commit after they left the top four, so they unmounted and remounted. On web the throw found no card and never ran; on native it started from rest, not from the finger, and a card stepped back within the throw (5 clients, Down within about 330 ms) came back as the thrown instance at opacity 0. Fix, as the prototype's `fling()` and `renderStack`: each card is keyed by client id and skip count (`use-card-keys.ts`, shared), so a skip throws the old card and deals a fresh one; leaving cards are worked out in the render that drops them (web and native stacks). Tests: `apps/web/components/today-deck.test.tsx` (skip by key, skip by drag, thrown out of four then stepped back: the throw starts, nothing is left on the faces or stamps) and `apps/mobile/src/__tests__/today-native-stack.test.tsx` (the thrown card is never the one that comes back). Jest's Reanimated mock keeps no shared value between renders and cannot drive the drag, so the native opacity and transform are not asserted. Not run on a device.
2. **A client named "007"** failed the parser (a name needed a letter) and turned the screen into the error state. It now takes a letter or a digit, as the avatar does. Test in `today-deck-data.test.ts`.
3. Two stale lines that called native Today a later phase are reworded.

### 2026-12-07, PR 8 release build on the simulator (coordinator)

1. **Release build, iPhone 17 simulator (iOS 26.5), Intel Mac, commit `78014af7`.** `expo prebuild`, `pod install`, then `xcodebuild -configuration Release -sdk iphonesimulator`. The first native compile took about 35 minutes; a rebuild after a JS-only change took under 3 minutes.
2. **Cold launch to the Sign in screen: 2.7 to 3.0 s** in two runs and 3.2 to 3.6 s in the first run after install. Method: `simctl terminate`, then `simctl launch`, then `simctl io screenshot` in a loop (one frame every 0.3 to 0.4 s, each stamped with the time since launch); the figure is the first frame showing the settled Sign in screen, so it is good to about 0.4 s. The splash showed until about 2.1 s. Host load average was about 12. Pass 4's 33.6 s was Expo Go in dev mode and does not compare.
3. **Cold launch to Today's deck, signed in, 151 clients on the local API: deck with data at 6.7 to 7.1 s, settled by about 8.0 s**, the same in three runs (same method, good to about 0.4 s; host load average about 5). Splash until about 2.1 s, a blank screen from about 2.5 to 3.4 s, the Today skeleton from about 3.6 to 3.9 s, then the deck. The roughly 3 s spent on the skeleton is not broken down (session restore, the `GET /v1/today` answer for 151 clients, parse and deal). The owner gave the local test password in the session for this one sign-in; no frame from the signed-in app was kept.
4. **Size, memory and CPU of the release app (simulator build, x86_64 and arm64 slices).** App bundle 131 MB; Hermes bytecode bundle 8.7 MB. Memory on Today with 151 clients: 540 to 590 MB by `top`, 680 to 770 MB resident by `ps`; simulator figures run well above a phone's. CPU by `top -pid`, one reading a second: 18 to 28% of one core while idle on Today, 23 to 25% idle on the old Clients screen, and 20 to 25% across four Skip taps and two drags, so a skip adds no visible spike but the app never drops to rest. A 4 s `sample` of the idle app showed every thread waiting, so the cause is not found; it may be the simulator drawing blur in software. To be read again on a phone.
5. **The skip fix, seen once on the release app:** after four skips by the button and two short drags (which snapped back) with 151 clients, the top card was upright with no stamp.
6. **Not measured:** frame rate during drag, throw and turn. Simulator frame rates do not stand for a phone.
7. **Build traps on this Mac.** `pod install` needs a UTF-8 locale (`LANG=en_US.UTF-8`); without it CocoaPods crashes while printing its own error. A checkout under `Documents` fails code signing of `ExpoModulesJSI.framework` ("resource fork, Finder information, or similar detritus not allowed"): the folder's file sync adds `com.apple.FinderInfo` and `com.apple.fileprovider` attributes, and clearing them does not hold. The build passed from a worktree outside `Documents`.

### 2026-12-07, PR 8 iOS profile on the simulator (coordinator)

Release build of `78014af7`, iPhone 17 simulator, Intel Mac under load, 151 clients. Frame counts come from `simctl io recordVideo`, which writes a frame only when the screen changes; CPU from `sample` and `top`; memory from `footprint`. A simulator on this Mac does not stand for a phone.

1. **Today never reaches 60 fps: it redraws at about 41 to 44 fps for as long as it is on screen, idle or not.** The cause is the sky drift (`use-pool-drift.native.ts`, a repeat without end) under the live `BlurView` of every mid and near glass surface: each surface blurs again on every frame. With only the drift switched off in a test build, the idle screen drew 0 frames, a turn ran at 52 to 64 fps, and `backboardd` (48%), `SimMetalHost` (39%) and the app (20%) left the top of the CPU list. This is the cause of issue 342. Skips and turns with the drift on ran at the same 40 to 44 fps.
2. **Each sky pool is a CPU-drawn bitmap about 3,146 px square** (`120vmax` is 1,049 pt on this phone, at 3x), about 40 MB each. The main thread spent about 0.75 s in CoreGraphics gradient fills during launch, and CoreAnimation holds 221 MB of the app's 478 MB at rest. Ruling O234: draw the pools small and scale them up.
3. **Launch:** the JavaScript thread was running in 98% of its samples during the first 8 s, most of it in one microtask checkpoint, so the 3 s between the skeleton and the deck is client work, not the API (`GET /v1/today` answers in 0.30 to 0.35 s; its 107 KB body is not compressed). Function names are not visible in a release build.
4. **The deal is the roughest stretch:** 30 to 60 fps with gaps of 148, 45, 42 and 33 ms on a cold launch.
5. **A skip starts with a gap of 72 to 112 ms** (drift off). After five quick skips the front card was blank for over a second before the deck caught up (seen once).
6. **Memory:** 478 MB at rest, then 546, 557, 619 and 625 MB across 45 skips; the JavaScript heap went from 142 to 244 MB and did not shrink while idle. The last 15 skips added 8 MB. Neither a leak nor its absence is shown.
7. **Sign in to Today** (drift off): first Today frame about 1 s after the tap, settled deck about 6 s after it; the deal ran at 30 to 56 fps with gaps of 55 and 82 ms.
8. **Pass 9, small pools (`622a6fa4`, O234), checked on the release app:** each pool is drawn 128 pt square and scaled up by the drift transform. Memory at rest fell from 474 MB to 397 MB (CoreAnimation 220 MB to 146 MB), both read with Reduce Motion on, 14 s after launch. A still screenshot before and after differs only in the status-bar clock (377 of 3,162,132 px, at a threshold of 6 summed over the colour channels), so no banding or shift shows at that threshold. Frame rate and launch time were not re-measured after the change, and the pools were not compared while drifting.
9. **Not measured:** anything on a phone, drag frame rate (synthetic drags did not move the card), JavaScript hot spots by function, a long memory soak. Each figure is from one to three runs.

### 2026-12-07, PR A1a (form parts)

### 2026-12-07, PR 8 pass 10 (three-card skeleton, no week ring while loading; rulings O235, O236)

1. **The waiting deck is three cards (O235).** Before, the deck's place showed one skeleton card and the loaded deck added two strips above it, so the top of the deck jumped. Now the skeleton draws the two cards behind as the loaded stack does (`today-skeleton-back.tsx`, shared by web and native): the same box as the front, scaled from the top centre by `depthPlace(d)` (`today-native-frames.ts`, the numbers of `depthTransform` in `today-deck-layout.ts`), on the same glass per depth (far, then far `gd2`). Each strip holds a name bar on the left and a status bar on the right in its 36 px row, inset by the card's padding as the loaded strip is. Bar sizes: 20 px high, the line box of the strip's `kindLabel` name and `caption` status on the phone; widths 40% and 24% of the strip, chosen (the doc gives none). The front skeleton card already filled the deck box exactly as the loaded front card does, so its place and its bars are unchanged. The strips sit inside the skeleton's faded view, so they breathe and fade with it (240 ms, reduced motion as before). The desktop deck is unchanged.
2. **No week ring while loading (O236), phone header, web and native.** The header drew the ring's waiting disc while loading, and a local account whose answer has no week then lost it. Now the week is drawn only once the answer has one, and fades in over 240 ms on `ease` (`GD_MS.move`, the `fade` timing; `use-fade-in.ts` and `.native.ts`, wrapper `today-week-in.tsx`); under reduced motion it shows at once. The title block keeps its 56 px minimum, the week group's height, so the header row and the filters below it do not move. The native `TodayWeek` lost its loading placeholder (the empty disc and hidden text), which only the phone used; the web `TodayWeek` keeps it for the desktop rail, which is unchanged. The ring flight still works when the ring first mounts with the deal: there is no earlier box, so the deal lands at once, and the later flight to the hero starts from the header box measured on the ring's first layout.
3. **Differs from design 4.1:** 4.1 shows the ring's disc while loading; O236 replaces that with no ring. 4.1's single waiting card becomes three cards by O235.
4. **Tests:** `apps/mobile/src/__tests__/today-native-loading.test.tsx` (new: three skeleton cards placed by `depthPlace`; no ring or week text while loading, both after an answer with a week, none with no week; the title's 56 in each state), a second case in `today-ring-flight.test.tsx` (ring mounted after loading, then flown to the hero), and a "while loading" block in `apps/web/components/today-deck.test.tsx` (the same on the web, the back cards' transforms against `depthTransform`). No old test asserted the waiting disc, so none changed.
5. **Not verified:** jsdom and Jest lay nothing out, so places are checked as the styles the loaded stack is given, and the header's height as the title block's 56 px minimum, not as measured boxes. Not run on a simulator or device and no screenshots (O233): the coordinator checks the release app.

### 2026-12-07, PR 8 pass 11 (the sky stands still; ruling O237)

1. **No drift, iOS and web.** The endless pool drift is removed: native pools carry a plain style (`poolTransform(x, y, radius)`, the place the old transform gave at progress 0 and under reduced motion), no shared value, no repeat; `use-pool-drift.native.ts`, `SKY_DRIFT` and the `progress` and `drift` arguments are deleted. Web: the two drift animations, their keyframes and the reduced-motion rule that only switched them off are gone from `sky-web-css.ts`. The still picture is unchanged.
2. **Re-placed on focus (settles open point 22).** `sky-hour-store.ts` holds the hour and re-reads the clock on `refreshSkyHour()`; listeners are told only if the value changed. Web: `useSkyHour` calls it when the tab becomes visible. Native: `useSkyHour.native` calls it when the app becomes active, and `useSkyFocus` (packages/app, Today screen) calls it on the navigator's `focus` event through Solito's navigation hook, so `packages/ui` imports no router. The hour is computed as before; the server render stays at hour 13. The move is a plain re-render, no animation.
3. **Differs from shared design section 3** ("How it moves": drift forever) by ruling O237. Section 1 item 12 (hour held, open point 22) is now answered: load and focus.
4. **Native values table:** the sky pools row no longer names a 46 s and 58 s drift.
5. **Tests:** `sky-maths.test.ts` (the place equals the old progress-0 place), `sky-web-css.test.ts` (no `animation`, no `@keyframes`), `sky-hour-store.test.ts`, `gd-sky-still.test.tsx` (mobile: plain numeric transform styles, no `withRepeat`; the hour holds and moves on foreground), `gd-sky-hour.test.tsx` (web: holds, moves on `visibilitychange` to visible). `today-native-loading.test.tsx` gained a mock of Solito's navigation hook because `TodayNativeScreen` now listens for focus; the old drift test cases in `sky-maths.test.ts` were replaced.
6. **Not verified:** no simulator, device or screenshots (O233); the focus event on a real navigator (tests mock it); frame rate with the drift off was measured by the coordinator in the pass 8 profile, not re-measured here; web frame rate not measured.

### 2026-12-07, passes 10 and 11: review and release-app check (coordinator)

1. **One review round** (fresh reviewer, diff `36517485..04bb51a7`): 1 blocker, 2 non-blocking. Blocker fixed in `c5d47141`: the back skeleton cards also showed on the desktop layout, outside O235; `TodayCardSkeleton` takes `backs`, true on the phone layout only, with a desktop test. Non-blocking, filed and not fixed: issue 348 (the week fade replays when the ring flies back to the header) and issue 349 (no test shows the web ring flight when the ring mounts after loading).
2. **CI typecheck** failed on the branch (`NODE_ENV` not on `ProcessEnv` in `apps/mobile`). Cause: Expo's types come from `expo-env.d.ts`, which is not tracked, so CI does not have it. Reproduced by leaving that file out; fixed in `a2c7cddf` by typing `NODE_ENV` in `apps/mobile/src/env.d.ts`.
3. **Release app on the iPhone 17 simulator, built from `04bb51a7`** (so without `c5d47141`, which does not change the phone layout): while Today loads the deck shows three cards, the two strips and the front card at the places the loaded cards take, and the header shows no ring. Once the deck had settled, 21 screenshots over about 10 s were byte-identical, so the sky stands still and nothing redraws.
4. **Seen, not fixed:** the bodies of the two back skeleton cards show through the front skeleton card, which is far glass; the loaded front card hides them. The waiting token row shows six discs where the loaded row shows seven (six clients and the "+145" count).
5. **Not verified:** frame rate and launch time on this build; the hour changing on focus on a real navigator; anything on a phone; web frame rate.

### 2026-12-07, PR A2 (auth screens, S01)

1. **How the pairs were made.** Headless Chromium (Playwright) at 390x844, 390x664 and 1440x1000, light and dark, the prototype file on the left and the local web build on the right, each at true size. The prototype's states come from its own state list. The build is driven as a coach would (typing, pressing), with the prototype's own values.
2. **The API's answers in the pairs are stand-ins at the network layer** (Playwright's request routing): no local API or database was run for this pull request. Each stand-in is the status and problem code the route file gives for that outcome (auth 10.2). The call-to-outcome mapping is covered by `auth-outcomes.test.ts`; a signed-in run against the local API is still owed.
3. **Three holds used only for the pictures:** the loading state holds the fonts' load open so the skeleton stays; the two success states hold the 400 ms and 700 ms timers (in both files) so the drawn check can be pictured before the route changes; the Next.js development badge is hidden.
4. **Measured, prototype and build, panel height and top and the wordmark's top, for every pair:** equal in every state at the three sizes and both themes, except state 11 at 390x664 (section 2, item 1). Sign in, idle, also matches every row of the tables in auth 3.1 and 3.3 to the tenth of a pixel (wordmark, sentence, wells, reveal, "Forgot password?" at x 222.1 and 1002.1, the primary, the footer link at x 172.7 and 952.7, the top veil 396 and 320).
5. **Frame sequences** (0, 25, 50, 75 and 100% of the clip, prototype above build): every Web Animation is paused as it is made and its time set by hand. CSS transitions (the well's fill, the primary's label) run free, so they are not stepped.

### 2026-12-07, PR A4 (the hand-off into Today, web)

1. **How the frames were made.** Headless Chromium (Playwright), the prototype file and the local production build, real time, every composited frame taken by the DevTools screencast with its timestamp; 0 ms is the first frame in which the panel is `position: fixed`, in both. Each column is the last frame painted at or before its time (within 4 ms). On the phone the picked frames are within 5 ms of their time; at 1440x1000 and 1100x760 up to 20 ms, because frames are dropped there.
2. **At the desktop sizes the build's first frames trail the clock in this renderer.** The panel's box, read every frame from the page, is the same as the file's to the pixel at 100, 200 and 300 ms; the painted frames of the first 100 ms or so show an earlier state, while Today's glass is painted for the first time in software. Not measured on a real GPU or a device.
3. **The API in the frames is a stand-in:** Playwright's request routing in the browser, and a local stand-in on port 8080 for the Next server's own prefetches (the coach layout's prefetch throws when nothing listens there). Synthetic data only (Today's dev fixtures); no API, database or sign-in was run.
4. **Measured end boxes**, light and dark: (16, 248, 358, 442) at 390x844, (560, 160, 440, 620) at 1440x1000, (432, 220, 348, 436) at 1100x760, equal to the doc's; the panel's first box equals the file's at each size.
5. **The resize sequence** shows the state before and after: the screencast gives no frames while the window changes size. The panel's last box was read 16 ms before the resize and the card's box after it.
6. **Not captured:** the scenarios other than the plain hand-off at 1100x760 and in dark; Safari, Firefox, a phone, a screen reader.

### 2026-12-07, PR A4 fix round 2

1. **Start times** (the reviewer's script, each animation's start on the timeline plus its delay, against the move's): face 120, chrome 120, dock 120, tokens 160 then 28 ms apart, ring 160, the auth layer and the form 0, at full speed and at 4x CPU throttle, at 390x844 and 1440x1000. The prototype's are the same.
2. **The swap at the landing**, luminance below the card in the last frame with the panel and the first without: 161.5 to 192.3 (390x844 light), 45.8 to 73.2 (390x844 dark), 171.9 to 206 (1440x1000 light), 40.2 to 64.7 (1440x1000 dark), 38.4 to 61.3 (1100x760 dark); the prototype's stays (161.5, 171.4). Before the landing the build's equals the prototype's. The change is the shadow Today's card does not paint (section 1, item 3). The buttons row: unchanged on the phone (45.4 light, 227.7 dark), 63.8 to 68.7 and 203.9 to 207.2 at 1440x1000.
3. **The skeleton's hand-over at 600 ms:** the largest change in one frame is 6 of 255 at any pixel (it was 67), mean 1.4 to 1.9, falling.
4. **In the painted frames the build reads one to two frames ahead of the prototype between 100 and 260 ms.** Measured in the page: the first frame after the lift is drawn 14 ms late against the wall clock, so the timeline runs that far ahead of it; the rest is the capture's own delay, which differs between the two pages. On the timeline both are exact (item 1).
5. **Reduced motion:** one frame is painted after the cut, and it is the settled screen.

### 2026-12-07, PR A4 on main (Today merged, pull request 341)

1. **What Today's later commits changed for the hand-off.** The waiting deck is three cards on the phone (O235): the panel still wears the front card's bars only, and Today's own skeleton, with its two cards behind, fades in under the panel from 600 ms. No week ring while loading (O236) and the sky standing still (O237) needed no change. The count Today keeps in an effect is the waiting tokens' and is not the count Today's line speaks (the queue's length).
2. **Today's top card still paints no drop shadow on the web** (`today-card.tsx` is unchanged), so the shadow the panel carries still goes at the landing: below the card 160.4 to 190.9 at 390x844 and 175.4 to 210.3 at 1440x1000, light.
3. **Run again after the merge**, 390x844 and 1440x1000, light: the plain hand-off lands on (16, 248, 358, 442) and (560, 160, 440, 620); the skeleton landing, the cleared day and reduced motion (one frame after the cut) play as before.
