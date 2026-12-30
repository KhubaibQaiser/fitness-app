# Glass Deck: shared parts

Every part that more than one screen uses, with the values needed to rebuild it pixel for pixel, motion included. Today is the first screen in this language ([`../today/design.md`](../today/design.md)); later screens reuse what is here and add their own parts to this file when the owner approves them. Auth ([`../auth/design.md`](../auth/design.md)) added the form parts in sections 9.10 to 9.15 and their motion in section 10.8. Clients ([`../clients/design.md`](../clients/design.md)) added the app-wide spacing rules (section 6), the list tray, row and lens, the search plate, the weigh-in chart, the scrubber and the open-client move (9.16 to 9.20) and their motion (10.9). The client page ([`../client-page/design.md`](../client-page/design.md)) added the `bar` token, the weigh-in chart's time axis, goal line, range control and path ahead (9.18, "On the client page"), the round header button, the pinned bar, the section control inside a pane, the next-steps stack, the menu, the rich text field and the note body, and the smaller page parts (9.21 to 9.27), eleven icons, and their motion (10.11). The Inbox ([`../inbox/design.md`](../inbox/design.md)) added the fifth dock item and its count (9.3), the filter plate without a search well (9.17), the notice row, unread mark and swipe to mark read (9.28), the offline pill (9.29; its offline use was replaced by the status toast, 9.62), three icons, and their motion (10.12). Account ([`../account/design.md`](../account/design.md)) added the photo button with its badge and upload ring (9.30), the position step (9.31), the link row in a well (9.32), its use of the menu (9.25, "On Account"), three icons, and their motion (10.13). Today drawn in the sidebar shell added the desktop shell for every screen: the sidebar, the page header, the content's edges and the wide-window rule (9.33, rulings O281 to O283).

**Source of truth.** The locked prototype, [`../today/prototype.html`](../today/prototype.html), wins wherever this text and the file disagree. For the form parts (9.10 to 9.15, 10.8) the source is the approved auth prototype, [`../auth/prototype.html`](../auth/prototype.html), which copies the Today tokens unchanged. Section 4.1 (tuning the glass) records the owner's O196 and the token values all three files share. For 9.16 to 9.20 and 10.9 the source is the approved Clients prototype, [`../clients/prototype.html`](../clients/prototype.html), which copies the Today tokens unchanged and adds one (`veil`); where a part is drawn in both Today and Clients, both files are read and a difference between them is stated, never settled by choice. For 9.21 to 9.27, 10.11 and the client page's additions to 9.18 the source is the approved client page prototype, [`../client-page/prototype.html`](../client-page/prototype.html) (v3, O206), which copies the Clients tokens unchanged and adds one (`bar`). For the five-item dock and its count (9.3), 9.28, 9.29, 10.12 and the Inbox's additions to 9.17 the source is the approved Inbox prototype, [`../inbox/prototype.html`](../inbox/prototype.html) (v3, O267), which copies the Clients tokens unchanged. Every value below is read from its CSS or JavaScript, or from the designers' notes where the file agrees. "Computed" means worked out from the file's own CSS or script (for example the settle time of a spring the script samples). "Measured" means read from the file's layout in a browser at the stated size. Nothing is estimated from a screenshot. Where the file gives no value, the text says "not specified in the prototype" and the point is listed under [Open points](#open-points). For 9.30 to 9.32, 10.13 and the menu's use on Account (9.25) the source is the approved Account prototype, [`../account/prototype.html`](../account/prototype.html) (v2, O278), which copies the Clients tokens unchanged and opens its glass tuner at the values that ship (4.2). For the desktop shell (9.33) the source is the approved drawing of Today in the sidebar shell, [`../today/desktop-shell/prototype.html`](../today/desktop-shell/prototype.html) (O281), read with its switches at the ruled values (Header 48/52, Wide window "leave sky").

**The files are in the repo.** Each approved prototype sits next to its screen doc (`../today/prototype.html`, `../auth/prototype.html`, `../clients/prototype.html`, `../client-page/prototype.html`, `../inbox/prototype.html`), so a builder can always open one. The docs aim to need them only for a disagreement: every value a build needs is meant to be written here, and the docs were truth-checked against the files (a sample of values compared line by line) at the commit that added this sentence. The Account prototype sits beside its doc the same way (`../account/prototype.html`).

**Not part of the design.** The prototype's controls strip (the dashed "proto" pill on the left edge, with theme, replay, loading, reset, clear the day, many clients, slow motion, reduced motion and time of day) is a tool for judging the prototype. It is drawn off-system on purpose. Build none of it.

## 1. Principles

- Colour lives in the light behind the glass. Every control is colourless: milk glass in light, smoked glass in dark.
- Dark is its own design, not an inversion: smoked glass, a brighter top-left light edge, a white lens instead of a dark one, pastel kind colours, weaker pools and status light, heavier shadows, more grain.
- Each fact is said once on a screen.
- Status is never colour alone: each status has an icon and words.
- Glass is judged by eye per platform. Layout and type match to the pixel. Motion matches the prototype's values and recorded clips of it.
- The prototype keeps one tinted shadow colour and a radial sky. Both are the design, not faults.

## 2. Colour roles

Light is the default, on `:root`. Dark is under `[data-theme=dark]`. The app follows the system setting with the Account override (ADR-0019 item 2, as amended by ADR-0022).

**A gym's brand colour (ruled, O200)** appears nowhere in this build. Colour stays for the sky and for status (red flag, overdue, draft, clear); a gym is named in text where a screen needs it.

### 2.1 Ink, status and surfaces

| Token         | Role                                                                                                           | Light                   | Dark                    |
| ------------- | -------------------------------------------------------------------------------------------------------------- | ----------------------- | ----------------------- |
| `base`        | Sky floor, page background                                                                                     | `#e4eceb`               | `#0a2329`               |
| `vig`         | Vignette at the top of the sky, the hero's veil                                                                | `rgba(228,236,235,.5)`  | `rgba(10,35,41,.62)`    |
| `ink`         | Primary text and lines                                                                                         | `#0c1f23`               | `#f4f8f7`               |
| `ink-2`       | Secondary text, inactive labels, captions                                                                      | `#34494c`               | `#cad8d7`               |
| `placeholder` | Field placeholder: `ink-2` at 88% in light, 60% in dark, fainter than the label (O613, O620, O632; section 12) | `rgba(52,73,76,.88)`    | `rgba(202,216,215,.6)`  |
| `ink-sky`     | Text set straight on the sky (title, date, week text)                                                          | `#0c1f23`               | `#ffffff`               |
| `flag`        | Red flag text, icon, chart end marker                                                                          | `#a12f18`               | `#ffc7ba`               |
| `over`        | Overdue text, icon, chart end marker                                                                           | `#774600`               | `#ffd99f`               |
| `draft`       | Draft text, icon, chart end marker                                                                             | `#0a5c55`               | `#a3ecdf`               |
| `lens`        | Primary button, done token, badge, done stamp, ring arc, phone cursor                                          | `#0c1f23`               | `#f4f8f7`               |
| `on-lens`     | Text and icons on the lens                                                                                     | `#f2f7f6`               | `#061417`               |
| `focus`       | Focus ring                                                                                                     | `#0c1f23`               | `#f4f8f7`               |
| `rule`        | 1 px rules, field edges, chart baseline                                                                        | `rgba(12,31,35,.13)`    | `rgba(255,255,255,.16)` |
| `arc`         | Week ring track                                                                                                | `rgba(12,31,35,.18)`    | `rgba(255,255,255,.14)` |
| `thumb`       | Sliding thumb, plan chip                                                                                       | `rgba(255,255,255,.75)` | `rgba(255,255,255,.13)` |
| `field`       | Inset fields, token disc (desktop), skeleton bars, Cancel, the turn seat                                       | `rgba(255,255,255,.55)` | `rgba(255,255,255,.07)` |
| `hover`       | Hover fill of a desktop list row (Clients 9.16; Today declares it, unused)                                     | `rgba(255,255,255,.3)`  | `rgba(255,255,255,.05)` |
| `scrim`       | Behind the sheet                                                                                               | `rgba(20,44,50,.28)`    | `rgba(2,10,12,.5)`      |
| `veil`        | The base colour laid over the sky behind a full-height list (Clients)                                          | `rgba(228,236,235,.62)` | `rgba(10,35,41,.62)`    |
| `bar`         | The pinned bar's frozen glass once content passes beneath it (9.22)                                            | `rgba(243,247,246,.86)` | `rgba(8,32,38,.88)`     |

### 2.2 Glass and edges

| Token      | Role                                                      | Light                   | Dark                    |
| ---------- | --------------------------------------------------------- | ----------------------- | ----------------------- |
| `g1`       | Far glass tint                                            | `rgba(255,255,255,.58)` | `rgba(4,24,28,.72)`     |
| `gd2`      | The card two steps back                                   | `rgba(255,255,255,.5)`  | `rgba(4,24,28,.6)`      |
| `g2`       | Mid glass tint                                            | `rgba(255,255,255,.62)` | `rgba(4,24,28,.66)`     |
| `g2f`      | Frozen mid glass a turning card wears (no blur)           | `rgba(255,255,255,.7)`  | `rgba(6,28,33,.8)`      |
| `g3`       | Near glass tint                                           | `rgba(255,255,255,.78)` | `rgba(5,26,31,.8)`      |
| `edge`     | 1 px inner edge on every glass surface                    | `rgba(12,31,35,.07)`    | `rgba(255,255,255,.1)`  |
| `edge-hi`  | Bright end of the light edge; glints, rims, sweeps        | `rgba(255,255,255,.98)` | `rgba(255,255,255,.46)` |
| `edge-lo`  | Faint end of the light edge; 1 px top highlight on thumbs | `rgba(255,255,255,.5)`  | `rgba(255,255,255,.14)` |
| `sheen`    | Top sheen on glass                                        | `rgba(255,255,255,.4)`  | `rgba(255,255,255,.06)` |
| `well`     | Recessed well fill                                        | `rgba(12,31,35,.05)`    | `rgba(0,0,0,.26)`       |
| `well-sh`  | Shadow under a well's top lip; chip drop shadow           | `rgba(16,48,56,.22)`    | `rgba(0,0,0,.55)`       |
| `well-lo`  | Light edge along a well's bottom, inside                  | `rgba(255,255,255,.85)` | `rgba(255,255,255,.09)` |
| `well-lip` | Lip just below a well, outside                            | `rgba(255,255,255,.6)`  | `rgba(255,255,255,.06)` |
| `lift-sh`  | The larger shadow of a lifted (turning) card              | `rgba(16,48,56,.34)`    | `rgba(0,0,0,.6)`        |

### 2.3 Shadows

| Token         | Light                                                                | Dark                                                           |
| ------------- | -------------------------------------------------------------------- | -------------------------------------------------------------- |
| `shadow`      | `0 1px 1px rgba(16,48,56,.05), 0 14px 34px -12px rgba(16,48,56,.24)` | `0 1px 1px rgba(0,0,0,.22), 0 14px 34px -10px rgba(0,0,0,.5)`  |
| `shadow-near` | `0 2px 2px rgba(16,48,56,.06), 0 30px 70px -18px rgba(16,48,56,.36)` | `0 2px 2px rgba(0,0,0,.25), 0 30px 70px -16px rgba(0,0,0,.62)` |

The light theme's shadows are tinted with `rgb(16,48,56)` on purpose. The dark theme's are black.

On React Native: how these two-layer, tinted, negative-spread shadows (and the primary's, the lens's lift, the turn's lift) are drawn on iOS and Android, and whether Android keeps the tint, is not specified in the prototype (open point 23). The designers' notes name no recipe beyond the inset well (section 4).

### 2.4 Light colours (the colour behind the glass)

Each kind has a light colour `pc`. It is never used as text. It is mixed with white before use: `pcm = color-mix(in srgb, pc lm, white)`, where `lm` is `65%` in light (so 35% white) and `100%` in dark (unmixed). React Native has no `color-mix`. The four kind lights are fixed, so their `pcm` can be pre-mixed constants per theme. The two sky pools are not fixed: their colour follows the hour (section 3), so it is mixed at run time, the same sum `color-mix` makes in sRGB with white: each channel `= pc × lm + 255 × (1 − lm)`, with `lm` .65 in light and 1 in dark.

| Kind                            | `pc`      |
| ------------------------------- | --------- |
| Red flag                        | `#ff6a4d` |
| Overdue                         | `#ffb347` |
| Draft                           | `#35c9b5` |
| Clear (day cleared, ring bloom) | `#3fd98a` |

| Strength token | Role                                     | Light  | Dark  |
| -------------- | ---------------------------------------- | ------ | ----- |
| `pool-a`       | Opacity of the two sky pools             | `.8`   | `.5`  |
| `need-a`       | Opacity of the stage light behind a card | `.55`  | `.34` |
| `grain-a`      | Opacity of the grain                     | `.035` | `.06` |

## 3. The sky backdrop

The sky fills the screen behind everything (`position:absolute; inset:0; z-index:0; pointer-events:none`) and is hidden from assistive technology. Layers, back to front:

1. **Base.** A flat fill of `base`.
2. **Two pools of light** in a box that overhangs the screen by 48 px on every side (`inset:-48px`). Each pool is a circle `120vmax` across, centred on its point (`margin:-60vmax 0 0 -60vmax`), filled with `radial-gradient(closest-side, pcm, transparent)` at `pool-a` opacity. Their colours and places follow the hour (below).
3. **Vignette.** A band across the top, 260 px tall (320 px from 1024 px wide), `linear-gradient(vig 46%, transparent)`.
4. **Grain.** An SVG noise tile, 160 by 160 px, at `grain-a` opacity: `feTurbulence type=fractalNoise baseFrequency=.9 numOctaves=2 stitchTiles=stitch`, then `feColorMatrix values="0 0 0 0 .5 0 0 0 0 .5 0 0 0 0 .5 0 0 0 .9 0"` (mid grey, alpha .9). It tiles across the screen (`background` repeats; `position: absolute; inset: 0`). The exact asset, as all three files write it:

```
url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 .5 0 0 0 0 .5 0 0 0 0 .5 0 0 0 .9 0'/%3E%3C/filter%3E%3Crect width='160' height='160' filter='url(%23n)'/%3E%3C/svg%3E")
```

React Native: a tiled PNG, per the designers' notes. No PNG is committed, and its export (size per pixel density, how it is rendered from this filter) is not specified in the prototype (open point 23).

**Where the light stands.** `hour` is the device clock in hours (minutes as a fraction), clamped to 5 to 22. `u = (hour - 5) / 17`. With the screen `w` by `h`, the sun pool rides a quadratic curve across the top: `p0 = (-.12w, .46h)`, `p1 = (.5w, .02h)`, `p2 = (1.12w, .46h)`, `point = (1-u)² p0 + 2u(1-u) p1 + u² p2`. The cool pool stands at `(w - x, .92h)`, where `x` is the sun's x. Both positions add 48 px to make up for the overhang. They are recomputed on load and on every resize; the prototype does not move them on a timer, reads the clock once at load, and a resize re-places them as a cut (their `left` and `top` have no transition). When a native app recomputes them (on coming to the foreground, on a timer, or never while open) and whether a change animates is not specified in the prototype (open point 22).

**What colour the light is.** Linear interpolation, channel by channel, between keys:

| Hour  | Sun pool           | Cool pool         |
| ----- | ------------------ | ----------------- |
| 5:00  | `rgb(255,157,108)` | `rgb(58,167,184)` |
| 13:00 | `rgb(255,210,122)` | `rgb(53,201,181)` |
| 20:00 | `rgb(255,111,60)`  | `rgb(29,111,147)` |
| 22:00 | `rgb(255,111,60)`  | `rgb(29,111,147)` |

Each pool colour is then mixed with white by `lm` (section 2.4).

**How it moves.** Transform only, forever, alternating:

| Pool | Loop | Easing        | Moves to                                    |
| ---- | ---- | ------------- | ------------------------------------------- |
| Sun  | 46 s | `ease-in-out` | `translate3d(5vmax, 3vmax, 0) scale(1.06)`  |
| Cool | 58 s | `ease-in-out` | `translate3d(-6vmax, -4vmax, 0) scale(.95)` |

**Reduced motion.** The pools stop (all animation is off; section 10.6). Colour and place still follow the hour.

**React Native.** The designers' notes: a Skia canvas, or two gradient views with `withRepeat(withTiming)`. On the web the sky stays CSS so the website does not download Skia's web engine.

## 4. Glass

One recipe per depth. A glass surface is `position:relative` with this background and shadow:

```
background: linear-gradient(180deg, sheen, transparent 42%), <tint>;
box-shadow: inset 0 0 0 1px edge, <shadow>;
```

| Depth      | Tint | Blur and saturation        | Shadow        | Light edge | Used by                                                                                                                                                                                          |
| ---------- | ---- | -------------------------- | ------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Far, `g1`  | `g1` | none                       | `shadow`      | no         | Filter tabs, phone tokens, desktop rail tray, Skip, the week ring, the detail pane, the two cards behind (the second on `gd2`), skeleton, the hero's "Open Clients", the empty note's check disc |
| Mid, `g2`  | `g2` | `blur(22px) saturate(1.6)` | `shadow-near` | yes        | The top card, the dock (with a `g1` tint, section 9.3), stand-in panels                                                                                                                          |
| Near, `g3` | `g3` | `blur(40px) saturate(1.7)` | `shadow-near` | yes        | The sheet, dialogs, menus, the calendar, a pinned search plate, the scrub bubble                                                                                                                 |

**The light edge** (mid and near only, and the sides of a turning card): a 1 px ring drawn inside the surface's radius, `linear-gradient(140deg, edge-hi, transparent 34%, transparent 66%, edge-lo)`, masked so only the 1 px border shows. It is bright where light enters (top left) and faint where it leaves (bottom right). The web masks a gradient-filled pseudo-element to its 1 px padding box (`mask: linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0)`). React Native, per the designers' notes: a 1 px `LinearGradient` ring. How that ring is cut to 1 px inside a 28 or 32 radius on iOS and Android (a masked view, a Skia stroke) is not specified in the prototype (open point 23).

**No blur available.** When the browser supports no `backdrop-filter`, mid and near glass take the near tint `g3` (solid, no blur). On Android below 12 every blurred surface is a solid tinted surface, the rule the app's blur surface already follows (ADR-0019 item 6, kept by ADR-0022). Reduce Transparency, high contrast and the "Solid bars" Account setting also switch to the solid fallback (ADR-0019 item 6, kept). **The solid fallback (ruled, O200).** The same shape, edge, sheen and shadow, with an opaque fill in place of the see-through tint: the glass tint laid flat on the page colour. Mid and near glass (cards, the dock, the sheet): `#f9fbfb` light, `#061c21` dark (proposed default, O200; no approved file draws it). Far glass (tabs, tray, tokens): `#f4f7f7` light, `#061b20` dark (proposed default, O200; no approved file draws it). The sky still shows around the surfaces. In high contrast the 1 px edge is drawn in `ink-2`, so every surface has a clear outline.

**Thumb recipe** (every sliding thumb, the desktop rail cursor): `background: thumb; box-shadow: inset 0 1px 0 edge-lo, inset 0 0 0 1px edge`.

**Inset field recipe** (inputs, Cancel, the desktop token disc, skeleton bars): `background: field; box-shadow: inset 0 0 0 1px rule` for inputs, choice and Cancel; `inset 0 0 0 1px edge` for the token disc.

**Recessed well** (a level down, inside a glass surface): radius 16; padding 16 (12 above and below on the phone card's back, so `12px 16px`); `background: well`; `box-shadow: inset 0 2px 4px -1px well-sh, inset 0 -1px 0 well-lo, 0 1px 0 well-lip`. React Native: a `View` with the fill plus two 1 px `LinearGradient` strips (dark at the top inside, light at the bottom), since Android has no inset shadow; iOS can use an inset `boxShadow` on the new architecture.

**Raised chip** (a level up, the one thing above a well): height 24; padding `0 10px 0 8px`; radius 12; `background: thumb`; `box-shadow: inset 0 1px 0 edge-lo, inset 0 0 0 1px edge, 0 1px 2px well-sh`.

**Blur and motion.** Blur sits on mid and near glass only. While a finger is down only `transform` changes. `will-change: transform` exists only while a card is dragged or turning, never at rest (a standing `will-change` keeps a stale bitmap of the text and smears it). A turning card swaps its live blur for frozen glass (`g2f`); see the card turn in the Today doc.

### 4.1 Tuning the glass

The owner, in his words: "there needs be an easy way to fine tune the opacity or the glass effect of the glass ui. i might need to fine tune it" (O196).

The approved files keep these glass values as theme tokens and hard-code no other glass value: the tints are custom properties per theme, and mid and near glass write `blur(22px) saturate(1.6)` and `blur(40px) saturate(1.7)` in their rules (the blur and saturation are not tokens in the files). **Build rule:** every glass surface reads the tokens below, blur and saturation included, and none hard-codes an alpha, a blur or a saturation, so changing these values in one place (the theme tokens) retunes the whole product on web, iPhone and Android at once. On native, blur and saturation map to the blur surface's intensity (expo-blur on iOS and Android 12 and up); the solid fallback (section 4) reads the same tint tokens.

| Token   | Role                                                 | Light                   | Dark                    |
| ------- | ---------------------------------------------------- | ----------------------- | ----------------------- |
| `g1`    | Far glass tint                                       | `rgba(255,255,255,.58)` | `rgba(4,24,28,.72)`     |
| `gd2`   | The second card behind (far glass, one step deeper)  | `rgba(255,255,255,.5)`  | `rgba(4,24,28,.6)`      |
| `g2`    | Mid glass tint                                       | `rgba(255,255,255,.62)` | `rgba(4,24,28,.66)`     |
| `g2f`   | Frozen mid glass (a turning card, no live blur)      | `rgba(255,255,255,.7)`  | `rgba(6,28,33,.8)`      |
| `g3`    | Near glass tint (and the no-blur fallback)           | `rgba(255,255,255,.78)` | `rgba(5,26,31,.8)`      |
| `thumb` | Sliding thumbs, raised chips                         | `rgba(255,255,255,.75)` | `rgba(255,255,255,.13)` |
| `field` | Inset fields                                         | `rgba(255,255,255,.55)` | `rgba(255,255,255,.07)` |
| `veil`  | The base laid over the sky behind a full-height list | `rgba(228,236,235,.62)` | `rgba(10,35,41,.62)`    |
| `bar`   | The pinned bar once content passes beneath (9.22)    | `rgba(243,247,246,.86)` | `rgba(8,32,38,.88)`     |

The pinned bar blurs at the mid level (22 px, saturate 1.6) only while it is pinned (9.22).

| Level | Blur  | Saturation |
| ----- | ----- | ---------- |
| Mid   | 22 px | 1.6        |
| Near  | 40 px | 1.7        |

Far glass has no blur. The values are the same in all four approved prototypes (Today, Auth, Clients, the client page).

**On native.** expo-blur takes an `intensity` (0 to 100) and a `tint`, and has no saturation control. The `intensity` and `tint` per level (mid, near) and per platform (iOS, Android 12 and up), and what stands in for the saturation (accept its loss, or a colour matrix), are not specified in the prototype, and the designers' notes give no figure (open point 19). Glass is judged by eye per platform (section 1).

**How it is tuned.** Not specified in the prototype: the approved files have no tuning control. For the owner's reviews the main session uses separate tuner copies of the prototypes (outside the repo, not approved files) with three multipliers per theme: one scales the alpha of every tint above (`g1`, `g2`, `g3`, `gd2`, `g2f`, `thumb`, `field`; in the app all but `g3`, O549), one the mid and near blur, one their saturation. The build keeps its tokens in that shape: the three multipliers are one object, `GD_GLASS_TUNING` (`packages/ui/src/glass-deck/tuning.ts`), so one change is one edit (section 4.2). The tables above stay the approved base values; section 4.2 states the values that ship.

**Contrast.** Lower opacity lowers contrast. When any of these values changes, the contrast table (section 12) is recomputed before the change ships. It was recomputed for O265 (section 12).

### 4.2 The glass values that ship (owner ruling O265)

The owner, in his words: "for the glass setting in general in the entire app, lets set it opacity=x0.50, blur=x0.25, saturation=x1.00", and, asked how to apply it, "Apply now everywehere. keep it easily configurable in the app to fine tune it later if needed". Recorded as O265 in pull request 379 (the owner's glass ruling of 2026-12-09): opacity x0.50, blur x0.25, saturation x1.00.

The multipliers are the three of the prototypes' tuner, one object in code, `GD_GLASS_TUNING`, the same in both themes and on web, iPhone and Android:

| Multiplier | Value | Scales                                                                                                                                                                                                                  |
| ---------- | ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Opacity    | x0.50 | The alpha of `g1`, `gd2`, `g2`, `g2f`, `thumb` and `field`. Alpha is rounded to 3 places and capped at 1. Colours do not change. `veil` and `bar` were never in the tuner's list and stay as drawn; `g3` left it (O549) |
| Blur       | x0.25 | The blur radius of mid and near glass                                                                                                                                                                                   |
| Saturation | x1.00 | The part of mid and near saturation above 1 (`1 + (base - 1) * x`), so x1.00 leaves it as drawn                                                                                                                         |

The tables in 2.1, 2.2, 4 and 4.1 stay the approved base values (x1.00 of everything), which is what the prototypes draw. What ships is the base times the multipliers:

| Token   | Light                    | Dark                     |
| ------- | ------------------------ | ------------------------ |
| `g1`    | `rgba(255,255,255,.29)`  | `rgba(4,24,28,.36)`      |
| `gd2`   | `rgba(255,255,255,.25)`  | `rgba(4,24,28,.3)`       |
| `g2`    | `rgba(255,255,255,.31)`  | `rgba(4,24,28,.33)`      |
| `g2f`   | `rgba(255,255,255,.35)`  | `rgba(6,28,33,.4)`       |
| `g3`    | `rgba(255,255,255,.78)`  | `rgba(5,26,31,.8)`       |
| `thumb` | `rgba(255,255,255,.375)` | `rgba(255,255,255,.065)` |
| `field` | `rgba(255,255,255,.275)` | `rgba(255,255,255,.035)` |
| `veil`  | `rgba(228,236,235,.62)`  | `rgba(10,35,41,.62)`     |
| `bar`   | `rgba(243,247,246,.86)`  | `rgba(8,32,38,.88)`      |

| Level  | Base blur and saturation | Blur   | Saturation |
| ------ | ------------------------ | ------ | ---------- |
| `mid`  | 22 px, 1.6               | 5.5 px | 1.6        |
| `near` | 40 px, 1.7               | 10 px  | 1.7        |

The values in section 4's table (`blur(22px) saturate(1.6)`, `blur(40px) saturate(1.7)`) and the numbers written in the other sections are the base. The code derives every shipped value from the base and `GD_GLASS_TUNING`; the tests bind this table to that derivation and 2.2 and 4.1 to the base. To retune, change the three numbers: nothing else in the app holds a glass alpha, blur or saturation.

**Top glass keeps its strength (owner ruling O549, 2026-12-24: "A: glass only").** Cards and the dock sit on the sky; top glass (`g3`: sheets, dialogs, menus, the calendar, a pinned search plate, the scrub bubble) sits on other content, and at half strength a dark button under it made its text hard to read. So `g3` ships as drawn, .78 light and .8 dark. Its blur is still tuned (10 px). A dark button under it still shows as a faint band, which the owner accepts.

**On native.** Android blurs at the radius in the table (the expo-blur `intensity` is the radius in px). iOS has only a system material with a 0 to 100 `intensity`, so it takes the blur multiplier of full strength (25). Neither platform has a saturation control, so the saturation multiplier reaches web only (section 4.1; open point 19). Not run on a device.

**What is not covered.** The Floodlight chrome and sheet glass (`glass/` in the UI package and `blur-surface` in the platform package, ADR-0019) is a separate set of tokens and keeps its own values. An in-app tuner panel (a dev-only control like the prototypes') is a possible follow-up, not built.

## 5. Type

Two families, from Google Fonts in the prototype: Onest (weights 400 to 700 loaded) and Schibsted Grotesk (500 to 800 loaded), `display=swap`. Only three weights are used: 400, 500 and 650. The files load both families as variable fonts (`family=Onest:wght@400..700&family=Schibsted+Grotesk:wght@500..800&display=swap`), so 650 is a point on the weight axis, not a static cut. The font files a native build bundles (a variable font, or static cuts at 400, 500, 600 and 650) and the `fontFamily` and `fontWeight` mapping on iOS and Android are not specified in the prototype (open point 20). The prototype loads them by URL; how the app loads and bundles the fonts on web, iOS and Android is a build concern for the foundation tasks (ADR-0022).

| Stack       | Value                                                                                           |
| ----------- | ----------------------------------------------------------------------------------------------- |
| `f-ui`      | `"Onest", system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif`    |
| `f-display` | `"Schibsted Grotesk", "Onest", system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif` |

Base: `400 16px/24px f-ui`, antialiased, no text-size adjust. Tabular figures are not used anywhere (they opened gaps in "12" and "19 Nov"). The Clients file sets `font-variant-numeric: tabular-nums` on a list row's trailing figure ("19 d"); ruled (O200): the build uses normal figures there too, and the right-aligned figure keeps the column's edge straight. Letter spacing is 0 unless the table says otherwise. The one exception to the three weights is the required asterisk, at 600 (section 9.11).

| Role                                                          | Face         | Weight                                    | Size / line height (phone)               | Desktop ≥ 1280                                             | 1024 to 1279       | Tracking           |
| ------------------------------------------------------------- | ------------ | ----------------------------------------- | ---------------------------------------- | ---------------------------------------------------------- | ------------------ | ------------------ |
| Screen title                                                  | display      | 650                                       | 24/28                                    | 32/36                                                      | 32/36              | -.02em             |
| Date under the title                                          | ui           | 400                                       | 12/16                                    | 14/20                                                      | 14/20              | 0                  |
| Card name                                                     | display      | 650                                       | 32/39 (24/28 on a short card)            | 40/48                                                      | 32/39              | -.025em            |
| Card figure                                                   | display      | 650                                       | 48/48 (40/40 short)                      | 56/56                                                      | 48/48              | -.03em             |
| Card unit                                                     | display      | 650                                       | 20/24                                    | 20/24                                                      | 20/24              | 0                  |
| Body, reason line                                             | ui           | 400                                       | 16/24                                    | 16/24                                                      | 16/24              | 0                  |
| Caption, strip, notes, list rows                              | ui           | 400                                       | 14/20                                    | 14/20                                                      | 14/20              | 0                  |
| Kind label in the card strip                                  | ui           | 650                                       | 14/20                                    | 14/20                                                      | 14/20              | 0                  |
| Name on the card back                                         | display      | 650                                       | 16/20                                    | n/a                                                        | n/a                | -.01em             |
| Small label (chart, well heading, chip, timeline date)        | ui           | 500                                       | 12/16                                    | 12/16                                                      | 12/16              | 0                  |
| Segmented control label                                       | ui           | 500, 650 when on                          | 14/17 (13/16 on phone filter tabs)       | 14/17                                                      | 13/16              | 0                  |
| Dock label                                                    | ui           | 500                                       | 12/15                                    | 12/15                                                      | 12/15              | 0                  |
| Ring figure (44 px ring)                                      | display      | 650                                       | 16/1                                     | 56/1 (120 px ring)                                         | 40/1 (88 px)       | 0 (−.03em desktop) |
| Week text beside the ring                                     | ui           | 400                                       | 12/16                                    | 14/20, total 650 20/24 display                             | 14/20, total 20/24 | 0                  |
| Token initials                                                | display      | 650                                       | 14/1 ("+N" token 13)                     | 14/1                                                       | 14/1               | .02em              |
| Button                                                        | ui           | 500 (primary 650)                         | 15 on the phone Today row, 16 elsewhere  | 16                                                         | 16                 | 0                  |
| Empty note title                                              | display      | 650                                       | 22/28                                    | 22/28                                                      | 22/28              | -.02em             |
| Empty note line                                               | ui           | 400                                       | 15/22                                    | 15/22                                                      | 15/22              | 0                  |
| Hero line                                                     | display      | 650                                       | 20/28 (its second sentence ui 400 16/28) | same                                                       | same               | -.015em            |
| Sheet title                                                   | display      | 650                                       | 24/28                                    | 24/28                                                      | 24/28              | -.02em             |
| Toast text (one line, or the first of two)                    | ui           | 500 (650 first of two)                    | 15/20                                    | 15/20                                                      | 15/20              | 0                  |
| Toast second line                                             | ui           | 400                                       | 13/18                                    | 13/18                                                      | 13/18              | 0                  |
| Search row initials                                           | display      | 650                                       | 11/1                                     | 11/1                                                       | 11/1               | .02em              |
| Drag stamp                                                    | ui           | 650                                       | 16/20                                    | 16/20                                                      | 16/20              | 0                  |
| Field label (inside the well)                                 | ui           | 500                                       | 12/16                                    | 12/16                                                      | 12/16              | 0                  |
| Field value and placeholder                                   | ui           | 400                                       | 16/24                                    | 16/24                                                      | 16/24              | 0                  |
| Field helper line                                             | ui           | 400                                       | 12/16                                    | 12/16                                                      | 12/16              | 0                  |
| Field error line                                              | ui           | 500                                       | 14/20                                    | 14/20                                                      | 14/20              | 0                  |
| Code cell digit                                               | display      | 650                                       | 24/28                                    | 24/28                                                      | 24/28              | 0                  |
| List row name                                                 | ui           | 500 (650 current)                         | 16/20, one line, ellipsis                | 16/20                                                      | 16/20              | 0                  |
| List row status line                                          | ui           | 400 (500 in red flag and overdue colours) | 14/20, one line, ellipsis                | 14/20                                                      | 14/20              | 0                  |
| List row figure ("19 d")                                      | ui           | 500, normal figures (O200)                | 14/20                                    | 14/20                                                      | 14/20              | 0                  |
| Search value and placeholder                                  | ui           | 400                                       | 16/24                                    | 16/24                                                      | 16/24              | 0                  |
| Search key cap "/"                                            | ui           | 500                                       | n/a                                      | 13/1                                                       | 13/1               | 0                  |
| Chips in the search plate                                     | ui           | 500, 650 when on                          | 13/16 (12/15 under 360 px)               | 14/17                                                      | 13/16              | 0                  |
| Sort line label                                               | ui           | 500                                       | 13/20                                    | 13/20                                                      | 13/20              | 0                  |
| End-of-list line                                              | ui           | 400                                       | 13/20                                    | 13/20                                                      | 13/20              | 0                  |
| Weigh-in chart caption (Clients file only, not built: O200)   | ui           | 400 (figure 650)                          | 13/20                                    | 13/20                                                      | 13/20              | 0                  |
| Weigh-in chart note pill                                      | ui           | 400                                       | 13/20                                    | 13/20                                                      | 13/20              | 0                  |
| Scrubber bubble                                               | ui           | 650                                       | 14/17                                    | 14/17                                                      | 14/17              | 0                  |
| Header button ("New client")                                  | ui           | 500                                       | 14/20                                    | 14/20                                                      | 14/20              | 0                  |
| Details row (label `ink-2`, value 500)                        | ui           | 400 / 500                                 | 14/20                                    | 14/20                                                      | 14/20              | 0                  |
| Pinned bar: the strip's state words (client page, 9.22)       | ui           | 650                                       | 14/20                                    | 14/20                                                      | 14/20              | 0                  |
| Pinned bar: the name once pinned / its short state            | display / ui | 650 / 400                                 | 16/20 / 14/20                            | same                                                       | same               | −.01em / 0         |
| Safety line under the name (client page)                      | ui           | 500                                       | 14/20                                    | 14/20                                                      | 14/20              | 0                  |
| Section control label (inside a pane, 9.23)                   | ui           | 500, 650 when on                          | 13/16 (12/15 under 360 px)               | 14/17                                                      | 14/17              | 0                  |
| Next step sentence (figures 650)                              | ui           | 400                                       | 16/24                                    | 16/24                                                      | 16/24              | 0                  |
| Step action / page quiet buttons ("Log weigh-in", "Add note") | ui           | 650 (primary), 500 (quiet)                | 15/24                                    | 16/24 (step, plan action); 15 ("Add note", "Log weigh-in") | same as ≥ 1280     | 0                  |
| Calm line: title / next check-in                              | ui           | 500 / 400                                 | 16/20 / 14/20                            | same                                                       | same               | 0                  |
| Chart range control label                                     | ui           | 500, 650 when on                          | 12/15                                    | 12                                                         | 12                 | 0                  |
| Chart goal label, time labels, legend                         | ui           | 500                                       | 12/16                                    | 12/16                                                      | 12/16              | 0                  |
| Pace sentence under the chart (figures 650)                   | ui           | 400                                       | 16/24                                    | 16/24                                                      | 16/24              | 0                  |
| Well heading's action link ("Edit", "Add")                    | ui           | 500                                       | 13/20                                    | 13/20                                                      | 13/20              | 0                  |
| Timeline date / line (Today's timeline)                       | ui           | 500 / 400 (lead words 650)                | 12/16 / 14/20                            | same                                                       | same               | 0                  |
| Plan version ("Version 3")                                    | display      | 650                                       | 20/24                                    | 20/24                                                      | 20/24              | −.015em            |
| Macro line (amounts 500 `ink`, words `ink-2`)                 | ui           | 400                                       | 14/20                                    | 14/20                                                      | 14/20              | 0                  |
| Tag group label in a well                                     | ui           | 500                                       | 12/16                                    | 12/16                                                      | 12/16              | 0                  |
| History row: date and weight / verdict line                   | ui           | 500 / 400                                 | 14/20                                    | 14/20                                                      | 14/20              | 0                  |
| Menu row / its small line                                     | ui           | 500 / 400                                 | 16/20 / 12/16                            | same                                                       | same               | 0                  |
| Rich text field label (9.26)                                  | ui           | 500                                       | 13/16                                    | 13/16                                                      | 13/16              | 0                  |
| Rich text tool glyph ("B" 650, "I" italic Georgia)            | ui           | 400                                       | 16/24                                    | 16/24                                                      | 16/24              | 0                  |
| Rich text area                                                | ui           | 400 (bold 650)                            | 16/24                                    | 16/24                                                      | 16/24              | 0                  |
| Rich text error line                                          | ui           | 500                                       | 13/16                                    | 13/16                                                      | 13/16              | 0                  |
| Note body (History list, "Last note" well)                    | ui           | 400 (bold 650)                            | 14/20                                    | 14/20                                                      | 14/20              | 0                  |

Text set on the sky uses `ink-sky`. Text inside glass uses `ink` and `ink-2`. One exception in the Clients file: a list row's name and trailing figure are `ink-sky` though the row lies on the far-glass tray (9.16).

**Truncating lines (owner ruling, 2026-12-23).** A line that ends in an ellipsis on the web hides what leaves its line box, so line height 1 cut the bottom of g, p and y. The labels that truncate, and the card name, use 1.2 times the size, rounded up (`gdClippedLine`).

**Native text.** Every size above is a CSS size and line height (half-leading). How React Native reproduces the measured boxes (`includeFontPadding`, `textAlignVertical`, any per-family offset), and how it stands in for the CSS wrapping rules the docs use (`max-width` in `ch`, `text-wrap: pretty` and `balance`, `overflow-wrap: anywhere`), are not specified in the prototype (open point 21).

**Right-to-left and Urdu (ruled, O200).** Not in this build: screens ship left to right in English. Every screen is still built with start and end spacing instead of left and right, so a later right-to-left pass mirrors the layout without a rewrite (back arrows flip; the ring, the chart and numbers do not). Urdu type sizes get their own moving prototype when the owner asks for Urdu (ADR-0019's Urdu faces stay). Open check: whether the shipped app has Urdu text today was not verified.

**System text size (ruled, O200).** Reading text (names, sentences, notes, labels, errors) grows with the system setting up to 1.3 times (proposed default, O200; no approved file draws it); text inside fixed-height controls (tabs, buttons, the dock, chips) up to 1.15 times (proposed default, O200; no approved file draws it); big figures (the card figure, the ring, the hero) do not grow. A line that grows may wrap; nothing is cut off. The web follows browser zoom (section 11).

## 6. Spacing

Scale: 4, 8, 12, 16, 24, 32. Phone gutter 16.

**App-wide spacing** (the owner's rule with the Clients approval). His words on the first Clients prototype: "the list needs a background similar to the Today page client list. overall padding looks a bit too tight, specially on a mobile device", then "make sure the updated padding since its app wide should apply to other pages too where needed". Checked against the three approved files (Today, auth, Clients):

1. **Phone side gutter 16.** A screen's content column sits 16 from each edge, and its title starts on the gutter (measured x 16 at 390 wide on Today and Clients; Clients was 8 before the owner's edit).
2. **A list of clients lies in one far-glass tray:** radius 28, 8 px inner padding (9.16). Today's desktop rail and the Clients roster.
3. **A list row is inset 12 px on the left and 16 on the right** inside its row and lens; 56 high on desktop, 68 on the phone (9.16). Today's desktop rail row moved from 8 to 12 on the left for this (Today doc 12.3).
4. **The focus lens and the rail cursor have radius 20** (9.16).

Auth has no list and needed no change. A later screen that lists clients uses 9.16 as it stands.

Card padding 24 (32 on desktop at 1280 and up, 24 from 1024 to 1279). Between blocks on the card 16; between a label and its content 8; between wells 8. Desktop outer margin 24 (32 on the right), column gap 24 (16 from 1024 to 1279). Touch targets 44 or more.

Exceptions kept from the two source prototypes, all in the file: segmented controls use 4 px padding, 14 px side padding and a 6 px gap; the phone filter tabs 3 px padding and 6 px side padding; the dock 12 px above the safe area and 360 px wide; the stack step 36 px (`peek`) with a 5.5% scale per step; the plan chip `0 10px 0 8px`; drag stamps `8px 12px`; the skeleton's top padding 10.

## 7. Radii by role

| Role                                                                                             | Radius  |
| ------------------------------------------------------------------------------------------------ | ------- |
| Large surfaces: card, skeleton, desktop rail tray, detail pane, stand-in panel, form panel       | 28      |
| Sheet                                                                                            | 32      |
| Segmented control container / its thumb and buttons                                              | 22 / 18 |
| Phone filter tabs container / thumb and buttons                                                  | 17 / 14 |
| Dock / its thumb and buttons, phone                                                              | 26 / 22 |
| Dock / its thumb and buttons, desktop                                                            | 28 / 24 |
| Desktop rail row and its cursor; list row and the focus lens; search well; chips and their thumb | 20      |
| Search plate                                                                                     | 24      |
| List tray                                                                                        | 28      |
| Scrubber bubble                                                                                  | 18      |
| Header button ("New client")                                                                     | 14      |
| Step plate (9.24); menu row on the phone and the desktop menu (9.25)                             | 20 / 24 |
| Pinned bar's sections row, bottom corners (9.22)                                                 | 20      |
| Section control in a pane: phone track / thumb and buttons (9.23)                                | 17 / 14 |
| Section control in a pane: desktop track / thumb and buttons (9.23)                              | 22 / 18 |
| Chart range control track / thumb and buttons (9.18)                                             | 12 / 10 |
| Rich text field box / its tools (9.26)                                                           | 16 / 12 |
| Menu row on desktop (9.25)                                                                       | 16      |
| Page quiet buttons ("Add note", "Log weigh-in"), step and plan actions on the phone              | 14      |
| History row's focus shape (9.27)                                                                 | 10      |
| Well heading's action link (9.27)                                                                | 10      |
| Macro bar / its swatches (9.27)                                                                  | 4 / 2   |
| Weigh-in chart note pill                                                                         | 10      |
| Search key cap, waiting-row bars                                                                 | 7       |
| Scrubber thumb                                                                                   | 3       |
| Phone token (outer)                                                                              | 22      |
| Wells, buttons, inputs, text areas, `btn2`, the field well                                       | 16      |
| Phone action buttons on Today                                                                    | 14      |
| Choice control in the sheet / its thumb and options                                              | 18 / 14 |
| Drag stamps, plan chip, code cells, the reveal button                                            | 12      |
| Skeleton bars                                                                                    | 8       |
| Weigh-in move bar                                                                                | 2       |
| Token discs, the ring, the done stamp, the badge, the turn seat, dots                            | round   |

## 8. Icons

Inline SVG symbols on a 24-unit view box, `fill:none; stroke:currentColor; stroke-linecap:round; stroke-linejoin:round`. The stroke grows as the icon shrinks so the drawn weight stays near 1.5 px, the stem weight of Onest 500 at 14 px.

| Size  | Stroke | Used for                                                                                                                      |
| ----- | ------ | ----------------------------------------------------------------------------------------------------------------------------- |
| 48 px | 2.4    | The check in the done stamp                                                                                                   |
| 24 px | 2.4    | The check drawn in a primary button on success (9.14)                                                                         |
| 24 px | 1.75   | The check in the empty note's disc                                                                                            |
| 22 px | 1.75   | Dock icons                                                                                                                    |
| 20 px | 1.75   | Default: buttons, token state icons, the reveal eye (9.12), the notice icon (auth)                                            |
| 16 px | 2.2    | Kind icon in the card strip, the turn glyph, the field error icon (9.11), auth's links and mail                               |
| 14 px | 2.2    | Well headings                                                                                                                 |
| 12 px | 2.75   | Token badge, weigh-in direction glyph                                                                                         |
| 24 px | 1.75   | Icons in an empty or error note's disc (`check`, `search`, `users`, `alert`)                                                  |
| 20 px | 1.75   | The search well's `search` icon                                                                                               |
| 18 px | 2      | `plus` in the header button ("New client")                                                                                    |
| 16 px | 2.2    | `x` in the client page's back button                                                                                          |
| 14 px | 2.2    | List row status icons (`flag`, `clock`, `se`), the order button's `sort`                                                      |
| 14 px | 2.4    | `x` in the search well's clear button                                                                                         |
| 14 px | 2.2    | The notice row's status icons and its action's `right`, the small sign's icon (9.62), the resumed note's `clock` (New client) |
| 16 px | 2.2    | `check` in the mark button, the swipe's seat and "Mark all read" (Inbox)                                                      |
| 20 px | 1.75   | `sun` and `moon` in the theme button (Inbox's signed-out 404, auth's toggle)                                                  |
| 14 px | 2.2    | `camera` in the photo button's badge (Account)                                                                                |
| 20 px | 1.75   | `image`, `camera` and `trash` in the photo menu's rows (Account)                                                              |
| 20 px | 1.75   | `help`, `x` and `down` in the help button, the guides' close and the accordion (Tools)                                        |

Every symbol, as the files write it (view box `0 0 24 24`; the strokes and caps above; no fill). Today's sixteen, then the five Clients added (it uses `se` for "Off track"), then the five auth added and its inline eye (9.12). Icons beside text are hidden from assistive technology.

| Symbol              | From    | Shapes                                                                                                                                                                                                                                                      |
| ------------------- | ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `flag`              | Today   | `<path d="M5 21V4.500M5 5c4-2.500 7 2.500 13 0v9c-6 2.500-9-2.500-13 0"/>`                                                                                                                                                                                  |
| `clock`             | Today   | `<circle cx="12" cy="12" r="8.500"/><path d="M12 7.500V12l3 2"/>`                                                                                                                                                                                           |
| `doc`               | Today   | `<path d="M7 3.500h7l4 4V20a.500.500 0 01-.500.500h-10.500a.500.500 0 01-.500-.500V4a.500.500 0 01.500-.500zM14 3.500v4h4M9.500 12.500h5M9.500 16h5"/>`                                                                                                     |
| `check`             | Today   | `<path d="M5 12.500l4.500 4.500L19 7.500"/>`                                                                                                                                                                                                                |
| `up`                | Today   | `<path d="M12 19.500v-15M6 10.500l6-6 6 6"/>`                                                                                                                                                                                                               |
| `right`             | Today   | `<path d="M4.500 12h15M13.500 6l6 6-6 6"/>`                                                                                                                                                                                                                 |
| `today`             | Today   | `<path d="M3.500 6.500l1.800 1.800L8.500 5M3.500 13l1.800 1.800L8.500 11.500M12 7h8.500M12 13.500h8.500M4 19.500h16.500"/>`                                                                                                                                 |
| `users`             | Today   | `<circle cx="9" cy="8" r="3.500"/><path d="M2.500 20c.6-3.600 3.200-5.500 6.500-5.500s5.900 1.900 6.500 5.500M16 4.800a3.500 3.500 0 010 6.400M18.500 14.900c1.700.8 2.700 2.500 3 5.100"/>`                                                                |
| `tools`             | Today   | `<path d="M3.500 7h9M17.500 7h3M3.500 17h3M11.500 17h9"/><circle cx="15" cy="7" r="2.500"/><circle cx="9" cy="17" r="2.500"/>`                                                                                                                              |
| `turn`              | Today   | `<path d="M12 3.500v17M8.500 8l-4 4 4 4M15.500 8l4 4-4 4"/>`                                                                                                                                                                                                |
| `scale`             | Today   | `<path d="M6 4.500h12a1.500 1.500 0 011.500 1.500v12a1.500 1.500 0 01-1.500 1.500H6A1.500 1.500 0 014.500 18V6A1.500 1.500 0 016 4.500zM8.500 10.500a5 5 0 017 0M12 11l1.300-2.600"/>`                                                                      |
| `note`              | Today   | `<path d="M5.500 5h13a1 1 0 011 1v9.500a1 1 0 01-1 1H12l-4 3.500v-3.500H5.500a1 1 0 01-1-1V6a1 1 0 011-1z"/>`                                                                                                                                               |
| `ne`                | Today   | `<path d="M6.500 17.500l11-11M9 6.500h8.500V15"/>`                                                                                                                                                                                                          |
| `se`                | Today   | `<path d="M6.500 6.500l11 11M17.500 9v8.500H9"/>`                                                                                                                                                                                                           |
| `flat`              | Today   | `<path d="M5 12h14"/>`                                                                                                                                                                                                                                      |
| `user`              | Today   | `<circle cx="12" cy="12" r="9"/><circle cx="12" cy="10" r="3"/><path d="M6.300 19c1.100-2.300 3.200-3.500 5.700-3.500s4.600 1.200 5.700 3.500"/>`                                                                                                           |
| `search`            | Clients | `<circle cx="11" cy="11" r="6.500"/><path d="M16 16l4.500 4.500"/>`                                                                                                                                                                                         |
| `x`                 | Clients | `<path d="M6 6l12 12M18 6L6 18"/>`                                                                                                                                                                                                                          |
| `plus`              | Clients | `<path d="M12 5v14M5 12h14"/>`                                                                                                                                                                                                                              |
| `sort`              | Clients | `<path d="M8 4.500v15M4 8.500l4-4 4 4M16 19.500v-15M12 15.500l4 4 4-4"/>`                                                                                                                                                                                   |
| `alert`             | Clients | `<circle cx="12" cy="12" r="8.500"/><path d="M12 7.500v5.500M12 16.300v.2"/>`                                                                                                                                                                               |
| `left`              | Auth    | `<path d="M19.500 12h-15M10.500 6l-6 6 6 6"/>`                                                                                                                                                                                                              |
| `warn`              | Auth    | `<circle cx="12" cy="12" r="8.500"/><path d="M12 7.500v5.500M12 16.200v.100"/>`                                                                                                                                                                             |
| `off`               | Auth    | `<path d="M3 9.500a13 13 0 014.500-2.800M11 5.600a13 13 0 0110 3.900M6.500 13a8 8 0 013.600-2M14.500 11.400a8 8 0 013 1.600M12 17.500v.100M4.500 4.500l15 15"/>`                                                                                            |
| `lock`              | Auth    | `<path d="M7 10.500h10a1.500 1.500 0 011.500 1.500v6a1.500 1.500 0 01-1.500 1.500H7A1.500 1.500 0 015.500 18v-6A1.500 1.500 0 017 10.500zM8.500 10.500V8a3.500 3.500 0 017 0v2.500"/>`                                                                      |
| `mail`              | Auth    | `<path d="M4.500 6.500h15a1 1 0 011 1v9a1 1 0 01-1 1h-15a1 1 0 01-1-1v-9a1 1 0 011-1zM4 7.500l8 6 8-6"/>`                                                                                                                                                   |
| `inbox`             | Inbox   | `<path d="M3.500 13.500l2.600-7.900a1.500 1.500 0 011.400-1.100h9a1.500 1.500 0 011.400 1.100l2.600 7.900v4.500a1.500 1.500 0 01-1.500 1.500H5A1.500 1.500 0 013.500 18zM3.500 13.500h5l1 2.500h5l1-2.500h5"/>` (the dock's Inbox item, 22 px, stroke 1.75) |
| `sun`               | Inbox   | `<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600l1.400 1.400M17 17l1.400 1.400M5.600 18.400L7 17M17 7l1.400-1.400"/>`                                                                                                    |
| `moon`              | Inbox   | `<path d="M20.100 12.700A8.100 8.100 0 1 1 11.300 3.900 6.300 6.300 0 0 0 20.100 12.700z"/>`                                                                                                                                                                |
| `camera`            | Account | `<path d="M4.500 8.500h3l1.500-2.500h6l1.500 2.500h3a1 1 0 011 1v8.500a1 1 0 01-1 1h-15a1 1 0 01-1-1V9.500a1 1 0 011-1z"/><circle cx="12" cy="13.500" r="3.500"/>`                                                                                          |
| `image`             | Account | `<path d="M5 4.500h14a.500.500 0 01.500.500v14a.500.500 0 01-.500.500H5a.500.500 0 01-.500-.500V5a.500.500 0 01.500-.500zM4.500 16l4.500-4.500 4 4 2.500-2.500 4 4"/><circle cx="15.500" cy="8.500" r="1.500"/>`                                            |
| `trash`             | Account | `<path d="M5 7h14M9.500 7V4.500h5V7M7 7l.800 12.500h8.400L17 7M10 10.500v6M14 10.500v6"/>`                                                                                                                                                                  |
| `help`              | Tools   | `<circle cx="12" cy="12" r="8.500"/><path d="M9.500 9.700a2.500 2.500 0 114 2c-.900.600-1.500 1.100-1.500 2.100M12 16.400v.2"/>`                                                                                                                            |
| `down`              | Tools   | `<path d="M6 9.500l6 6 6-6"/>`                                                                                                                                                                                                                              |
| `bolt`              | Tools   | `<path d="M13 3.500L5.500 13.500H11l-1 7 7.500-10H12z"/>`                                                                                                                                                                                                   |
| reveal eye (inline) | Auth    | `<path d="M2.500 12c2.200-4.200 5.400-6.500 9.500-6.500s7.300 2.300 9.500 6.500c-2.200 4.200-5.400 6.500-9.500 6.500S4.700 16.200 2.500 12z"/><circle cx="12" cy="12" r="3"/><path class="sl" d="M4.500 4.500l15 15"/>` (the slash is the last path, 9.12)  |

`alert` (Clients) and `warn` (auth) differ only in the dot's start (16.3 against 16.2).

The toast (9.59) draws a warning as the triangle, `<path d="M12 4.500l8.500 15h-17zM12 10v4.500M12 17v.2"/>`, named `caution` in code because `warn` is auth's circle. It is the shape the intake, check-in and calendar files call `warn`.

Tools also uses `target`, `food`, `user`, `doc`, `alert`, `right`, `off` and the dock icons. Two of its names have other shapes elsewhere, both stated and not chosen here: Tools' `target` is `<circle cx="12" cy="12" r="8.500"/><circle cx="12" cy="12" r="4.500"/><path d="M12 11.900v.2"/>` (the client page's, 9.27, has an inner radius of 4 and a 2.6 stroke dot), and Tools' `x` is `<path d="M6.500 6.500l11 11M17.500 6.500l-11 11"/>` (Clients' above spans 6 to 18) (open point 50).

## 9. Components

### 9.1 Segmented control (tabs, the dock, the sheet's choice)

- Container: `display:flex`, radius 22, padding 4, far glass (the dock is mid glass).
- Buttons: `min-height:44px`, padding `0 14px`, radius 18, gap 6, 14 px weight 500 in `ink-2`, no wrap. The active one (`aria-pressed=true`, `aria-current=page` or a checked radio) is `ink` at 650. A count inside a label stays `ink-2` at 500.
- One sliding thumb per control, absolutely placed: script sets its width, height and `translate()` to the active button's offset box. Radius 18. Thumb recipe (section 4). If nothing is active its opacity is 0.
- Motion: the thumb's `transform`, `width` and `height` move over 390 ms on the control spring curve (section 10.1). Label colour changes over 140 ms `linear`. On first layout and on resize the thumb jumps without a transition, then transitions return on the next frame.
- Hover (pointer devices only, `@media (hover: hover)`): label goes to `ink` over the label's 140 ms `linear`. In the dock the icon follows (it draws in `currentColor`).
- Focus ring: offset −2 px.
- Optional, per item and per screen (Plan 17.6; no other caller sets them): an item's `alert` (`over` or `flag`) draws a 12 px `alert` (stroke 2.4) after the label in that tone; `buttonMinWidth` sets a least width on each button.
- React Native: one shared value per control, `withSpring({stiffness: 380, damping: 32})`.

### 9.2 Buttons

| Kind             | Recipe                                                                                                                                                                                                                                                           |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Action (`act`)   | Height 56, radius 16, flex centred, gap 8, weight 500. Disabled: opacity .4, no pointer events                                                                                                                                                                   |
| Primary (`a-go`) | `act` plus `background: lens; color: on-lens`, weight 650, `box-shadow: 0 1px 0 rgba(255,255,255,.3) inset, 0 8px 20px -8px rgba(0,0,0,.45)`. Trailing `right` arrow icon; on hover (pointer devices) it moves 3 px right over 240 ms `cubic-bezier(.16,1,.3,1)` |
| Quiet            | `act` on far glass (Skip, "Open Clients")                                                                                                                                                                                                                        |
| `btn2`           | `min-height:48px`, padding `0 24px`, radius 16, `lens` fill, `on-lens` text, weight 650 (the empty note's "Show all N")                                                                                                                                          |
| Cancel           | `act` on `field` with `inset 0 0 0 1px rule`                                                                                                                                                                                                                     |

**A screen's main action (O292, 2026-12-10).** Glass Deck has no accent colour (ADR-0022 stands unamended; the owner rejected three drawn accents). A screen's main action is the solid `lens` primary: `lens` fill, `on-lens` ink. At most one per screen. Destructive confirms and recovery buttons ("Try again" and the like) do not take it. A header-sized primary draws the primary's two colours in its own box, with no drop shadow (Clients 5.1: "New client", 40 tall, radius 14, 14/20 weight 500, focus ring `on-lens` 4 px inside). **A compact header size on this shared button is coming with the shell build** (O293); until then the header button is the screen's own.

**One value in both themes.** The primary's `box-shadow` and its hover arrow are literal values with no dark override in any of the three files, so they are the same in dark.

**Hover, everywhere it exists.** The files have five hover looks and no other: the primary's arrow moves 3 px (above, `(hover: hover)`); a segmented label, chip label or dock item turns `ink` (9.1, `(hover: hover)`); auth's quiet link turns `ink` over 140 ms `linear` (auth doc 5.6, `(hover: hover)`); a Clients list row, and an Inbox notice row, fills with `hover` at 1024 px and up (9.16, 9.28, width-bound); the Inbox's mark button becomes the round header button's seat with a check (9.28, `(hover: hover)`). Action and quiet buttons, the primary's fill, `btn2`, field wells, the search well, avatar tokens, Today's rail rows and peeking cards, "New client", the sort line and the scrubber have no hover look in any file.

**Disabled.** One rule in the files: a disabled action button (`.act:disabled`) sits at opacity .4 and takes no pointer events. A done token is disabled with the done look (9.4); a waiting row's button is disabled with the waiting look (9.16). A disabled segmented control, field well, text area, choice or code cell, and a read-only field, are not specified in the prototype (open point 25).

**Press, one answer everywhere** (`data-press`): on pointer down the control scales to .96 within 80 ms, `ease-out`; on release it springs back over 420 ms on the control spring curve. Opacity changes take 240 ms. Text cannot be selected on a pressable. The press class is added on `pointerdown` and removed on `pointerup`, `pointercancel` and `dragend`; a disabled control does not press. A pressable takes the colour around it (`color: inherit`), so an icon drawn in `currentColor` never shows the browser's own button colour, which is blue on iPhone. Reduced motion: no scale; the control dims to opacity .8 while pressed. React Native: `Pressable` plus `withSpring`.

### 9.3 The dock

Floating glass, not a tab bar. **Five items** (O258, O261), in this order: Today (`today` icon), Clients (`users`), Inbox (`inbox`), Tools (`tools`), Account (`user`). The Today, Clients and client page prototypes draw four (no Inbox); the approved Inbox prototype ([`../inbox/prototype.html`](../inbox/prototype.html)) draws the five, and the five are the dock for every screen. It is a segmented control with its own thumb, on mid glass with one difference: the dock's own rule sets its tint back to far glass `g1`, so it is `g1` tint with mid glass's blur (22, saturate 1.6), light edge and `shadow-near`.

**Desktop superseded (O281).** The desktop column below, the icon rail, is superseded by the sidebar of section 9.33 from ruling O281, and stays documented here until the build pull request lands. That pull request (391, O301) has landed: the icon rail is gone from the code, and the desktop column below is a record only.

| Value          | Phone (< 1024)                                                                                         | Desktop (≥ 1024)                                                                                                                           |
| -------------- | ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Place          | Centred, `bottom: safe-area + 12px`                                                                    | Left edge 28 px (16 px from 1024 to 1279), vertically centred                                                                              |
| Size           | `width: min(360px, 100% - 32px)` (unchanged by the fifth item); measured 358 by 64 at 390 wide         | Width 84; measured 84 by 368 (296 with four items)                                                                                         |
| Item width     | measured 56 / 64 / 70 / 70.4 at 320 / 360 / 390 / 768 wide (four items: 70 / 80 / 87.5 / 88, computed) | 76 (measured 76 by 72)                                                                                                                     |
| Top            | n/a                                                                                                    | measured 316 at 1440x1000, 216 at 1280x800, 196 at 1100x760, 166 at 1024x700 (four items: 352 and 202 at 1440x1000 and 1024x700, computed) |
| Direction      | Row                                                                                                    | Column                                                                                                                                     |
| Radius / thumb | 26 / 22                                                                                                | 28 / 24                                                                                                                                    |
| Button         | `flex:1 1 0`, column, gap 4, `min-height:56px`, 12 px label, 22 px icon                                | `min-height:72px`, not flexed, radius 24                                                                                                   |
| z-index        | 20                                                                                                     | 20                                                                                                                                         |

The five-item figures are measured on the Inbox file (the Inbox designer's v2 notes and the docs writer, 2026-12-09); the four-item "computed" figures come from the four-item CSS. Checked by the designer at 320, 360, 390, 768, 1024x700, 1280x800 and 1440x1000: every item 44 px or more (the narrowest 56 × 56 at 320), no label clipped (the widest, "Account", is 47 px in a 56 px item), no overlap, no sideways scroll. A window shorter than the 368 px column was not tested (open point 38). Today, Clients and the client page were not re-measured with five items (open point 39).

**The Inbox count** (O262). The Inbox item carries the number of unread notices of the kinds the Inbox shows (O309), every one of them (`Pulse.unreadCount`): the same number as the Inbox's "Needs action" chip, on every screen, the Inbox included. It falls only as notices are read; opening the Inbox does not clear it (this replaces O72's clear-on-open for the dock; the shipped bell's "seen" number kept on the device goes). As built (pull request 391, O301): on web the bell is gone and that number is no longer read; native still draws its bell and reads it. The count polls the pulse on every coach screen on web, Today and Clients included (every 30 s while it moves, every 2 min idle, paused in the background), and a moved pulse also refreshes Today, the roster, the notices and the due check-ins.

- Look: the token badge's lens (9.4) holding a number: `position: absolute`, 13 px from the icon's left and 6 px above its top (`left: 13px; top: -6px` of a box wrapping the 22 px icon); height 18, at least 18 wide, padding `0 5px`, radius 9, `lens` fill, `on-lens` text, 650 11/18 `f-ui`, centred. Measured 18 × 18 for one digit, 30.1 wide for "99+".
- Words: the number; above 99, "99+". At 0, no badge.
- Motion: the number rolls (10.4). The badge arrives and leaves by opacity over 240 ms and scale .4 to 1 over 390 ms on the control spring curve. When the number rises it pops: scale 1.16 at 35% over 420 ms on the control spring curve, per segment (10.10: 147 ms up, 273 ms down). Reduced motion: no pop, no roll, a 120 ms fade.
- Name: the item is named "Inbox", "Inbox, {N} unread", or "Inbox, more than 99 unread"; the badge and the visible word are hidden from assistive technology.
- Contrast (the Inbox designer, measured, before O265): 15.71:1 light, 17.51:1 dark.
- At 320 wide a "99+" badge reaches 4 px past its own item into the gap before Tools; it touches nothing.
- While the pulse is pending or failing: not specified in the prototype (Inbox doc, open point 5).

A screen that is not one of the five (the signed-in 404) shows the dock with no current item: the thumb at opacity 0, the count as usual.

Entrance: from `translate(-50%, 24px)` (phone) or `translate(-24px, -50%)` (desktop) and opacity 0, on the layout spring (section 10.1), 120 ms after the screen's entrance starts (on web, only the first screen after a sign-in or hard load: the navigation is mounted once above the routes, 9.33). It is one Web Animation carrying both `transform` and opacity, so the opacity rides the same layout spring curve over the same 492 ms. How the floating dock behaves when the phone's soft keyboard is open (stays above it, hides, stays behind) is not specified in the prototype (open point 26). Switching items moves the thumb like any segmented control. The selected item carries `aria-current="page"`. The landmark is named "Main". The phone screen keeps `84px` plus the bottom safe area clear under its content for the dock.

**On native (ruled, O409, iOS only).** The dock is drawn by the app over Apple's tab controller with its system bar hidden (O419), and is mounted once in the coach shell above every tab stack, with one glass provider under it; no screen mounts its own. Each tab draws the sky behind its own stack (O421), so the tab controller's background never shows. It enters once after sign-in or a cold launch, 120 ms after the screen's entrance, as on web; it does not enter again when a Glass Deck screen mounts. The Inbox is its own tab stack, so the dock marks it current; it has no back button on any platform (O258, O420). Switching items is the tab controller's instant cut, and the thumb slides as in any segmented control (O419, which reverses the crossfade O409 chose: a sheet opened from another tab is skipped on a detached stack otherwise). While the soft keyboard is open the dock goes away, the way it does while a form is open, and returns when the keyboard closes; the list's bottom padding becomes the keyboard's height plus 8 and any scrubber's bounds follow. The dock is the phone dock at every native width, tablets included (9.33); a task screen hides it: an iOS form sheet covers it, and the pushed plan editor sends it away and stands full height, as the system tab bar hid on task screens before (route map `task`). Android was left out of the native build (O409); O863 brings Android back with the Capacitor app, and the native build has no Android ruling yet.

### 9.4 Avatar token

Initials only (client photos are not in the database; ruling O178). Two letters: the first letter of the first word and of the last word of the name, upper case; a one-word name gives its first two letters.

- Phone: a 44 px round disc on far glass, initials 14 px display 650, `.02em`. A 20 px `lens` badge at the top right (−4 px out) carries a 12 px kind icon (stroke 2.75) in `on-lens` for a red flag or a draft; the badge has no edge and no shadow; an overdue client has none. The "+N" token's text is `ink` (inherited), 13 px. Done: the disc fills with `lens` and its text and check turn `on-lens`, the initials fade and a check (20 px) scales in; the badge scales out to .4 and fades (both over 240 ms, default `ease`).
- Desktop: Today's file draws a 40 px disc on `field` with a 1 px `edge` ring; no badge. Ruled (O200): the desktop rail takes the shared list row, so the build's disc is far glass `g1` with no drop shadow (9.16). Done on desktop: the done rule wins, so the disc fills with `lens`, the check is `on-lens` and the ring goes (`box-shadow: none`). The current row's disc does not change; the row's cursor marks it.
- State changes: background, colour and shadow over 240 ms; the state icon fades over 240 ms and scales from .4 on the control spring over 390 ms.
- Pop (when a client is done): a scale bump to 1.16 at 35% over 420 ms on the control spring curve, applied to each keyframe segment (10.10): 1 → 1.16 over 147 ms, then 1.16 → 1 over 273 ms.
- Loading: the disc goes to `field` with an `edge` ring; initials, icons and badge hidden.

### 9.5 The week ring

A round far-glass ring holding an SVG circle (`r = 19` in a `0 0 44 44` box, rotated −90° so it starts at the top). The SVG fills the disc (`width: 100%; height: 100%`, no inset), so the view box scales to the diameter and the circle's centre line sits at `diameter × 19 / 44` from the centre; it holds a track in `arc` and an arc in `lens` with round caps. The arc uses `pathLength = 100` and `stroke-dasharray: 100`; `stroke-dashoffset = 100 - 100 × done / total`. A full ring sets the dash array to 102 so it closes without a seam. A figure sits centred in the ring; the text beside it reads "of N" plus "this week" (phone) or "check-ins done this week" (desktop).

| Size   | Where                                    | Diameter            | Stroke (in 44 units, drawn px) | Figure                                                                                                                         |
| ------ | ---------------------------------------- | ------------------- | ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------ |
| Small  | Phone header                             | 44                  | 3 (3 px)                       | 16 px display 650                                                                                                              |
| Large  | Desktop ≥ 1280, right column             | 120                 | 3 (computed 8.2 px)            | 56 px, −.03em                                                                                                                  |
| Medium | Desktop 1024 to 1279                     | 88                  | 3 (computed 6 px)              | 40 px, −.03em (the desktop rule's tracking; the 1024 to 1279 rule changes only the size)                                       |
| Hero   | The stage when the day is cleared, phone | `min(208px, 26dvh)` | 1.1 (computed 5.2 px at 208)   | `ring × .365` (computed 75.9 px at 208), −.03em, raised by `ring × .1`                                                         |
| Hero   | Desktop                                  | `min(224px, 26dvh)` | 1.1 (computed 5.6 px at 224)   | `ring × .464` (computed 103.9 px at 224), −.03em, raised by `ring × .1` (the rule is not width-bound; computed 22.4 px at 224) |

**The digit rule (phone header ring only):** one or two characters at full size; three digits at 13 px with `−.02em`; from 1000 the figure is written as thousands with one decimal ("1.0k", four characters) at 11 px with `−.02em` (ruling O181, "Shrink the digits"). **Desktop and hero rings (ruled, O200):** the same rule scaled by the phone's ratios (16 → 13 → 11, so .81 and .69). The 120 px ring: 56 px, then 45 px for three digits, then "1.0k" at 38 px (proposed default, O200; no approved file draws it). The 88 px ring: 40, 32, 28 px (proposed default, O200; no approved file draws it). The hero ring: its figure size × .81 for three digits and × .69 for "1.0k" (proposed default, O200; no approved file draws it). Tracking stays as each ring has it.

**Motion.** The arc moves over 620 ms `cubic-bezier(.16,1,.3,1)`. The stroke width changes over 390 ms on the same curve. A bump (when a check-in is done): scale 1.16 at 35% over 460 ms `cubic-bezier(.16,1,.3,1)`, with a bloom: a radial glow of the clear light (`pcm` of `#3fd98a`) fades to .85 at 25% and out over 900 ms on `out`. Both are CSS keyframes, so the curve runs per segment (10.10): the bump 1 → 1.16 over 161 ms then back over 299 ms; the bloom 0 → .85 over 225 ms then out over 675 ms. The bloom is the ring's `::before`: `inset: -70%` of the ring's box (so a disc 2.4 times the diameter, centred), round, `z-index: -1` (behind the ring), `radial-gradient(closest-side, pcm, transparent)` (two stops: `pcm` at the centre, transparent at the edge), opacity 0 at rest, no pointer events. In the hero the bump is gentler: scale 1.04 at 30% over 700 ms (210 ms up, 490 back), bloom 1400 ms (350 up, 1050 out), the same curve per segment. The figure and the total roll (section 10.4).

The ring is one element: when the day is cleared it is moved into the stage and flown there, never shown twice (Today doc). The ring group is `role="img"` named "D of N check-ins done this week".

### 9.6 The sheet

Near glass, floating, a modal dialog (`aria-modal`, labelled by its title, described by its hint). While it is open the screen behind is `inert` (all but the toast's hidden polite region, 9.59, so a message is still read aloud), the scrim covers it, and Escape or a tap on the scrim closes it. Focus moves in 60 ms after opening, to the form's first visible field (Today: the weight field, or the note's text area for a draft, whose weight and choice are hidden; Clients: the name field), and returns to the control that opened it on close (or the primary button if that control is gone). Whether a drag down dismisses the phone sheet, and how the sheet moves when the soft keyboard opens, are not specified in the prototype (open points 26, 27).

| Value            | Phone                                                                                                                  | Desktop ≥ 1024                                                                         |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| Place            | `left:8px; right:8px; bottom: safe-area + 8px`, max width 504 centred                                                  | Right 24, top 24, bottom 24; width 372 (300 from 1024 to 1279)                         |
| Max height       | `100% - safe-area top - 32px`, scrolls                                                                                 | Full height, column layout, buttons pinned to the bottom (`margin-top:auto`, 24 above) |
| Radius / padding | 32 / 24                                                                                                                | 32 / 32                                                                                |
| Waits at         | `translateY(56px)`, opacity 0, hidden                                                                                  | `translateX(40px)`, opacity 0, hidden                                                  |
| In               | `transform` 400 ms `cubic-bezier(.16,1,.3,1)`, opacity 240 ms                                                          | same                                                                                   |
| Out              | `transform` 180 ms `cubic-bezier(.5,0,.9,.4)`; opacity 180 ms on the default `ease` (no curve of its own); then hidden | same                                                                                   |

Scrim: `scrim` colour, z-index 50 (sheet 51), opacity over 240 ms. A sheet that opens over a page a menu has already dimmed (`dimmed`, web) has its scrim from the first frame, and the menu's goes without a fade, so the dimming never dips (client page 7.8). The page never scrolls sideways (the root clips), because the desktop sheet waits off the right edge.

Inside: title (24/28 display 650), a hint line (14/20 `ink-2`, its bold part `ink` 500), fields 16 apart. A field label is 14/20 500 `ink-2`, 8 above its input. Inputs and text areas: `min-height:48px`, padding `12px 16px`, radius 16, `field` fill, `inset 0 0 0 1px rule`, caret `ink`, placeholder `placeholder` (`ink-2` at 88% in light, 60% in dark; O613, O620, O632), focus ring offset 1 px. A text area (`rows="3"`) is three lines tall (computed 96: 3 × 24 + 24 padding, so its 48 minimum does not bind), has no resize handle (`resize: none`) and does not grow; a longer note scrolls inside it. **One field look (ruled, O200):** later forms, the New client sheet included, use the field well of 9.11; this bordered input is retired, kept only in Today's stand-in sheet, which is not built. A multi-line field is the same well: label 8 from the top, at least 104 tall, growing with the text to 200, then scrolling inside (proposed default, O200; no approved file draws it). A choice is a segmented control on `field` with a `rule` edge, radius 18, thumb radius 14, options sharing the width. Two buttons, 8 apart, 24 below the last field: Cancel and the primary, each sharing the width. React Native (designers' notes): Reanimated on a `BlurView`, or a native sheet. A native sheet would not match this look; keeping or dropping that option is open point 27.

The fields of the check-in form itself belong to the check-in screen (S07), which is not designed yet.

**Since 2026-12-10 the check-in is designed** (O298, [`../check-in/design.md`](../check-in/design.md)). Its fields are the field well of 9.11, and its notes field is the first approved drawing of the multi-line field well above (9.46).

### 9.7 The empty-state note

**Where a full-page note sits (owner rulings, 2026-12-23 and O552).** A note that stands for a whole page (Today cleared or failed, Clients first run or failed, Inbox clear or failed, a form page that can't load: the check-in, the new client intake) is centred both ways in one box: the content area beside the sidebar on desktop, the screen above the dock on the phone (`gd-page-note-box.ts`). The page's list and filters are not drawn behind it; a form page draws no card, no summary and no action bar, and keeps its title and its way back, which stay pressable. The side panels over the client page (weigh-in, goal, dietary) keep their note inside the panel. A note for an empty filter or search stays in its column under the controls that emptied it.

A filter or list with nothing in it is a quiet, centred note on the sky, not a slab. No celebration.

- Layout: fills its area, padding 24 (32 on desktop), column, centred, centred text.
- A 56 px round far-glass disc holding a 24 px icon in `ink` (stroke 1.75), 16 above the title. Today uses `check`; Clients uses `check` for an empty chip, `search` for no matches, `users` for no clients yet and `alert` for the error note.
- Title 22/28 display 650, `−.02em`. Its colour differs between the files: Today sets none, so it inherits `ink`; Clients sets `ink-sky`. The two are the same in light (`#0c1f23`) and differ in dark (`#f4f8f7` against `#ffffff`). Open point 28.
- One line, 15/22 in `ink-sky`, 4 below the title.
- One way back: a `btn2`, 20 below the line. The button is optional: a note whose way on is elsewhere on screen draws none. As built on Clients (pull request 410, O327): "No client selected" with "Pick a client from the list to see their details.", the `users` disc and no button (the list beside it is the way on), centred in the client page's box.
- The line is at most 30 characters wide (`max-width: 30ch`, `text-wrap: pretty`) and the title wraps anywhere (`overflow-wrap: anywhere`, `text-wrap: balance`), as the Clients file sets; Today's file sets neither. Both values stand until the owner rules (open point 28).
- The Inbox uses `check` for "Inbox clear" and "Nothing needs action" and `alert` for its error note, with the title in `ink-sky` as Clients, placed in the column's flow (`min-height: 300px`, padding 24 on every width; Inbox doc 5.10).
- Clients approved this form for its error state ("Can't load your clients", one line, "Try again"; Clients doc 6).
- Motion: opacity over 240 ms and scale from .96 to 1 over 440 ms `cubic-bezier(.3,1.4,.5,1)`.

### 9.8 Skeletons

A skeleton is the real part's own blocks, a slow breath of light instead of a spinner.

- Blocks: `field` fill, radius 8.
- Breath: opacity to .35 and back, 1.3 s `ease-in-out`, alternating, forever. Every block runs its own copy of the animation, started in the same frame, so all blocks breathe in phase (no offset). Today's phone token discs do not breathe (they sit still on `field` with an `edge` ring).
- The real part's place is held so nothing jumps when data arrives.
- Values, numbers, counts and the ring's figure and arc are hidden while loading; controls that need data sit at opacity .4 with no pointer events.

The Today doc lists the card, rail and pane skeletons block by block.

**Handing over to content.** Ruled (O200) for the build on Today and auth: the skeleton shows only if data has not arrived after 150 ms, stays at least 400 ms on auth (Today has no minimum since 2026-12-12, the owner: "Drop the minimum on first visit"), and fades out over 240 ms while the content enters (proposed default, O200; no approved file draws it); see open point 29 and each screen doc. What the three files do, for the record: Today removes the skeleton at once (`display: none`) and deals the cards in (Today doc 5.1); Clients removes the waiting rows at once as the real rows enter 28 ms apart, and on desktop replaces the skeleton card at once and deals the real card from below (Clients doc 7.1); auth crossfades in place, the skeleton out over 240 ms `linear` while each form block fades in over 240 ms `linear`, 20 ms apart (auth doc 7.1). A shared rule is not specified in the prototype (open point 29).

### 9.9 Stand-in panel

A placeholder for a screen not yet designed, used only by the prototype's dock: mid glass, radius 28, padding 24 (32 and max width 620 on desktop), a 32/36 title and a line in `ink-2`, rising 8 px with a fade over 240 ms. Not part of any screen's design.

### 9.10 Form panel, and its resize rule

Introduced by auth. One sheet of mid glass that holds a form and changes size as one object.

- Mid glass `g2` (blur 22, saturate 1.6, `shadow-near`, the light edge; section 4), radius 28, padding 12, clips its content (`overflow: clip`), no outline of its own. The 12 px padding makes the 16-radius wells inside concentric with the 28 radius, as in Today's detail pane.
- Content: a grid with an 8 px gap. Every block (field, link row, notice, button, footer row) is one grid row.
- The panel is focusable by script only (`tabindex="-1"`) and is labelled by the screen's heading (`aria-labelledby`).

**Resize rule.** Any change to what the panel holds (an error arrives or leaves, a notice arrives, a helper line changes) resizes it on the layout spring (492 ms, section 10.1). The script reads the panel's height and top edge before the change, applies the change, then animates from the old box to the new one:

```
from: height h0, transform translateY(t0 - t1)
to:   height h1, transform none
duration: layout spring (492 ms), easing: its linear() curve
```

So when the layout around the panel moves it (a centred panel growing up and down, or a page that shifts to keep the form in view), the top edge travels with the height instead of jumping. No animation runs if neither the height nor the top changed, before the screen is ready, or under reduced motion (the panel then takes its new size at once).

**Changing what the panel holds** (one form to another, the same panel): the old content is taken out of the flow (absolutely placed at the panel's 12 px padding) and fades out over 100 ms `linear` while sliding 16 px away (to the left going forward, to the right going back). The new content arrives from 16 px on the other side and opacity 0, on the layout spring, starting 100 ms in, so the two are never read through each other. The panel's height runs from the old height to the new one on the layout spring for the whole exchange. This animation runs on the height only; the top edge is not carried (auth's notes on the file record what that does on desktop). Under reduced motion it is a cut, and the new content fades in over 120 ms.

React Native: an `Animated.View` panel whose height (and `translateY`) are shared values set from `onLayout` of the incoming content and moved with `withSpring({stiffness: 260, damping: 28})`; two keyed children with `exiting` and `entering`.

### 9.11 Field well, with its label inside

Introduced by auth. A text field is one of the recessed wells (section 4) with its label and its value inside it. Ruled (O200): it is the one field look for every later form (section 9.6).

| Part        | Value                                                                                                                                                                                                                                                                                          |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Well        | `display: block`, height 56, radius 16, `background: well`, the well shadow (`inset 0 2px 4px -1px well-sh, inset 0 -1px 0 well-lo, 0 1px 0 well-lip`). Background and shadow transition over 240 ms                                                                                           |
| Label       | Absolutely placed 16 from the left, 8 from the top, above the input; 12/16 weight 500 in `ink-2`; takes no pointer events. Colour transitions over 140 ms `linear`. Measured box: 16 tall at the well's y + 8                                                                                  |
| Input       | Covers the whole well (`inset: 0`, full width and height), so a tap anywhere in the well focuses it. Padding `26px 16px 6px`; no border, no background, no outline of its own; caret `ink`; 16/24 weight 400; long values end in an ellipsis. Measured: the value line sits at y + 26, 24 tall |
| Placeholder | `placeholder` (`ink-2` at 88% in light, 60% in dark; O613, O620, O632)                                                                                                                                                                                                                         |
| Autofill    | The browser keeps its own autofill colour (Khubaib, 2026-12-24). The input carries the well's radius, 16, so the colour fills the well's shape and no square corner shows. This wins over the auth prototype, which still holds the colour off                                                 |

**Focus** (on `:focus`, so a tap shows it too, not only the keyboard): the well's fill changes from `well` to `field` over 240 ms; a 2 px `focus` ring cuts in, drawn inside at −2 px; the label turns to `ink` over 140 ms. On the web the ring and the error's edge are drawn on the input, not on the well under it, so the browser's autofill colour does not cover them (B20, Khubaib, 2026-12-24).

**Required marking** (the owner's rule for every form in the product): a required field carries a red asterisk right after its label: the character `*`, 3 px after the label text, in `flag`, weight 600, not italic. An optional field carries nothing: no asterisk and no "optional" word. The asterisk is hidden from assistive technology (`aria-hidden`); the input itself says it is required (`aria-required="true"`). In his words: "for form fields that are required use red esterick \* instead of required label", then "just the required fields should get the esterick no need to show optional labels in optional fields thats understood by convention."

**Helper line** (under the well, when the field has one): 12/16 weight 400 in `ink-2`, padding `4px 16px 0`. It adds 20 px under the well (measured). An empty line takes no space. The input points at it with `aria-describedby`.

**Error.** An error replaces the helper line in the same place: a 16 px `warn` icon (stroke 2.2, 2 px down) and the sentence, gap 6, 14/20 weight 500 in `flag`. One line adds 24 px under the well; two lines add 44 (measured at 334 px wide). The well gains a fine edge, `inset 0 0 0 1px` of `flag` mixed 62% with transparent, on top of the well shadow: soft on purpose, so several empty fields do not read as a red wall; the sentence carries the meaning. The input takes `aria-invalid="true"` and keeps `aria-describedby` on the line, so the error is read with the field. When the error is withdrawn the helper text returns.

- The error line arrives by fading in and dropping from −4 px over 240 ms (`OUT`, `cubic-bezier(.22,1,.36,1)`); it leaves without an animation of its own. The panel resizes for both (9.10).
- A submit is never disabled. On submit every field is checked; each failing field shows its error, focus goes to the first failing input, and an alert region announces the sentences, prefixed by "N problems. " when there are more than one.
- Editing a field withdraws its own error; the others stay.

React Native: a `View` well with an absolutely placed label `Text` and a full-size `TextInput` (`paddingTop: 26`); focus colours through `interpolateColor` on a shared value set in `onFocus` and `onBlur`; the error line with `entering={FadeIn}` plus a 4 px `translateY`.

### 9.12 Password reveal

Introduced by auth. On every password field.

- A real button (`type="button"`) inside the well's right edge: 44 by 44, 4 from the right, 6 from the top, radius 12, the icon centred in `ink-2`. The input keeps 52 px of padding on the right so text never runs under it.
- Icon: a 20 px eye (stroke 1.75) with a slash. The slash is a stroke of length 22 (`stroke-dasharray: 22`): `stroke-dashoffset` 0 while the password is hidden, 22 while it shows, moving over 240 ms `cubic-bezier(.16,1,.3,1)`. So the slash draws away when the password shows and draws back when it hides.
- Name and state: `aria-pressed` false or true, and the label "Show password" or "Hide password" to match.
- A press switches the input between `password` and `text` and puts focus back in the input (without scrolling). It presses like every control (section 9.2).
- Changing to another form resets every reveal to hidden.

React Native: a `Pressable` toggling `secureTextEntry`; the slash's `strokeDashoffset` through `useAnimatedProps` (react-native-svg).

### 9.13 Code cells

Introduced by auth. A six-digit code, drawn as six small wells over one real input, so a paste or the keyboard's code suggestion fills them all.

- The field: its label ("Verification code", with the required asterisk) sits 2 px from the top of a block with 24 px of top padding; the cells follow.
- Cells: a row of six, equal widths (`flex: 1 1 0`), 8 apart, each 56 tall, radius 12, the well fill and shadow, the digit centred at 24/28 display 650. Measured widths: 49 at a 334 px panel content width (390 phone), 62.7 at 416 (1440 desktop). Background and shadow transition over 240 ms. The cells are hidden from assistive technology.
- The input: one text input laid over the cells (left, right and bottom 0, full width, 56 tall), invisible (opacity 0), 16 px text (so iOS does not zoom), `inputmode="numeric"`, `pattern="[0-9]*"`, `autocomplete="one-time-code"`, `aria-required="true"`, described by the field's message line.
- Input rule: every change keeps digits only and the first six (a pasted "12 34x56789" gives 123456). No `maxLength`: with it a pasted "123 456" would be cut to "123 45" before the filter ran. The caret is kept at the end (on focus, click and key up).
- The active cell is the one after the last digit (the sixth once all are filled). While the input has focus the active cell takes the focus look (`field` fill, 2 px `focus` ring at −2 px) and, while empty, a caret: 1.5 by 24, radius 1, `ink`, blinking every 1.1 s (`steps(1)`, hidden at 50%).
- A digit arrives by scaling from .5 and fading in on the control spring (416 ms). When more than one digit lands at once (a paste or a suggestion), they arrive 28 ms apart, left to right.
- Error: every cell takes the error edge (9.11) and the error line shows under the row.
- Clearing (after a resend) empties every cell.

React Native: one hidden `TextInput` (`textContentType="oneTimeCode"`, `autoComplete="one-time-code"` or `"sms-otp"`, `keyboardType="number-pad"`) over six `Animated.View` cells.

### 9.14 Primary button while it waits, and on success

Introduced by auth. The primary (`a-go`, section 9.2) at full width, 4 px more space above it than the panel's gap (so 12 from the block before), clipping its contents.

**Waiting** (after a submit, until the answer):

- The label rolls to the waiting words (section 10.4: old out 200 ms, new in 260 ms), the arrow fades out over 140 ms `linear`, and the label slides 14 px right, to the middle, over 390 ms on the control spring curve.
- A band of light crosses the button on a loop: 55% of the button wide, full height, `linear-gradient(100deg, ls0, ls 48%, ls0)`, from `translateX(-110%)` to `translateX(290%)`, every 1100 ms on `cubic-bezier(.4,0,.2,1)`, forever. It is the done moment's sweep on a loop.
- The button says `aria-busy="true"`. It keeps its look (not dimmed) and a second submit, and the panel's other buttons and links, do nothing while it waits.
- If no answer came (no connection), the label becomes "Try again"; editing any field rolls it back to the button's own words.

| Token | Light                   | Dark               |
| ----- | ----------------------- | ------------------ |
| `ls`  | `rgba(242,247,246,.28)` | `rgba(6,20,23,.2)` |
| `ls0` | `rgba(242,247,246,0)`   | `rgba(6,20,23,0)`  |

`ls` is the on-lens colour, thinned. Two plain tokens, not `color-mix` with `transparent`, because that gave the gradient a hard edge (from the auth designer's round-1 notes; the file uses the two tokens).

**Success:** the band stops, the label fades where it is over 140 ms, and a 24 px check (stroke 2.4, `on-lens`) centred in the button draws itself: `stroke-dashoffset` 30 → 0 over 240 ms `cubic-bezier(.16,1,.3,1)`, starting 140 ms in (after the label has gone).

Reduced motion: no band; the label takes the middle at once; the waiting button sits at opacity .8; the old and new words crossfade over 120 ms instead of rolling (section 10.6).

React Native: `withRepeat(withTiming(...))` on a translated `LinearGradient` clipped by the button; the check's `strokeDashoffset` with `withDelay(140, withTiming(0, {duration: 240}))`.

### 9.15 Shake on a wrong answer

Introduced by auth, for a wrong password or a wrong code: the field's well (or the row of code cells) shakes once, `translateX` 0, −6, 5, −3, 2, 0 px over 360 ms `cubic-bezier(.3,.7,.4,1)`. Never under reduced motion; the edge and the sentence carry the meaning. Ruled (O200): it stays, 6 px, once. React Native: `withSequence` of `withTiming` steps on `translateX`, with the system "error" haptic (O200, section 10.7).

### 9.16 The list tray, the list row and the focus lens

Introduced by Clients (the roster) and shared with Today's desktop rail (the owner's rule that the spacing is app-wide, section 6). Source: [`../clients/prototype.html`](../clients/prototype.html) (`.rows`, `.row`, `.rb`, `.lens`) and [`../today/prototype.html`](../today/prototype.html) (`.rail`, `.tok`, `.cursor` at 1024 px and up).

**The tray.** A list of clients lies in one surface of far glass, never a card per row and never a blur per row.

| Value            | Clients roster                                                                                                     | Today desktop rail                                |
| ---------------- | ------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------- |
| Fill             | `linear-gradient(180deg, sheen, transparent 42%), g1` (the far glass recipe, section 4)                            | the same (`.rail.glass.g1`)                       |
| Edge, shadow     | `inset 0 0 0 1px edge`, **no drop shadow**                                                                         | `inset 0 0 0 1px edge` plus `shadow` (far glass)  |
| Radius           | 28                                                                                                                 | 28                                                |
| Inner padding    | 8 top and bottom (`padding: 8px 0`, `box-sizing: content-box`); rows and the lens are placed 8 from left and right | 8 on every side                                   |
| Gap above        | 12 below the search plate (`GD_LIST.tray.gapBelowPlate`; Inbox's tray under its filter plate too, B12)             | 12 below the header (the same token)              |
| Gap between rows | 0: rows sit edge to edge at `i × row height`                                                                       | 4                                                 |
| Height           | `count × row height` plus the 16 px of padding, known at once from the count (9.16, long lists)                    | its content, up to `100% - 12px`, then it scrolls |
| Scrolls          | with the page column it sits in; as built from 1024, inside a box of its own (O290, Clients 3.2)                   | inside itself, up and down                        |

Clients drops the tray's drop shadow (the `.rows` rule writes its own `box-shadow` with the edge only); Today's rail keeps far glass's `shadow`. Both are in the files. **Ruled (O200): Clients' version is the shared part** and Today's desktop rail takes it: no drop shadow under the tray, rows edge to edge, discs on far glass `g1`, and the lens with its lift shadow. Tray radius 28 and padding 8 were already the same. Where the tables in this section give a Today column, it records Today's file, which still draws the older rail; the Clients column is the build. A tray of height 0 (no rows) is not drawn (`display: none`).

**The row.** One client per row.

| Value             | Phone (< 1024)                                                                              | Desktop (≥ 1024)                                                 |
| ----------------- | ------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| Height            | 68 (`--rh`)                                                                                 | 56                                                               |
| Inset in the tray | 8 left and right, 8 from the tray's top                                                     | the same                                                         |
| Padding           | `0 16px 0 12px`: 12 in on the left, 16 on the right                                         | the same (Today's rail: `8px 16px 8px 12px`, `min-height: 56px`) |
| Radius            | 20                                                                                          | 20                                                               |
| Layout            | flex, items centred, gap 12, text left-aligned; the whole row is one `button`               | the same                                                         |
| Disc              | 40 round, initials 650 14/1 display, `.02em`, in `ink` (shared token rule 9.4: two letters) | the same                                                         |
| Text block        | `flex: 1`, `min-width: 0`: name over one status line                                        | the same                                                         |
| Trailing figure   | `flex: none`, 14/20 500                                                                     | the same                                                         |

The files' discs differ (recorded; the build uses the Clients disc, O200): on Clients it is far glass `g1` with no drop shadow; on Today's rail it is `field` with an `edge` ring (Today doc 3.4). Measured on Clients at 390x844 (first row at y 216): row 24, 216, 342 × 68; disc 36, 230 (12 in, 14 down); name 88, 230, 262 × 20; status line 88, 250, 20 tall; a trailing figure ends 16 px from the row's right edge. At 1440x1000: row 152, 240, 340 × 56; disc 164, 248; name 216, 248, 260 wide. Today's rail at 1440x1000: row 144, 168, 356 × 56; disc 156, 176.

Hover (Clients): at 1024 px and up the row fills with `hover`, as a cut (no transition); the selected row does not. The rule sits in the desktop width query, not in a `(hover: hover)` query, so it is width-bound, not pointer-bound. Today's rail rows have no hover in Today's file. Press: the shared press (9.2) but to `scale(.98)`, not .96, because a row is wide and 2% is the travel a button gets from 4%. Under a finger (`pointerType == 'touch'`) the press waits 70 ms before it shows, so a scroll that starts on a row does not flash it; any scroll cancels it. Focus ring offset −2 px (section 12). As built the ring is the row's own, on Clients and on Today's rail alike: 2 px `focus`, 2 px inside, on the row's 20 px radius (`[data-gd-row]` in `gd-parts-web-css.ts`), in place of the app's old ring.

**The focus lens.** One raised plate of milk glass under the one row in focus: under the finger on a phone, under the selection on desktop. It is the sliding thumb (section 4), lifted.

| Value   | Clients lens                                                                                     | Today desktop cursor                                    |
| ------- | ------------------------------------------------------------------------------------------------ | ------------------------------------------------------- |
| Fill    | `thumb` (as built: the lens's own fill, below)                                                   | `thumb`                                                 |
| Shadow  | `inset 0 1px 0 edge-lo, inset 0 0 0 1px edge, 0 10px 24px -14px lift-sh` (as built: `rule` ring) | `inset 0 1px 0 edge-lo, inset 0 0 0 1px edge` (no lift) |
| Radius  | 20                                                                                               | 20                                                      |
| Place   | `left: 8px; right: 8px; top: 8px; height: row height`, moved by `translateY(i × row height)`     | the current row's box (`translate`, `width`, `height`)  |
| Blur    | none                                                                                             | none                                                    |
| Pointer | none (it sits under the row's button)                                                            | none                                                    |
| z-order | first child of the list, under every row                                                         | `z-index: 0`, rows at 1                                 |

**The lens as built (O291, O292, 2026-12-10: "focused/selected row highlight bg needs to be slightly more noticable"; neutral, no accent tint).** Fill: the approved `thumb` at .8 of its alpha, `rgba(255,255,255,.6)` light and `rgba(255,255,255,.104)` dark (`GLASS_LENS_FILL`, `GD_LENS_OPACITY` in `packages/ui/src/glass-deck/tuning.ts`); the tuned `thumb`, halved by O265, is .375 and .065. Ring: `inset 0 0 0 1px rule` in place of `edge` (`rgba(12,31,35,.13)` for `.07` light, `rgba(255,255,255,.16)` for `.1` dark). The top highlight `inset 0 1px 0 edge-lo` and the lift shadow are unchanged. The `thumb` token is untouched, so the chips' and the dock's thumbs are as they were. One lens serves both lists, so Today's rail cursor is this lens too (Today 3.4). The native lens still takes the `thumb` recipe (owed).

Motion: `transform` over 390 ms on the control spring curve (`t-ui`, `sp-ui`), `opacity` over 240 ms. When the target row is more than one viewport away, or the lens was off, it does not travel: its transform transition is switched off for that one move (it cuts there) and only its opacity transitions, so it never crosses a thousand rows on a spring. Off is opacity 0. Under reduced motion it cuts and fades in 120 ms (section 10.6). React Native: one shared value `translateY` with `withSpring({stiffness: 380, damping: 32})`, set without animation for a far jump.

**The status line.** `display: flex`, items centred, gap 6: a 14 px icon (stroke 2.2), then the words (one line, ellipsis). The icon is centred on the 20 px line (3 px from its top) and draws in the line's colour (`currentColor`): `flag` for a red flag, `over` for overdue and off track (both weight 500), `ink-2` for due today (draft family, no colour of its own on the row); new and on track have no icon. The trailing figure is 14/20 500 `ink-sky`, in normal figures (section 5, O200; the Clients file sets tabular figures).

**Text on the lens** (contrast, section 12): the status line and the figure turn from `ink-2` to `ink`. A red flag or overdue status line keeps its kind colour in light; in dark the words turn to `ink` and only the icon keeps the kind colour (a mark needs 3:1, the words would fall under 4.5). The current row's name is 650 on desktop. Today's cursor follows the same rule (its status and days turn to `ink`).

**When the lens is on (Clients).** Desktop: always, under the selected client, while the list shows clients. Phone: while a row is pressed; for 4000 ms after an arrow key moves to a row; for 700 ms after the client's page has flown back into its row (9.20); for 900 ms after a close under reduced motion. It lets go on release, cancel or scroll, except a lens started by a timer (the 4000, 700 and 900 ms cases above), which stays until its timer ends; a scroll does not drop it.

**Long lists.** Row `i` sits at `i × row height` in a container whose height is `count × row height`. Only rows within 4 rows of the viewport are in the page (21 on a 390x844 phone and 27 at 1440x1000 with 300 clients, measured). A row keeps its element while it stays near, which is what lets a re-flow move it instead of redrawing it (10.9). Rows load in pages of 50; a row whose page has not arrived is a waiting row (below) and fills when its page lands. React Native: a recycled list (`@shopify/flash-list`, or a tuned `FlatList`, chosen by measurement per the S03 spec) with a fixed item size of 68 (phone) or 56 (desktop) and an item type for loaded and waiting rows.

**Waiting row** (loading, or a page not yet arrived): the disc on `field` with an `edge` ring and no initials; a name bar 58% wide × 14 tall (3 above and below) and a status bar 36% × 12 (5 above, 3 below), both `field`, radius 7, breathing (9.8); the figure hidden. The row's button is disabled and the row is hidden from assistive technology. When its page lands it fades from opacity .3 to 1 over 240 ms (`OUT`). The files draw these bars at radius 7, and Today's desktop rail draws its loading row with other bars (a name bar 60% × 16, 2 above and below; a status bar 40% × 12, 6 above, 2 below; radius 8). **Ruled (O200):** the waiting row is this one (58% × 14 and 36% × 12) on both screens, as the shared list part (open point 12), and every skeleton bar's radius is 8 (open point 17).

### 9.17 The search plate

Introduced by Clients. Search and narrowing are one object: a search well over a row of chips, on one plate that pins to the top of a scrolling column. Source: `.bar`, `.srch`, `.clr`, `.kbd`, `.chips` in [`../clients/prototype.html`](../clients/prototype.html).

**Order button (Clients, owner 2026-12-14).** The search row may carry one control at its end, level with the well: Clients' order button, a 44 px well of its own, 84.2 wide with "Urgent", 4 px from the search well, which takes the rest of the row (clients design 5.3). The plate's height stays 92.

**A chip with a count of 0** has its label and count drawn at four-fifths strength (`opacity: .8`, 4.9:1 light and 7.7:1 dark, owner 2026-12-14 after the .5 of the mock measured 2.4:1 and 3.8:1, on the words, so the focus ring stays whole) and stays where it is, unless it is the pressed chip or the counts are not shown yet, so the bar never jumps (Clients, owner 2026-12-14).

**Plate.** `display: grid`, gap 4, padding 4, radius 24. Height 92 (search 44 + gap 4 + chips 36 + padding 8; measured 358 × 92 at 390 wide, 356 × 92 at 1440). `position: sticky; top: 0; z-index: 5` inside its scroller.

| Plate state                   | Glass                                                            | Shadow                         |
| ----------------------------- | ---------------------------------------------------------------- | ------------------------------ |
| At rest (nothing beneath it)  | far `g1`, no drop shadow (`--sh: none`)                          | `inset 0 0 0 1px edge` only    |
| Pinned (rows pass beneath it) | near `g3`: tint `g3`, `blur(40px) saturate(1.7)`, the light edge | `inset 0 0 0 1px edge, shadow` |

It is pinned when the scroller's `scrollTop` is greater than the title row's height minus 1. The glass changes as a cut (nothing is beneath it at that instant); the shadow transitions over 240 ms. It is near glass, not mid, so its labels hold 4.5:1 whatever passes under (the designer's figures, section 12). The scroller stays square while the plate is pinned (9.33; owner, 2026-12-14, "Drop the pinned clip"), so rows may show square in the small gaps beside the plate's radius 24 corners; a mask is not used because it would switch the plate's blur off. React Native: a sticky header; mount the `BlurView` only while pinned. **The plate pins only where a column scrolls under it** (O290): on Clients under 1024. From 1024 Clients' title row, plate and order line hold still over a tray that scrolls in its own box, so the plate stays at rest there and never takes the near glass or its shadow. While the list is loading the plate is `aria-busy="true"` and its counts are hidden (opacity 0).

**Search well.** The field well (9.11) one line high, with no label inside:

- Height 44, radius 20, `background: well`, the well shadow; background transitions over 240 ms.
- Search icon (`search`, 20 px, stroke 1.75) absolutely placed 14 from the left, centred, `ink-2`, no pointer events.
- Input: fills the well; padding `0 46px 0 44px`; no border, background or outline of its own; 16/24 weight 400 `f-ui` (16 px so iOS does not zoom); caret `ink`; a long value ends in an ellipsis. Placeholder "Search by name", `placeholder` (`ink-2` at 88% in light, 60% in dark; O613, O620, O632).
- Attributes: `type="text"`, `role="searchbox"`, `inputmode="search"`, `enterkeyhint="search"`, `autocomplete`, `autocapitalize`, `autocorrect` off, `spellcheck="false"`, `aria-keyshortcuts="/"`, `aria-controls` the list. Its label, "Search clients by name", is visually hidden and read out.
- Focus (any focus, `:has(input:focus)`): fill `well` → `field`; a 2 px `focus` ring inside at −2 px.
- Clear button: absolutely placed at the right, 44 × 44, round, `ink-2`, holding a 24 px round disc (`field`, `inset 0 0 0 1px edge`) with an `x` icon of 14 px, stroke 2.4. Hidden while the field is empty: opacity 0, `scale: .6`, no pointer events, `tabindex="-1"`. With a value: opacity 1, scale 1, `tabindex="0"`. Opacity over 240 ms; scale over 390 ms on the control spring curve; it presses like any control. Named "Clear search". Focus ring offset −8 px. A press empties the field, keeps focus in it and announces the count.
- Desktop only (≥ 1024): a key cap "/" at the right, absolutely placed 12 from the right and 10 from the top, 24 × 24, radius 7, 500 13/1 `ink-2` on `field` with an `edge` ring, no pointer events, hidden from assistive technology; it fades out over 140 ms while the field has focus or a value.

**Chips.** The segmented control (9.1) inside the plate, with no glass of its own:

| Value              | Phone                                                                   | 1024 to 1279 | ≥ 1280  | Under 360 px |
| ------------------ | ----------------------------------------------------------------------- | ------------ | ------- | ------------ |
| Button height      | 36, with a transparent 4 px overhang above and below (44 touch)         | 36           | 36      | 36           |
| Padding            | `0 6px`                                                                 | `0 4px`      | `0 6px` | `0 3px`      |
| Gap (label, count) | 6                                                                       | 4            | 6       | 4            |
| Text               | 13 px                                                                   | 13 px        | 14 px   | 12 px        |
| Radius, thumb      | 20 / 20 (concentric with the plate's 24 at 4 px)                        | same         | same    | same         |
| Width              | `flex: 1 1 auto`: each takes its label's width plus a share of the rest | same         | same    | same         |

Measured at 390 wide: 66.4, 112.7, 71.8 and 99.1 px for All, Needs you, New, On track. Labels and their rolling counts follow 9.1 and 10.4. The group is named for what it does (Clients: "Show").

**Without a search well (Inbox).** A plate that only narrows is one row: `display: flex`, `justify-content: space-between`, items centred, gap 4, padding 4, radius 24, height 44 (measured 358 × 44 at 390, 680 × 44 at 1440). The same glass, pinning and busy rules as above. Its chips size to their labels (`flex: none`): `min-height: 36px`, `min-width: 44px`, padding `0 12px` (`0 14px` at 1024 and up; `0 8px`, gap 4 under 360), text as the table above, radius 20, the 4 px overhang. A text action may sit at its right end (Inbox: "Mark all read", Inbox doc 5.3): flex, gap 6, `min-height: 36px`, padding `0 12px 0 8px` (`0 14px 0 10px` at 1024 and up; `0 8px 0 6px` under 360), radius 20, 500 `ink` at the chips' size, a 16 px icon (stroke 2.2), the same overhang, focus ring −2 px.

### 9.18 The weigh-in chart

One shared part, drawn on Today's card (Today doc 3.6), on the Clients card (Clients doc 5.6) and on the client page (extended below; client page doc). Source: `.plot` and `plot()` in both prototypes. Where the two files differ the table says so; the owner ruled Today's values for both (O200, below the table).

**Geometry.** An SVG in a `0 0 100 100` view box stretched over the plot area (`preserveAspectRatio="none"`, `overflow: visible`, absolutely filling it), every path with `vector-effect: non-scaling-stroke`, round caps and joins, no fill unless stated. With `w` the weights oldest first, `n` their count, `lo` and `hi` the lowest and highest and `span = max(hi - lo, .8)` kg: point `i` sits at `x = i / (n - 1) × 100`, `y = 8 + (1 - (w[i] - lo) / span) × 84`. So the line keeps 8% above and below, and a flat run of weights (span under .8 kg) does not swing across the whole height. Both files draw `n = 8`.

| Layer    | Value                                                                                                                                                                                                                                                                                         |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Area     | The line's path closed down to the bottom corners (`L100 100 L0 100 Z`), filled, no stroke (fill per file, below)                                                                                                                                                                             |
| Baseline | `M0 100 H100`, stroke 1 px (colour per file, below)                                                                                                                                                                                                                                           |
| Line     | The points joined by straight segments, stroke 1.5 px `ink`                                                                                                                                                                                                                                   |
| End dot  | An HTML element, not a path: 8 × 8 round, `right: -4px` (centred on the right edge), `top` = the last point's `y` in %, `margin-top: -4px`; fill `--c`; a 4 px halo `box-shadow: 0 0 0 4px` of `--c` mixed 20% with transparent. A plain dot, not a zero-length stroke (Safari squashes that) |
| Plot box | `position: relative`, margin `8px 4px 0 0` (8 under its caption, 4 kept on the right for the dot's halo)                                                                                                                                                                                      |

`--c` is the kind's text colour (section 2.1: `flag`, `over`, `draft`). On Clients an on-track client's family sets `--c` to `ink-2`, and with no family the dot falls back to `ink`.

| Differs         | Today's card                                                                                                                  | Clients card                                                                                                                                                 |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Area fill       | `url(#gArea)`: a vertical linear gradient of `currentColor` (the card's `ink`) from opacity .12 at the top to 0 at the bottom | flat `color-mix(in srgb, ink 7%, transparent)`                                                                                                               |
| Baseline colour | `rule`                                                                                                                        | `edge`                                                                                                                                                       |
| Plot height     | takes the card's free height (`flex: 1`, the trend block at least 48)                                                         | 112 fixed                                                                                                                                                    |
| Caption line    | 12/16 weight 500 `ink-2`; "Last 8 weigh-ins" left, "latest **X kg**" right (the figure `ink` 650)                             | 13/20 weight 400 `ink-2`, gap 12; "Last 8 weigh-ins" left; "latest **X kg**" right only when the card's figure is not the weight (overdue), figure `ink` 650 |
| Accessible name | the trend block, `role="img"`: "Weight over the last 8 weigh-ins, {first date} to {last date}: X to Y kilograms"              | the chart block, `role="img"`: "Weight over the last 8 weigh-ins, latest {X} kilograms" (one decimal)                                                        |
| Draw-in trigger | a CSS transition when the card becomes the top card (`.front`)                                                                | a CSS animation each time the card's content is drawn                                                                                                        |

**One chart (ruled, O200): Today's values on both screens.** The area fades from `ink` at .12 at the top to 0 (`url(#gArea)`); the baseline is `rule`; the caption is 12/16 weight 500 `ink-2`. One accessible name on both: "Weight over the last N weigh-ins, {first date} to {last date}: X to Y kilograms" (N as defined below; the dates as the x axis prints them, the weights to one decimal) (proposed default, O200; dates added with the axes, O313). The plot height stays per screen (Today flexes, Clients 112). For a coach who chose pounds, Today on the web says "latest X lb" and "X to Y pounds" (O696). The Clients column above records the Clients file and is not built.

**Axes (ruled, O313): full axes with ticks on Today's card and the Clients card.** Source: the chart axes prototype v1 (kept on the owner's machine, not in the repo) as approved ("Approve as drawn"), with the owner's picks overriding its date thinning. The area, baseline, line and end dot above are the data layer; the axes are drawn around it, inside the same plot box, so neither card changes its height.

- **Room.** The plot box keeps its size and margin. Inside it, a 40 px label column on the left and 22 px under the plot (tick 4, gap 2, label line 16) are taken out; the data layer fills the rest (Clients at 1440: box 372 × 112, data 332 × 90). The `x` and `y` formulas above apply to the data layer.
- **y axis.** A 1 px `rule` line down the data layer's left edge, its full height. At each tick value: a 4 px tick in `rule` to the left of the axis, a 1 px `edge` grid line across the data layer's full width (fainter than the baseline on purpose), and the label, 12/16 weight 500 `ink-2`, `tabular-nums`, right-aligned in the column's first 32 px (8 px from the axis), centred on its tick. Bare numbers, no "kg" (O313). In lb the ticks are chosen from the lb values with the same steps; the geometry stays in kg (O696). A label of five characters ("125.5", 35.7 px) reaches 4 px past the column's left edge; a pane that clips its content leaves that room.
- **Tick values.** Steps, smallest first: 0.1, 0.2, 0.5, 1, 2, 5, 10, 20 kg. A step is skipped when its ticks would sit under 18 px apart (`step / span × .84 × H`, `H` the data layer's height). The ticks are the step's multiples between 8 px from the top and 8 px from the bottom; the first step giving 2 to 4 of them is used. One decimal under a 1 kg step, none from 1 kg up. When no step fits (data layers under about 40 px), two labels: the lowest and the highest weight, one decimal.
- **x axis.** Weigh-ins stay one step apart (`x = i / (n - 1) × 100`, not by time; O313). Each weigh-in gets a 4 px tick in `rule` hanging from the baseline, and a date label 6 px under the baseline, centred on its `x`, 12/16 weight 500 `ink-2`, `tabular-nums`, no wrap ("4 Nov"; the year added when it is not the current year, "4 Nov 2025"; the last date is a date, never "Today"). The first label may reach into the label column and the last past the plot's right edge.
- **Which dates show** (O313). Of two weigh-ins in a row on one date only the later is labelled (both keep their ticks). Then the most labels whose neighbours are at least 6 px apart, spread evenly from the first to the last (label `k` of `c` is the `round(k × (m - 1) / (c - 1))`th of the `m` dates). The first and the last date always show, even on a plot too narrow for both, so the 6 px rule applies to the dates between them. Every weigh-in keeps its tick.
- **Draw-in.** Only the data layer is clipped and drawn in (web) or stroked in and faded (native). The axes, grid, ticks and labels do not animate: they show at rest with the card, and the line draws into them. Reduced motion is unchanged.
- **Native.** The same parts and numbers, drawn with react-native-svg and `Text`; the date labels are measured with `onLayout` before the thinning picks them.

**One chart everywhere, with settings (ruled, O521).** The owner's words, 2026-12-23: "make sure that the graphs, wherever they are shown, I think I fixed that already in the client detail page where there is a graph that needs to have X and Y axis. So that needs to be consistent. I'm really hoping that you're using or reusing the same components and not creating new components for every graph instance." So every weight graph is this one part (`GdWeighInChart` in `packages/ui/src/glass-deck/`), with its x and y axis, and a screen only passes settings: the weigh-ins with their dates, the plot height, the colour kind, a caption, and the client page's time model or a planned pace line where it needs one. No screen draws its own graph. The client page's chart is the reference. Where each graph stands today:

| Where                                         | Component in code                                                                    | X axis                       | Y axis | Follows the rule                                                    |
| --------------------------------------------- | ------------------------------------------------------------------------------------ | ---------------------------- | ------ | ------------------------------------------------------------------- |
| Client page, Overview figure                  | `GdWeighInChart` (`client-page/client-page-figure.tsx`)                              | yes                          | yes    | The reference                                                       |
| Client page, Progress                         | `GdWeighInChart` with the time model (`client-page/client-page-progress-figure.tsx`) | yes, in time                 | yes    | Yes                                                                 |
| Today's card                                  | `GdWeighInChart` (`today-deck/today-card-front.tsx`)                                 | yes                          | yes    | Yes                                                                 |
| Clients card (approved file)                  | not in code: the built card shows no chart                                           | yes in the doc (O313)        | yes    | When built, this part                                               |
| Check-in, the mini trend (9.49)               | `GdWeighInChart` (`check-in-deck/check-in-summary.tsx`)                              | yes                          | yes    | Yes                                                                 |
| Plan, the version panel's weight plot         | `GdWeighInChart`, 140 tall (O528), with the planned pace line (Plan doc 5.11.1)      | yes                          | yes    | Yes                                                                 |
| Sign-in, the card behind the form (auth file) | none: a drawing of Today's card                                                      | as Today's file, before O313 | no     | Decoration, not data; when it is redrawn it shows the card as built |
| Older screens still in code, not Glass Deck   | `WeightChart` (`packages/ui`), `ClientJourneyMap`, `MacroDonut`, `ProgressRing`      | mixed                        | mixed  | Replaced with their screens; not restyled                           |

Not weight graphs, and not this part: the pace bars (9.48), Plan's adherence bars, the macro and meal-share bars (Tools 5.3), the Progress weave. In a panel or pane that clips its content (the version panel, the check-in's summary pane) the last date label ends at the plot's right edge in place of being centred on it, so it is never cut; a setting of the part (proposed default, drawn in `../early-progress/prototype.html`). A planned pace line is one setting of this part (a dashed `ink-2` line, 1.25, dash `4 5`, from the first weigh-in along the planned weekly change), used by the check-in and the version panel.

**Draw-in.** The plot is revealed left to right: `clip-path` from `inset(-12px 100% -12px -12px)` to `inset(-12px)` over 520 ms on `out` (`cubic-bezier(.16,1,.3,1)`), starting 120 ms after (both times the slow-motion factor `k`). The −12 px keeps the end dot's halo inside the clip. Under reduced motion there is no draw-in: the clip is removed and the chart shows at once. React Native (designers' notes): animate the line's `strokeDashoffset` (react-native-svg through `useAnimatedProps`) with `withDelay(120, withTiming(0, {duration: 520, easing: Easing.bezier(.16, 1, .3, 1)}))`, and fade or clip the area and the dot with it. The values for the area and the dot on native (an animated clip width, or a timed fade) are not specified in the prototype (open point 30).

**No data: too few weigh-ins for a trend.** The owner asked for it ("need to have a state for when there is no or insufficient check-ins to show on a graph") and picked "Short plot area with a note (Recommended)". The same plot slot, shorter:

- Plot box: height 72, margin `8px 0 0 0` (no 4 px on the right), no clip and no draw-in; `display: flex`, its note centred both ways.
- A dashed line where the trend will be: across the full width at mid-height (`top: 50%`), `border-top: 1px dashed ink-2` at opacity .45. The dash and gap lengths are the browser's (CSS gives none); in px for native they are not specified in the prototype (open point 30).
- A note pill on the line: padding `2px 12px`, radius 10, `field` fill with `inset 0 0 0 1px edge`, 13/20 weight 400 `ink-2`, centred text. Measured 144 × 24 for "One weigh-in so far".
- Words: "No weigh-ins yet" with none; "One weigh-in so far" with one. (The owner's option read longer; the main session shortened it because it wrapped, and the file is the truth.)
- With one weigh-in, its dot (the end dot above, same 8 px, halo and `--c`) sits at the start of the line: `left: 0; right: auto; top: 50%; margin-left: -4px` (centred on the line's left end; measured at x −4 from the plot's left edge).
- Caption above it: "Weigh-ins" on the left, nothing on the right.
- The block carries no `role="img"` name; the note's words are read as text.

**The rule:** the no-data state applies on Today's card too, whenever the client has fewer than two weigh-ins. Today's prototype has no client without weigh-ins. **Ruled (O200):** on Today's card the no-data plot fills the space the chart would take (never under 72 px), the dashed line across its middle and the note pill centred on it; the last note stays at the bottom of the card (proposed default, O200; no approved file draws it). Clients keeps its 72 px strip.

**What counts as "too few".** The Clients file draws the trend when the client has a weight and a change since the goal began (a stand-in for "two or more weigh-ins"), one weigh-in when it has a weight and no change, and none when it has no weight. In the product the test is the length of the weigh-in series: 0, 1, or 2 and more. A series of 2 to 7 weigh-ins is spaced by the same formula (`x = i / (n - 1)`), but neither file draws one. **Ruled (O200):** the caption counts what is drawn, "Last 2 weigh-ins" to "Last 7 weigh-ins", and "Last 8 weigh-ins" from eight on; the accessible name uses the same number (proposed default, O200; no approved file draws it).

**Since O402 and O403 (2026-12-18): Journey is Progress.** The client page has no Journey section any more. What the next paragraph and its list say of Journey now describes the Progress section's chart, with the changes the client page doc lists (its 5.8): the kg axis of O313, a mark per check-in, a hairline at today, the weave under the plot, 48 line points, its own captions and the mark for the check-in in hand; no quarter marks. Overview's chart is unchanged. Where the two disagree, the client page doc wins. Progress's new parts (the weave, the record row that opens, the pinned figure block) are written in the client page doc and move here when the owner gives v2 his final word.

**On the client page (O206): a time axis, the goal line, a range control and the path ahead.** Not built yet: client page part 1 (pull request 410) draws the shared chart with its axes (O313) at the page's heights and the shared 12/16 caption; the extensions below come with a later part. The same part, extended, not forked: the layers, the end dot, the no-data state and the draw-in above all hold. Source: `.r-fig`, `.plot`, `.gl`, `.rng`, `.xl`, `.lg`, `model()`, `paint()` and `show()` in [`../client-page/prototype.html`](../client-page/prototype.html). What changes:

- **Time, not index.** `x = (day - t0) / (t1 - t0) × 100`, where `t0` and `t1` are the first and last drawn weigh-in's days (Journey: the goal's start day and the later of the planned end, the projected end and 7 days on). `y` keeps the formula above (`span = max(hi - lo, .8)`, 8% kept above and below). The line is drawn as 32 points resampled evenly in time between the first and last weigh-in (linear between neighbours), so it can be tweened point for point (10.11). The end dot sits at the last weigh-in's `x` (not pinned to the right edge: `.pt{right:auto; margin-left:-4px}` with `left` in %).
- **Area and baseline on this page.** The client page file draws the Clients values (area `color-mix(in srgb, ink 7%, transparent)`, baseline `edge`); the O200 ruling above (Today's gradient area and `rule` baseline on every screen) applies here too. The difference is recorded, not settled anew.
- **Plot height.** Overview 132 phone, 200 at 1024 and up; Journey 176 phone, 264 at 1024 and up. A change of height moves over `t-lay` (the layout spring's 492 ms, computed) on its `linear()` curve. The few state stays 72.
- **Goal line** (`.gl`): absolutely placed across the plot (`left: 0; right: 0; height: 0`) at the target's `y` in %, `border-top: 1px dashed` of `ink-2` mixed 60% with transparent, no pointer events. Its label, "Goal {X.X} kg", 12/16 weight 500 `ink-2` at full strength, no wrap, sits on the line's left end, 3 px above it (`bottom: 3px`); when the line is in the top 22% of the plot (`y < 22`) the label goes 3 px below it (`top: 3px`). Dash and gap lengths are the browser's (open point 30). **When it shows:** on Overview only when the target lies within 1.2 × the data's span of the data (`lo - 1.2 × span ≤ target ≤ hi + 1.2 × span`, then `lo` and `hi` stretch to include it); further off it is not drawn, because it would flatten the trend, and the pace sentence still says it (owner, O207 item 9). On Journey always. No goal, no line.
- **Range control** (`.rng`): a segmented control (9.1) in the caption row, at the right, on a `field` track with `inset 0 0 0 1px rule`: padding 2, radius 12, margin `-4px 0` (so it sits in the 20 px caption line), thumb and buttons radius 10, buttons `min-height: 24px`, padding `0 10px`, 12 px, with a transparent `::after` overhang of 10 px above and below (44 px to touch). Three options: **Recent** (the last 8 weigh-ins), **Goal** (since the goal's start day; left out without a goal), **All**. Hidden when the client has fewer than 3 weigh-ins and on Journey. Measured 143.4 × 28 (buttons 60.4, 45.3, 33.7 × 24) at every width. The group is named "Range of the chart"; a press announces the caption ("Last 8 weigh-ins.").
- **Caption** (left of the caption row): a rolling label (10.4), 13/20 `ink-2` as the Clients caption: "Last N weigh-ins" (N up to 8), "Since the goal began", "All weigh-ins", and on Journey "The path to the goal". On this page the caption is 13/20 weight 400 (`.plotcap`), the Clients file's value; O200 ruled Today's 12/16 500 caption for the shared chart, and this file was drawn after it. Recorded, not settled (open point 34).
- **Time labels** (`.xl`) under the plot: 6 px below it, 16 tall, margin-right 4, 12/16 weight 500 `ink-2`, no wrap. Overview: the first drawn weigh-in's date at the left ("21 Sep", year added when not this year) and the last at the right ("Today" when it is today). Journey: the goal's start date at the left, the end date at the right, and "Today" centred on today's `x` only when today falls between 20% and 58% of the width (`translateX(-50%)`).
- **The path ahead (Journey only, and only with a non-zero weekly pace):** the **planned path** (`.ex`), a straight line from the goal's start (start day, start weight) to the planned end (`start day + |target - start| / |weekly| × 7` days, the target), stroke 1 `ink-2`, `stroke-dasharray: 2 4`; the **path from here** (`.pj`), from the last weigh-in to the projected date at the target, stroke 1.5 `ink`, `stroke-dasharray: 5 5` (left out with one weigh-in); **three quarter marks** (`.ms`), 6 px round `ink-2` dots centred on the planned path at 25%, 50% and 75%; the **goal dot**, 8 px hollow (`inset 0 0 0 2px ink`, no fill) at the planned end. Strokes do not scale (`vector-effect: non-scaling-stroke`). On Overview these layers stay in the plot at opacity 0, collapsed onto the end dot, so a change of section tweens them out of and back into it.
- **Legend** (`.lg`, Journey only): a wrapping row 10 below the time labels, gap `4px 16px`, 12/16 weight 500 `ink-2`; each item a sample 18 px wide (`height: 0`, a top border) then its word, gap 6: "Weigh-ins" (1.5 solid `ink`), "From here" (1.5 dashed `ink`), "Planned" (1 dotted `ink-2`). Only what is drawn: the first two are left out under 2 weigh-ins.
- **Pace sentence** (`.pace`) under the chart: 12 below, 16/24 `ink`, figures 650, `text-wrap: pretty`. The words are the client page's (client page doc, section 5.5).
- **Accessible name** (`role="img"` on the plot): Overview "{N} weigh-ins from {first date} to {last date}: {first} kg to {last} kg, lowest {X} kg, highest {Y} kg. The goal is {Z} kg." (the last sentence only with a goal; "lb" for a coach who chose pounds, O696); Journey "Weight from {start} on {date} to {latest} now, and the path to the goal of {target}, about {date}." (Weights to one decimal with "kg".)
- **Draw-in** on first show only, 520 ms on `out` after `--pd` (240 ms after the section's start on this page); afterwards changes tween (10.11) and the plot is marked drawn.

### 9.19 The scrubber

Introduced by Clients. A hairline at the edge of a long list while it moves; under the thumb it names where you are. Source: `.scrub` and its script.

| Part   | Value                                                                                                                                                                                                                                                                                                                                                                                                                            |
| ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Strip  | `position: absolute; z-index: 6`, 28 wide, `right: -8px` (8 px past the list column's right edge, into the gutter). Phone: `top: 104px; bottom: safe-b + 92px` (from under the pinned plate to above the dock). Desktop: `top: 108px; bottom: 16px`. Measured 354, 116, 28 × 636 at 390x844 and 480, 132, 28 × 852 at 1440x1000. `touch-action: none`; cursor `grab`, `grabbing` while dragged. Hidden from assistive technology |
| Thumb  | `right: 3px`, 4 × 44, radius 3, `ink-2` at opacity .8. Dragged: 6 wide, opacity 1, `lens` colour. Width, opacity and colour over 140 ms (`t-fade`, default `ease`)                                                                                                                                                                                                                                                               |
| Bubble | Near glass `g3` (blur 40, saturate 1.7, light edge), `right: 20px; top: 4px` beside the thumb, height 36, padding `0 14px`, radius 18, 650 14/17 `f-ui`, no wrap, `transform-origin: 100% 50%`. Hidden (opacity 0, `scale: .8`) until dragged; then opacity 1 over 140 ms and scale 1 over 390 ms on the control spring curve. Measured 85.3 × 36 for "On track"                                                                 |

**In a contained tray (Clients from 1024, O290).** Where the tray scrolls in a box of its own, the strip belongs to that box: the box less 16 at each end, the 16 the strip keeps under the plate and above the bottom. On Clients at 1440x1000 that is 480, 248, 28 × 712 (computed, `clientsScrubStrip`). The thumb, drag, jump, show and hide and the bubble are as above, over the box's own scroll range; the strip's `top` and height are the screen's (`GdScrubber` takes an optional strip). The phone keeps the strip above.

**When it shows.** Only when the list is longer than 2.5 viewports (`rows × row height > 2.5 × the scroller's height`) and showing clients. Any scroll fades it in (opacity 240 ms) and it fades out 1400 ms after the last scroll, unless it is being dragged; after a drag it fades out 1400 ms after release.

**Place.** The track is the strip's height minus 52. The thumb's and the bubble's `translateY` are `scrollTop / (scrollHeight - clientHeight) × track`.

**Dragging.** Pointer down captures the pointer. Down on the thumb: the list follows, `scrollTop = start + dy / (strip height - 52) × (scrollHeight - clientHeight)`. Down anywhere else on the strip: the list jumps there first, `scrollTop = (y - strip top - 26) / (strip height - 52) × (scrollHeight - clientHeight)`, then follows. Pointer up or cancel ends the drag. The jump scrolls without animation, so far rows arrive as waiting rows (9.16) and fill when their page lands.

**The bubble's words.** The client at the row `floor((scrollTop - list top + 120) / row height)`: in the urgency order, that client's status word ("Red flag", "Overdue", "Off track", "Due", "New", "On track"); in name order, the first letter of the name, upper case.

Reduced motion: the thumb's and bubble's size and scale changes cut; opacity and colour fade over 120 ms. React Native (designer's notes): a Gesture Handler `Pan` on the strip driving `scrollToOffset({animated: false})`. It needs an API change to fetch a page that is not the next one (Clients doc 10).

### 9.20 The open-client move

Introduced by Clients for opening a client's page from a list; the client's page (S04) is the next screen and will own what the page holds. The plate in focus grows into the client's page and goes back to where it came from. Position and size move, never `scale`, so the glass, its blur and its radius never distort. Source: `fly()`, `open()`, `close()` in [`../clients/prototype.html`](../clients/prototype.html).

**The one object.** The client card (`.card2`, mid glass, radius 28) is the page. The move animates its four insets (`top`, `left`, `right`, `bottom`, measured against its stage) and its `border-radius`, from the start box to the end box, on the layout spring (492 ms, its `linear()` curve, section 10.1), `fill: both`. Both boxes are measured with transitions switched off, so a height still easing cannot give a wrong target.

| Moment | Phone (< 1024)                                                                                                                                                                                                                                                                                            | Desktop (≥ 1024)                                                                                                                                                                                                                                                                                               |
| ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Open   | From the tapped row's box, radius 20, to the page box (`inset: safe-t + 8px, 16px, safe-b + 92px`; measured 16, 8, 358 × 744 at 390x844), radius 28. The page's content is in the glass from the first frame: opacity 0 → 1 by 35% of the move, then 1 (`linear`, 492 ms), so no blank plate shows midway | From the card's resting box on the stage, radius 28, to the page box (`top` unchanged, `left: 0`, `right: max(0px, 100% - 900px)`, `bottom: 24px` of the stage; measured 532, 88, 876 × 888 at 1440x1000), radius 28. The content keeps its 440 px column, does not move and keeps opacity 1 (no fade on open) |
| Back   | From the page box to the row's box, radius 28 → 20. Content opacity 1 → 0 by 45%, then 0 (`linear`, 492 ms). The card's own opacity holds 1 to 75%, then fades to 0 by the end (`linear`), landing on the lens, which waits under the row for 492 + 700 ms and then lets go                               | From the page box back to the resting box, radius 28 → 28; the content and the card keep opacity 1 (no fade on back)                                                                                                                                                                                           |

**Around it.** On open the list column fades out (opacity 0 over 240 ms, no pointer events) and is made `inert`; the lens lets go. On back the column fades back in over 240 ms and is no longer inert. While the move runs, further opens and closes are ignored. After open, focus goes to the page's back button (without scrolling); after back, to the row that opened it (or, if that is gone, the selected client's row). Live region: "{name}. Client page, stand-in." on open (the prototype's stand-in page), "Back to clients." on back. As built on Clients (pull request 397, O270): the move lands on today's client page, which takes focus and says its own words, so the back-button focus and the stand-in words are not built; after back, the row is scrolled into view and then focused.

**As built since pull request 410 (O327, O329): no card.** Phone: the client page's own pane is the moving object: it runs from the tapped row's box (radius 20) to the page box (radius 28) and back, with the timings of the table above (content in by 35%, out by 45%, the pane held to 75% then faded); the list stays mounted, faded and inert under it. Desktop: no move: the pane fades in and out over 240 ms `linear` against "No client selected" (Clients 7.6). **Focus after open:** on Back, without scrolling, as soon as the page's data has arrived (on the phone that can be before the move ends); after an in-place switch on desktop focus stays in the list. After back: the row that was open, or the roster search when the list no longer holds it. Reduced motion: the page fades in and out over 120 ms, no move.

**Cuts.** Under reduced motion, open is the page fading in (opacity 0 → 1, 120 ms `linear`) and back is a cut with the 120 ms fades of section 10.6; on the phone the lens then shows under the row for 900 ms. On the phone, if the row is no longer in the page (scrolled far away), back is a cut. Switching the dock to another screen or crossing the 1024 px line closes the page at once, with no move. The open page is not kept in the page address, so a reload starts on the list.

React Native (designer's notes): one `Animated.View` above the list, its `top`, `left`, `width`, `height` and `borderRadius` driven by `withSpring({stiffness: 260, damping: 28})` from boxes taken with `measure()`; the content's opacity by `interpolate` on the same progress. Do not scale a `BlurView`.

**On the client page (O206)** the move is the same, with these differences (source: `fly()`, `open()`, `close()` in [`../client-page/prototype.html`](../client-page/prototype.html)): on desktop the roster column stays visible and usable while the page is open (it is not faded or made inert), and the page box's bottom hugs the content, `bottom: max(24px, 100% - top - ph)` with `ph` the content's height plus 12 (measured by script), so the pane is only as tall as it needs to be (as built, O329: the pane fills its area, 24 above the bottom, whatever its content; client page 3.2); on the phone the content keeps its final width while the glass flies, so nothing re-flows inside it; on desktop the card's figure travels from its place on the resting card to its place in the page (a `translate` on the layout spring) with its chart already drawn, and on back the resting card's body fades in from 30% of the move (`linear`). Live region on open: "{name}. {state}." The client page doc, section 7, gives the order.

### 9.21 The round header button

Introduced by the client page, from Clients' back seat (Clients doc 5.8). A 44 × 44 round button holding a 28 px round seat: `field` fill, `box-shadow: inset 0 1px 0 edge-lo, inset 0 0 0 1px edge`; a 16 px icon, stroke 2.2, in `ink`. Focus ring offset −6 px, round. It presses like every control (9.2). Used for the client page's back (`left`, chevron, 9.27 icons) and "More actions" (`dots`). In a row it is pulled 8 px out (`margin-left: -8px` on the leading one, `margin-right: -8px` on the trailing one) so the seat's edge sits on the text line, 4 px between the back button and the words after it. Clients draws its back seat with `ink-2` and an `x`; the client page draws it in `ink` with a chevron. Both are in their files.

React Native: a `Pressable` 44 × 44 with a 28 px `View` seat; the inset edge as a 1 px border plus a 1 px top highlight.

### 9.22 The pinned bar

Introduced by the client page. The card's strip, kept at the top of a scrolling pane, with the way back and the menu, and a sections row pinned under it. It stays; the name scrolls beneath it and returns inside it. Source: `.strip`, `.secw`, `.stuck`, `onScroll()`.

| Part             | Phone                                                                                                                                                   | Desktop (≥ 1024)                                            |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| Strip            | `position: sticky; top: 0; z-index: 6`, 44 tall, flex, items centred, bleeds over the pane's 12 px padding (`margin: 0 -12px`), padding `0 16px`, 14/20 | padding `0 24px`                                            |
| Strip contents   | the back button (9.21), the state slot (`flex: 1`, `min-width: 0`, full height), the More button (9.21)                                                 | the same                                                    |
| Sections row     | `position: sticky; top: 44px; z-index: 5`, margin `8px -12px 0`, padding `4px 12px 8px`, bottom corners radius 20 (`0 0 20px 20px`), holding 9.23       | margin-top 12, padding `4px 32px 12px`                      |
| Measured at rest | strip 16, 8, 358 × 44; sections row 16, 100, 358 × 52 (390x844, below a one-line name)                                                                  | strip 532, 88, 876 × 44; row 532, 192, 876 × 64 (1440x1000) |

**The state slot.** Two layers in the same box (`position: absolute; inset: 0`, flex, items centred, gap 8, no wrap), crossfading over 240 ms (`t-move`, default `ease`): the **state** (`kind`): a 16 px icon (stroke 2.2) and the state's words, 650, in the state's colour (`--c`: `flag`, `over`, `draft`, or `ink-2` for on track); the words roll (10.4) when the state changes and the icon bumps to 1.16 at 35% over 420 ms on the control spring curve (the token pop, 9.4); and the **peek**, hidden at rest (opacity 0, `aria-hidden`): the name, 16/20 display 650 `−.01em`, one line with an ellipsis, then the short state, 14/20 `ink-2`, not shrinking, gap 8. Today's kind and peek swap (Today doc 3.6), applied here.

**When it pins.** When the scroller's `scrollTop` is greater than the name's bottom edge minus 48 (`nm.offsetTop + nm.offsetHeight - 48`; computed 36 at 390x844 with a one-line name, 44 at 1440x1000), the page takes the stuck state:

- The strip and the sections row fill with `bar` (2.1) and blur at the mid level, `blur(22px) saturate(1.6)`. The fill moves over 240 ms (`background-color`); the blur is a cut.
- The sections row takes a shadow: `0 1px 0 edge, 0 16px 24px -20px lift-sh`, over 240 ms.
- The state fades out and the peek fades in (240 ms).

Below the threshold both are clear (no fill, no blur, no shadow). Under reduced motion the fills and the crossfade take 120 ms (10.6). It blurs only while pinned, so at rest the page glass is the only blur here. The bar is 86 to 88% opaque, so the solid fallback (section 4) can draw it as a flat fill of `bar`.

React Native: a `ScrollView` with the strip and the sections row as sticky headers (`stickyHeaderIndices`), the stuck state from the scroll offset on the UI thread (`useAnimatedScrollHandler`), the `BlurView` mounted only while stuck, and the two layers' opacity by `withTiming(240)`.

### 9.23 The section control inside a pane

Introduced by the client page. The segmented control (9.1) on the sheet's control track (Today's choice track: `field` fill, `inset 0 0 0 1px rule`), at the phone's quiet height (Today's phone filter bar). Source: `.secs`.

| Value             | Phone (< 1024)                                                                 | Desktop (≥ 1024)                                                            |
| ----------------- | ------------------------------------------------------------------------------ | --------------------------------------------------------------------------- |
| Track             | full width, padding 3, radius 17                                               | `inline-flex` (as wide as its labels), padding 4, radius 22                 |
| Thumb and buttons | radius 14                                                                      | radius 18                                                                   |
| Button            | `flex: 1 1 0` (equal widths), `min-height: 34px`, padding `0 6px`, 13 px       | `flex: none`, `min-height: 40px`, padding `0 18px`, 14 px                   |
| Touch overhang    | transparent `::after` 6 px above and below (46 px to touch)                    | 2 px above and below (44 px)                                                |
| Under 360 px      | padding `0 3px`, 12 px                                                         | n/a                                                                         |
| Measured          | track 28, 104, 334 × 40; buttons 82 × 34 each (390x844); 69.5 × 34 at 340 wide | track 564, 196, 346.6 × 48; buttons 99.4, 90.5, 64.3, 84.4 × 40 (1440x1000) |

Labels follow 9.1 (500 `ink-2`, 650 `ink` when pressed; `aria-pressed`). The group is named for the pane ("Sections of this client"). Keys 1 to N and Left and Right arrows move between them where the screen says so (client page doc 8.2). Motion: the thumb as 9.1. React Native: as 9.1.

### 9.24 The next-steps stack

Introduced by the client page. What waits for the coach, most urgent first, as one raised plate with one sentence and one action; whatever else waits stands behind it, the way Today's stack does, and never shows as more buttons. Source: `.r-step`, `.steps`, `.step`, `.stamp`, `.sweep`, `.calm`, `renderSteps()`, `complete()`.

- **Region** (`.r-step`): padding-top 8, its own stacking context (`isolation: isolate`) so the plates stay under the pinned bar.
- **Stack** (`.steps`): a one-cell grid; padding-top `10px × min(2, steps - 1)` (0, 10 or 20) so the plates behind show their top edges; padding-bottom 12.
- **Plate** (`.step`): the lens's milk glass exactly (9.16): `background: thumb`; `box-shadow: inset 0 1px 0 edge-lo, inset 0 0 0 1px edge, 0 10px 24px -14px lift-sh`; radius 20; padding 16; flex column; clips its content; no blur. The front plate is as tall as what it says; the plates behind take the front plate's box (`position: absolute; inset: 0`), so only their top edges show.
- **Depth** `d` (0 front): `transform: translateY(d × -10px) scale(1 - d × .055)`, origin top centre; opacity 1, .8 (d 1), .55 (d 2); d 3 and deeper are hidden (opacity 0, no pointer events). At most four plates exist. Plates behind are `inert` and `aria-hidden`, and their contents are hidden (opacity 0). z-index `10 - d`. Each plate is named "Step {n} of {N}".
- **Sentence** (`.s-t`): 16/24 `ink`, figures and the key phrase 650, at most 44 characters wide, `text-wrap: pretty`. Only `ink` is used on the plate (secondary ink fails on it in dark, as on the lens).
- **Action row** (`.s-row`): flex, gap 8, pushed to the plate's bottom (`margin-top: auto`), padding-top 12. One primary button (9.2), the full row's width (`flex: 1`), with the trailing `right` arrow; 46 tall, radius 14, 15 px on the phone; 56, 16, 16 px at 1024 and up. There is no Skip (the owner's ruling, O207 item 6): the order is the screen's derived order, fixed.
- **Measured** (390x844, two steps): stack 28, 160, 334 × 160; front plate 28, 170, 334 × 138 (a two-line sentence); the plate behind 37.2, 160, 315.6 × 141.8; action 44, 246, 302 × 46. At 1440x1000: front plate 544, 274, 492 × 124 (one line), action 560, 326, 460 × 56.
- **Done look** (when the step is completed): a **stamp**, a 56 px round `lens` disc with `shadow`, centred on the plate, holding a 28 px check (stroke 2.4, `on-lens`) drawn by `stroke-dasharray: 30`; at rest opacity 0 and `scale(.3)`. A **sweep**: a band 55% of the plate wide, full height, `linear-gradient(100deg, transparent, edge-hi 48%, transparent)`, at `translateX(-110%)`, opacity 0. The plate's contents drop to opacity .25. Their motion is in 10.11.
- **Nothing waits: the calm line** (`.calm`), no plate: flex, items centred, gap 12, padding `4px 12px 12px` (the inset is the screen's text inset: 12 on the phone, 20 at 1024 and up); a 40 px round far-glass disc (`g1`, no drop shadow, `inset 0 0 0 1px edge`) with a 20 px `check` centred in it (the owner's fix: the icon is centred in the disc, not 10 px high); then "Nothing is waiting" (16/20 weight 500 `ink`) over the next check-in line (14/20 `ink-2`, "Next check-in {date}", left out when there is no date). Measured 28, 160, 334 × 56 and the disc 40, 164 (390x844).

React Native: absolutely stacked `Animated.View`s with `translateY`, `scale` and `opacity` from their depth on `withTiming(440, Easing.bezier(.3, 1.4, .5, 1))` (the card spring, 10.1); no `BlurView`.

### 9.25 The menu

Introduced by the client page, for "More actions". One list of plain rows on near glass: a sheet on the phone, a drop from its button on desktop. Source: `.menu`, `.mi`, `menuOpen()`.

| Value    | Phone (< 1024)                                                                                                                                                                               | Desktop (≥ 1024)                                                                                                                                                       |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Surface  | near glass `g3` (section 4), the sheet's place (9.6): `left: 8px; right: 8px; bottom: safe-b + 8px`, max width 504 centred, max height `100% - safe-t - 32px`, scrolls; radius 32; padding 8 | near glass `g3`, width 280, radius 24, padding 8; `top` = the More button's bottom + 2; its right edge 8 px in from the button's right edge (on the seat's right edge) |
| Waits at | `translateY(56px)`, opacity 0, hidden                                                                                                                                                        | `scale(.94)` from its top right corner (`transform-origin: 100% 0`), opacity 0, hidden                                                                                 |
| In / out | the sheet's (9.6): in 400 ms `out`, opacity 240 ms; out 180 ms `cubic-bezier(.5,0,.9,.4)`                                                                                                    | the same timings                                                                                                                                                       |
| Scrim    | `scrim`, as the sheet                                                                                                                                                                        | present for the outside click but not tinted (opacity 0)                                                                                                               |
| Row      | flex, items centred, gap 12, full width, `min-height: 48px`, padding `6px 16px`, radius 24, 16/20 weight 500, left-aligned; a 20 px icon (stroke 1.75)                                       | `min-height: 44px`, radius 16                                                                                                                                          |
| Measured | 8 rows: menu 8, 436, 374 × 400; rows 358 × 48 from y 444; icon 16 px in from the row (x 32) (390x844)                                                                                        | menu 1104, 134, 280 × 372; rows 264 × 44 (48 with a small line) (1440x1000)                                                                                            |

- **A row's small line** (`small`): under the words, 12/16 weight 400 `ink-2` ("Opens outside GymOS", "Ready once the intake is signed").
- **A row that cannot run** (`aria-disabled="true"`): words in `ink-2`, default cursor, its reason in the small line; never hidden, never pressed.
- **Hover** (pointer devices): an enabled row fills with `hover`.
- Focus ring offset −2 px. While open the screen behind is `inert`; focus goes to the first row 60 ms after opening; Up and Down move through the rows (wrapping); Escape or a click on the scrim closes it and returns focus to the More button; choosing a row closes it and runs the row. `role="menu"` named "More actions"; rows `role="menuitem"`; the button carries `aria-haspopup="menu"` and `aria-expanded`.

React Native: on the phone the sheet (9.6) holding the rows; on desktop an absolutely placed `Animated.View` measured from the button. The client page's rows are listed in its doc (5.9).

**On Account** (the photo menu, Account doc 5.6). The same rows, the menu named "Your photo" and opened by the photo button (9.30). On desktop it drops from the photo instead of the More button: its left edge on the photo button's left edge, `top` = the button's bottom + 6, growing from its top left corner (`transform-origin: 0 0`, from `scale(.94)`). A row that cannot run says why in its small line ("In the iPhone and Android apps.", "You are offline."). Focus goes to the first row that can run, or to the first row if none can; Tab also moves through the rows. Measured (Account): two rows, 8, 724, 374 × 112 at 390x844; 176, 186, 280 × 108 at 1440x1000.

### 9.26 The rich text field, and the note body

Introduced by the client page for a coach's note (O206: "The note should be richtext input"). Its look is the bordered field box of the sheet (9.6), with the label outside, not the field well of 9.11; see open point 35. Only bold, italic, a bulleted list and a numbered list exist; a paste is plain text. Source: `.nf`, `.fl`, `.rt`, `.rtb`, `.rtt`, `.ta`, `.fe`, `.nb`, `noteOpen()`, `clean()`.

| Part        | Value                                                                                                                                                                                                                                                                                                                                                      |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Field block | 20 below the sheet's hint                                                                                                                                                                                                                                                                                                                                  |
| Label       | 13/16 weight 500 `ink-2`, block, 6 above the box; the required asterisk (9.11's rule: `*`, `flag`, not italic, 2 px after the label here, hidden from assistive technology)                                                                                                                                                                                |
| Box         | radius 16, `field` fill, `inset 0 0 0 1px rule`, clips its content. Focus within: `inset 0 0 0 2px focus`. Error: `inset 0 0 0 1.5px flag`. The edge changes as a cut (no transition in the file)                                                                                                                                                          |
| Toolbar     | `role="toolbar"` named "Formatting", controlling the text area: flex, gap 4, padding 4, a 1 px `rule` line beneath (`inset 0 -1px 0 rule`). Measured 48 tall                                                                                                                                                                                               |
| Tool        | a button 44 × 40, radius 12, its glyph centred, `ink-2`; "B" 650, "I" italic in Georgia (serif), and the `ul` and `ol` icons at 20 px (stroke 1.75). Pressed (`aria-pressed="true"`, the format is on at the caret): `thumb` fill, `ink`, `inset 0 0 0 1px edge`. Hover (pointer devices): `ink`. Names "Bold", "Italic", "Bulleted list", "Numbered list" |
| Text area   | `contenteditable`, `role="textbox"`, `aria-multiline`, `aria-required`, labelled by the label, described by the error line; `min-height: 112px`, `max-height: 240px`, then it scrolls; padding `12px 16px`; 16/24 `ink`; no outline of its own; long words wrap anywhere; bold 650; lists indent 24 with plain discs and numbers                           |
| Error line  | under the box, 6 below, `min-height: 16px` (the space is always kept), 13/16 weight 500 `flag`, `role="alert"`                                                                                                                                                                                                                                             |
| Measured    | 390x844 sheet: label 32, 528, 326 × 16; box 32, 550, 326 × 160 (toolbar 48 + area 112); tools at x 36, 84, 132, 180; error line 32, 716, 16 tall. Typed past the cap, the area is 240 and scrolls (its content 336 in the test)                                                                                                                            |

**Behaviour.** The tools never take the caret (a press does not move focus); a press toggles the format at the caret and updates every tool's `aria-pressed`, which also follows the caret as it moves. Empty save (only white space counts as empty): the box takes the error edge, the line reads the screen's sentence, the area takes `aria-invalid="true"`, focus returns to it; typing clears all three. What is kept on save is cleaned to bold, italic, lists, list items and line breaks; everything else is dropped to its text.

**The note body** (`.nb`), wherever a note is shown: 14/20, 2 px below its date, long words wrap anywhere; bold 650; italic; lists indent 20 with plain discs and numbers; inside a timeline a list item has no timeline dot and no indent of its own. An older plain note is shown as its text.

React Native: the web can use `contenteditable` as the file does. On iPhone and Android a rich text editor may need a new package, which needs the owner's word when the page is built (client page doc, open points); not specified in the prototype.

### 9.27 Smaller page parts

Introduced by the client page, each a few values.

- **Well heading with an action** (`.well h3` plus `.lnk`): the well heading (14 px icon, 12/16 500 `ink-2`, gap 6, min-height 20, 4 below) with a small button at its right (`margin-left: auto`; a button since 2026-12-24, B17, it was plain text): inline flex, `min-height: 28px`, padding `0 12px`, radius 10, `field` fill, `inset 0 0 0 1px rule`, 13/20 weight 500 `ink`, its edge on the values' edge; the row is 8 above the values; a transparent overhang of 8 px on every side (44 to touch); focus ring offset +3 px. Words "Edit" or "Add". A heading with an action is 28 tall (measured).
- **Wells on this page** keep the shared recipe (section 4) with padding `12px 16px` on the phone and 16 at 1024 and up; a list well (`.flat`) is `4px 16px` everywhere.
- **Tag chips in a well**: the raised chip (section 4) without its dot (`padding: 0 10px`), in a wrapping row, gap 6, padding `4px 0 6px`; a group label above it, 12/16 weight 500 `ink-2`, 6 above; a severe allergy group label is `flag` with a 14 px `alert` icon (stroke 2.2), gap 6. An empty well says so in one line, 14/20 `ink-2`, padding `6px 0` ("No restrictions recorded.", "No notes yet.").
- **The dated rail** (Today's "Earlier notes" rail, Today doc 3.7), with two additions: a point not yet reached is hollow (fill `base`, `inset 0 0 0 1.5px ink-2`), and today is an 11 px `lens` dot with a 3 px ring of `lens` at 18% (`left: -2px; top: 3px`). Rows: date 12/16 500 `ink-2`, the line 14/20 2 below (lead words 650, a second line `ink-2`), padding-left 20, the 7 px `ink-2` dot at `top: 5px`. Two values differ from Today's file, both recorded: the gap between rows is 10 here (8 on Today), and the 1 px rail at `left: 3px` is solid `rule` from 12 below the top to 8 above the bottom here (Today: from 12 down to the bottom, fading out at 70%).
- **The in-flow empty note** (`.mt`): the empty note (9.7) placed in the flow instead of covering an area: padding `32px 16px 24px`, its line at most 32 characters wide. The disc, title, line and `btn2` are 9.7's.
- **The macro bar** (`.mbar`): a row 8 tall, radius 4, clipped, gap 2, its parts sized by their share of the energy, filled with `ink` mixed with transparent at 85%, 45% and 20%; `role="img"` with its shares in words. Its key (`.mac`): a wrapping row 10 below, gap `4px 16px`, 14/20 `ink-2`, each item an 8 px swatch (radius 2, the same mix) then the amount (500 `ink`) and the word, gap 6; the last item without a swatch.
- **The history row** (`.hb`), one per check-in, in a list well, each a button: `min-height: 60px`, padding `8px 0`, a two-column grid (`minmax(0, 1fr) auto`, column gap 12), 14/20, left-aligned, radius 10, a 1 px `rule` above every row but the first; line one the date (500) and, at the right, the weight (500); line two across both columns the state and the adherence in words, `ink-2`, one line with an ellipsis, with a 14 px icon (stroke 2.2) where there is one; a flagged row is `flag` and an owed one `over`, both weight 500. Hover (pointer devices): the date is underlined (offset 3 px). Focus ring offset +2 px. The client page file sets tabular figures on the weight; O200 ruled normal figures everywhere (section 5). Measured 60 tall plus the 1 px rule (rows every 61 px). Since O402 this is the Progress record's row (client page doc 5.10): the same row with a third 20 px column for a chevron and the change at the right of line two.
- **The page quiet button** (the sheet's Cancel recipe, 9.2): `field` fill, `inset 0 0 0 1px rule`; on this page 44 tall full width ("Add note", margin `8px 0 4px`, radius 14, 15 px, a 16 px `plus`) or 46 tall ("Log weigh-in", padding `0 20px`, radius 14, 15 px, a 20 px `scale` icon).

**Icons this page added**: nine new symbols, and two names the page reuses with different shapes (`left`, `plus`), both stated. The same rules as section 8; sizes on this page: 20 px (stroke 1.75) in menu rows and rich text tools and "Log weigh-in"; 16 px stroke 2.2 in the round header button, the state slot, the safety line and the plan warning; 16 px stroke 1.75 for `plus` in "Add note"; 14 px stroke 2.2 in well headings, tag group labels and history rows.

| Symbol   | From        | Shapes                                                                                                                                                                                                                                                       |
| -------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `left`   | Client page | `<path d="M14.500 5.500L8 12l6.500 6.500"/>` (a chevron; auth's `left` is an arrow)                                                                                                                                                                          |
| `plus`   | Client page | `<path d="M12 5.500v13M5.500 12h13"/>` (Clients' `plus` is `M12 5v14M5 12h14`)                                                                                                                                                                               |
| `dots`   | Client page | `<path d="M5.500 12h.01M12 12h.01M18.500 12h.01" stroke-width="3"/>` (three round dots: the stroke is 3 on the path itself)                                                                                                                                  |
| `phone`  | Client page | `<path d="M8.300 4.500H6.500a2 2 0 00-2 2.200c.600 6.700 6.100 12.200 12.800 12.800a2 2 0 002.200-2v-1.800a1 1 0 00-.700-.950l-3.200-1a1 1 0 00-1 .250l-1.300 1.300a9.500 9.500 0 01-4.600-4.600l1.300-1.300a1 1 0 00.250-1l-1-3.200a1 1 0 00-.950-.700z"/>` |
| `ul`     | Client page | `<path d="M9.500 7h10M9.500 12h10M9.500 17h10M5 7h.010M5 12h.010M5 17h.010"/>`                                                                                                                                                                               |
| `ol`     | Client page | `<path d="M10.500 7h9M10.500 12h9M10.500 17h9M4.500 5.500l1.250-.750V9M4.250 14.750c0-1.400 2.500-1.300 2.500.100 0 1-2.500 1.650-2.500 3.150h2.500"/>`                                                                                                      |
| `edit`   | Client page | `<path d="M4.500 19.500l1-4L16 5a2.100 2.100 0 013 3L8.500 18.500zM14.500 6.500l3 3"/>`                                                                                                                                                                      |
| `food`   | Client page | `<path d="M7 3.500v6.500a2.500 2.500 0 005 0V3.500M9.500 3.500v17M17 20.500v-7c-1.700-.500-2.500-2-2.500-4.500 0-3 1-5 2.500-5.500z"/>`                                                                                                                      |
| `dl`     | Client page | `<path d="M12 4.500v11M7 11l5 5 5-5M5 19.500h14"/>`                                                                                                                                                                                                          |
| `target` | Client page | `<circle cx="12" cy="12" r="8.500"/><circle cx="12" cy="12" r="4"/><path d="M12 12h.01" stroke-width="2.6"/>`                                                                                                                                                |
| `path`   | Client page | `<path d="M4 18c3 0 4-3 6-6s3-6 6-6h4M16.500 3l3.500 3-3.500 3"/>`                                                                                                                                                                                           |

Plan adds one more, `trend`, drawn `<path d="M4 19.500h16.500M5 15l4.500-5 3.500 3 6-7.500M15 5.500h4v4"/>` (the Versions well, plan design 5.6).

Which `left` and which `plus` the build keeps as the one shared symbol is not specified in the prototypes (open point 36).

### 9.28 The notice row, the unread mark and the swipe to mark read

Introduced by the Inbox. Source: `.row`, `.rb`, `.mk`, `.swb`, `.gl` and the swipe script in [`../inbox/prototype.html`](../inbox/prototype.html). A notice row is the list row of 9.16 in the list tray of 9.16 (Clients' version), with an action line, a time and an unread mark; its words per kind are the Inbox doc's (5.5).

**The row.** One `button` filling the row, as 9.16, with these differences:

| Value       | Phone (< 1024)                                                                                                                                                                    | Desktop (≥ 1024)                                                                                            |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Height      | as tall as its text: `min-height: 68px`; measured 92 with one status line, 20 more per extra line                                                                                 | 56 (measured), 20 more per extra status line                                                                |
| Padding     | `14px 16px 14px 12px`                                                                                                                                                             | `8px 16px 8px 12px`                                                                                         |
| Grid        | columns `40px minmax(0,1fr) auto`, column gap 12; areas `"d n m" "d s s" "d g g"` (disc; name and time; status; action)                                                           | columns `40px minmax(0,1fr) auto 104px`; areas `"d n g m" "d s g m"` (disc; name over status; action; time) |
| Disc        | 40, far glass `g1`, no drop shadow, initials 650 14/1 display `.02em` `ink`, aligned to the top                                                                                   | the same, centred                                                                                           |
| Name        | 16/20, one line, ellipsis                                                                                                                                                         | the same                                                                                                    |
| Status line | flex, items at the start, gap 6: the 14 px icon (stroke 2.2, 3 px down) and the words, 14/20, **wrapping** (`overflow-wrap: anywhere`); `padding-right: 20px` (clear of the mark) | the same, no right padding                                                                                  |
| Action line | inline flex, gap 6, 14/20 500, the words then the 14 px `right` icon; `margin-top: 4px`; no wrap                                                                                  | `margin: 0 4px 0 12px`, centred                                                                             |
| Time        | 14/20 400 `ink-2`, no wrap, in the name's row at the right                                                                                                                        | 104 wide, right-aligned, `padding-right: 24px` (room for the mark), centred                                 |
| Press       | `scale(.98)`, under a finger after 70 ms (9.16)                                                                                                                                   | the same                                                                                                    |
| Hover       | none                                                                                                                                                                              | `hover` fill, a cut, width-bound (as 9.16)                                                                  |
| Lens        | under a pressed row, and for 4000 ms after an arrow key; its `height` follows the row's (390 ms, control spring curve)                                                            | none                                                                                                        |

Measured (Inbox file): phone row at 390 wide 24, 164, 342 × 92, disc 36, 178, name 88, 178, status 88, 198, action 88, 222, the time's right edge at 350; desktop row at 1440 152, 188, 664 × 56, disc 164, 196, name 216, 196, the time's box 696, 206, 104 × 20.

**Unread and read.** Unread: the name `ink-sky` at 650; the status line in the kind's colour (`flag`, or `over` for the overdue family, weight 500; the draft family keeps `ink-2` at 400); the action line `ink` 500; the dot shows. Read: the name `ink-2` at 500; the status and action lines `ink-2` (the flag and overdue families keep weight 500); the mark hidden. The change runs on colour and weight over 240 ms (default `ease`), each row's transitions delayed by its `--d` (0 for one row; `min(i, 15) × 28` ms for "mark all"). On the lens every text is `ink`, with 9.16's rule for a kind colour in dark.

**Group label.** A tray row 36 tall, padding `14px 12px 6px`, holding a heading 12/16 500 `ink-2`; `role="presentation"`; it moves in a re-flow like a row.

**Placing rows.** Rows differ in height, so each is placed at the sum of the heights above it (`translateY`), the tray's height is that sum plus 16 (moving over 240 ms on `out` after 70 ms), and a row keeps its element so a re-flow moves it. At most 50 rows exist, so all are in the page.

**Re-flow** (a filter change, a notice leaving or arriving): shared 10.9's order and values, except that **new rows wait 150 ms, not 70**, before they fade in (260 ms `OUT`, from opacity 0 and scale .96): these rows are tall, and at 70 a new one was read through the row still sliding out of its place (the Inbox designer). When the last rows leave, the tray fades out with them (opacity 160 ms `ease-out`), then takes height 0 and is not drawn; an empty note arrives 160 ms after the rows start to leave (10.9).

**The unread mark.** An 8 px round `lens` dot, centred in a 44 × 44 round button laid over the row's right end (`z-index: 1`, a sibling of the row's button, not inside it): phone `right: -2px; top: 22px` (centred on the status line), desktop centred on the row; its dot's right edge 16 in from the row (measured). The button marks the notice read. Inside it a 28 px seat (as 9.21, `field` with `inset 0 1px 0 edge-lo, inset 0 0 0 1px edge`) and a 16 px `check` (stroke 2.2) wait unseen: on hover (`(hover: hover)`) or keyboard focus the seat's fill and edge come in over 240 ms, the dot goes (opacity 240 ms, scale to .4 over 390 ms on the control spring curve) and the check comes (opacity 240 ms, scale .4 to 1 over 390 ms). A read row's mark is opacity 0, scale .4, no input (over 240 ms, after the row's `--d`). Offline: opacity .4, no input. Focus ring −6 px, round.

**Swipe to mark read.** On an unread row, under a finger or a pen (`pointerType` not `mouse`), leftward:

| Step           | Rule                                                                                                                                                                                                                                                                                                                                                |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Start          | not on the mark button, not offline, not loading. It is a vertical scroll, and gives up, if the finger moves more than 8 px up or down and more up or down than sideways first. It starts when the finger has moved more than 8 px left and at least 1.2 times as far sideways as up or down; the row's press is cancelled and the pointer captured |
| Follow         | with `d = min(0, dx + 8)` (an 8 px dead zone), the row moves by `d` while `d > -96`, then by `-96 + (d + 96) × .3` (a third as fast). The row fades out at the tray's edge while pulled (`mask: linear-gradient(90deg, transparent, #000 20px)`)                                                                                                    |
| The seat       | behind the row, on the tray: 28 round, 16 from the row's right, centred, `field` with the seat's edge, a 16 px `check` in `ink`; opacity `clamp(0, (x - 28) / 28, 1)` and scale `clamp(.6, .6 + (x - 28) / 70, 1)` with `x` the pull in px, so it shows from 28 and is whole at 56                                                                  |
| Armed          | at a pull of 72 px or more: the seat turns to `lens` with an `on-lens` check, no edge (fill and colour over 140 ms), and pops (scale 1.16 at 35% over 420 ms on the control spring curve, per segment). Back under 72 it disarms                                                                                                                    |
| Release        | the row returns to 0 over 440 ms on the card spring (`cubic-bezier(.3,1.4,.5,1)`), armed or not; armed on `pointerup` (not on cancel) the notice is marked read. A tap within 400 ms after a swipe is ignored                                                                                                                                       |
| Other ways     | the mark button, opening the notice, "Mark all read" (a drag is never the only way)                                                                                                                                                                                                                                                                 |
| Reduced motion | the row still follows the finger; its return is a cut; the seat's colour change fades over 120 ms; no pop                                                                                                                                                                                                                                           |

No velocity rule: only the distance commits. No haptic (10.7).

**Waiting row** (loading): 9.16's waiting row with a third bar for the action line: name bar 58% × 14 (3 above and below), status bar 36% × 12 (5 above, 3 below), action bar 28% × 12 (8 above, 4 below; desktop 96 × 12 in the action column, `margin: 0 4px 0 12px`); a waiting group label is a 48 × 12 bar (2 above and below). All `field`, radius 8, breathing (9.8); hidden from assistive technology.

React Native: rows in a `ScrollView` or an unwindowed `FlatList` (at most 50); the swipe a Gesture Handler `Pan` (`activeOffsetX(-8)`, `failOffsetY([-8, 8])`) driving a shared `translateX`, the return `withTiming(0, {duration: 440, easing: Easing.bezier(.3, 1.4, .5, 1)})`; the seat's opacity and scale interpolated from it; the edge fade a `MaskedView` or a gradient overlay. A weight change does not animate on native (Inbox doc, open point 7).

### 9.29 The note pill that folds open

**Its offline use is replaced (owner, 2026-12-25, O769).** No screen shows "Offline. Showing the last update." in a row of its own any more: no connection is said by the status toast (9.62), once, for the whole app. What follows stays for the one use left, the resumed note of New client (intake doc 5), and for nothing else.

- Look: inline flex, items centred, gap 6, padding `2px 12px 2px 8px`, radius 10, `field` with `inset 0 0 0 1px edge`, 13/20 `ink-2`; a 14 px icon, stroke 2.2. Long words wrap; the icon stays on the first row (O635).
- Motion: the row folds open (`grid-template-rows: 0fr` to `1fr`, its content clipped) on the layout spring (492 ms), opacity over 240 ms; it folds shut the same way and is hidden at the end. Reduced motion: a 120 ms fade, no fold.
- React Native: an animated height on the layout spring, measured from `onLayout`.
- What a screen switches off while there is no connection (Inbox: "Mark all read", the mark buttons and the swipe; Account: the unit choices) is that screen's own and does not change: 9.62, "While there is no connection".

### 9.30 The photo button

Introduced by Account, for the coach's own photo (the `users.avatar_key` column; clients still have no photos, 9.4). A round button showing the photo or the initials, a badge that says it can be changed, and a ring that fills while a new photo uploads. Source: `.avb`, `.av`, `.cam`, `.ring`.

| Part        | Value                                                                                                                                                                                                                                                                                                                                              |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Button      | 56 × 56, round; press 9.2; focus ring offset +3 px, round; `aria-haspopup="menu"` and `aria-expanded` when it opens the menu (9.25)                                                                                                                                                                                                                |
| Disc        | fills the button, round, clips its content; `field` fill, `inset 0 0 0 1px edge`; the initials (9.4's rule) 650 20/1 display, `.02em`                                                                                                                                                                                                              |
| Photo       | covers the disc (`object-fit: cover`); empty alt text, since it sits beside the name; opacity changes over 240 ms                                                                                                                                                                                                                                  |
| Badge       | 24 round at `right: -4px; bottom: -4px`, `lens` fill, a 14 px `camera` (stroke 2.2) in `on-lens`, no edge, no shadow; opacity over 240 ms, scale over 390 ms on the control spring curve. It differs from 9.4's badge (20 px, at the top right, a 12 px icon)                                                                                      |
| Upload ring | an SVG 66 × 66 at `inset: -5px` (5 px outside the disc), rotated −90°, view box `0 0 44 44`, circle `r = 21`, stroke 1.6 (computed 2.4 px drawn); a track in `arc` and an arc in `lens` with round caps, `pathLength = 100`, `stroke-dasharray: 100`, `stroke-dashoffset = 100 − 100 × done` (9.5's track and arc); opacity 0 at rest, over 240 ms |
| Measured    | Account, 390x844: button 40, 84; badge 76, 120, 24 × 24; ring 35, 79, 66 × 66                                                                                                                                                                                                                                                                      |

States: initials; a photo; uploading (the new photo at opacity .5, the ring shown, the badge at opacity 0 and scale .4, `aria-busy="true"`); loading (the initials and the badge hidden, no input). The button's name says what a press does, and its words are the screen's (Account doc 5.5). Motion: 10.13.

### 9.31 The position step

Introduced by Account. In the sheet (9.6): a round window on a chosen photo, which the coach moves until the face sits in it. No zoom. Source: `.crop`, `posOpen()`, `posPlace()`.

- Window: 200 × 200, round, clips, `well` fill, a 1 px `edge` ring drawn over the photo (`::after`); 20 below the hint, centred (`margin: 20px auto 0`); `touch-action: none`; cursor `grab`, `grabbing` while dragging. It is focusable (`tabindex="0"`), focus ring offset +3 px, and a `group` whose name says the arrow keys move the photo. Focus goes to it when the sheet opens.
- The photo is scaled so its shorter side is 200, starts centred, and is clamped so it always covers the window.
- Drag: a pointer down captures the pointer and the photo follows it 1 to 1. Keys: the arrow keys move it 8 px, 24 with Shift.
- Buttons side by side (9.6's row): Cancel and the primary.
- On the primary, the device draws the window's part of the photo into a 256 px square and makes a JPEG of it (quality .86 in Account's file); that is what is sent.
- Measured (Account, 390x844): window 95, 532 in a sheet 8, 416, 374 × 420.

### 9.32 The link row in a well

Introduced by Account (the "Security" well's "Change password", and "Meal naming instructions"). A full-width button inside a well that opens another screen or a sheet. Source: `.lr`.

- Flex, items centred, gap 12, `min-height: 52px`, padding `6px 8px`, radius 12, left-aligned; it reaches 8 px past the well's text on each side (`margin: 0 -8px; width: calc(100% + 16px)`).
- Its words 16/20 weight 500 `ink`; a small line under them, 12/16 `ink-2`; the `right` icon, 20 px (stroke 1.75), `ink-2`, at the end.
- Hover (pointer devices): `hover` fill. Press 9.2. Focus ring offset −2 px. `aria-haspopup="dialog"` when it opens a sheet.
- A page quiet button (9.27) right after it sits 8 below.
- Measured (Account): 36, 889, 318 × 52 at 390x844 (64 when the small line wraps); 164, 945, 640 × 52 at 1440x1000.

### 9.33 The desktop shell: the sidebar, the page header and the content's edges

**Ruled (O281, O282, O283, 2026-12-09/10).** The owner approved Today drawn in the sidebar-with-words shell as the desktop shell for the whole app: "Approve, apply app-wide" (O281, which completes O274 and supersedes the interim arrangements of O263 and O266). From 1024 px wide every screen stands in this shell. The header size is "48 px title, 16 px date (Recommended)" (O282), and a very wide window is "Leave open sky" (O283). Under 1024 px nothing changes: the phone and the tablet keep the five-item floating dock of 9.3 (a reading of the coordinator, not his words). The icon rail of 9.3's desktop column stays documented there only until the build pull request moves the built shell to this section (pull request 391 did, O301).

**Source.** The approved drawing, [`../today/desktop-shell/prototype.html`](../today/desktop-shell/prototype.html), wins wherever this section and the file disagree. It opens with its "proto" switches at Header "48/52" and Wide window "fill"; the ruled values are Header 48/52 and Wide window "leave sky" (O283), so set "Wide window" to "leave sky" before comparing anything wider than 1523 px. Its "proto" pill and glass tab move to the right edge on desktop; they are review tools and not the design (the same rule as the other prototypes). Values below are read from its CSS and script, or measured by the docs writer on 2026-12-10 in headless Chromium (Playwright, fonts loaded, after the entrance, `data-head="48"` and `data-wide="sky"`), or taken from the designer's notes and checks where stated. Where they gave the same figure, both agree.

**What the shell is made of.** The sidebar is the dock's own `nav` element (9.3), laid out as a column with words from 1024 px: one element, one thumb, the same five items in the same order (Today, Clients, Inbox, Tools, Account), the same names, the same Inbox count. Above it sits the brand. To its right, every screen's content starts at one left edge, 248 px from the window's left, and runs left to right; nothing is centred in the window.

#### The sidebar

| Value              | Desktop (≥ 1024)                                                                                                                                                                                                    |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Place              | `position: absolute; left: 16px; top: 16px; bottom: 16px`; measured 16, 16 at every size                                                                                                                            |
| Size               | 216 wide; the window's height minus 32 (measured 216 × 736 at 1024x768, 768 at 1280x800, 968 at 1440x1000, 728 at 1440x760, 1048 at 1920x1080)                                                                      |
| Glass              | The dock's: mid glass with the `g1` tint (9.3, 4), at the shipping values (4.2; measured `blur(5.5px) saturate(1.6)`, `shadow-near`, light edge)                                                                    |
| Radius / thumb     | 28 / 16                                                                                                                                                                                                             |
| Padding and gap    | Padding `84px 12px 12px`; gap 4; `flex-direction: column; justify-content: flex-start`                                                                                                                              |
| Item               | `flex: none`, a row, `justify-content: flex-start`, gap 12, `min-height: 48px`, padding `0 14px`, radius 16; measured 192 × 48                                                                                      |
| Item words         | 15 px `f-ui`, line height 18, weight 500 `ink-2`; the current item `ink` at 650 (9.1's rule); no wrap                                                                                                               |
| Item icon          | 22 px, stroke 1.75 (the dock icons, section 8), `currentColor`; its left edge at x 42, the same as the brand's                                                                                                      |
| Items' places      | Today, Clients, Inbox, Tools at 28, 100 / 152 / 204 / 256 (measured at every size)                                                                                                                                  |
| Account            | The last item, pushed to the foot (`margin-top: auto`): 12 above the sidebar's bottom edge, so its y is the window's height minus 76 (measured 692 at 1024x768, 724 at 1280x800, 924 at 1440x1000, 684 at 1440x760) |
| Current item thumb | 9.1's thumb, radius 16, on the current item: measured 28, 100, 192 × 48 with Today current; it moves over 390 ms on the control spring curve (9.1)                                                                  |
| z-index            | 20 (the dock's); the brand 21                                                                                                                                                                                       |

**The brand.** The word "GymOS", 750 20/24 `f-display`, −.03em (measured −0.6 px), `ink-sky`. `position: absolute; left: 42px; top: 44px` of the window (measured 42, 44, 70.8 × 24), so it sits 26 px inside the sidebar's left and 28 px under its top, over the 84 px top padding. Hidden from assistive technology (`aria-hidden="true"`); the `nav` is still named "Main". Shown only from 1024 px. In the markup it comes just before the `nav`. Whether it stays the word "GymOS" or shows the coach's gym name (`Me.orgName`, which the shipped F6 sidebar shows, F7.11) is not specified in the prototype (open point 43).

**The Inbox count in a row with words.** The look, words, motion and names of 9.3's count, unchanged; only its place moves. In the sidebar it leaves the icon and sits at the row's right end (`position: static; order: 3; margin-left: auto`): measured 188, 219, 18 × 18 for one digit, so its right edge is 14 px inside the item, level with the item's padding, and it is centred on the row (the row's y 204 plus 15). Above 99 it reads "99+" and grows to the left. At 0 there is no badge. Its wrapper around the icon is `display: contents` on desktop. On the phone it stays on the icon (9.3).

**Hover, press, focus.** As 9.1 and 9.2: on pointer devices a label and its icon turn `ink` over 140 ms `linear`; the press scales to .96 (9.2); the focus ring is 9.1's (2 px, offset −2 px), shown on `:focus-visible`. The designer measured the ring against the pixels inside it at 15.98:1 light and 11.14:1 dark on a sidebar item.

**Keyboard and reading order.** From 1024 px the `nav` is moved to the front of the markup (after the brand), so the order is the sidebar, then the page header, then the content. Under 1024 px it goes back to the end of the screen, as 9.3 has it. On each crossing of 1024 the script re-seats the one element and re-places the thumb; nothing sets `tabindex`. The selected item carries `aria-current="page"`; the Inbox item's name is 9.3's ("Inbox", "Inbox, {N} unread", "Inbox, more than 99 unread"). The page header holds no control.

**Entrance.** The sidebar and the brand each come in from `translateX(-24px)` and opacity 0 to rest, on the layout spring (10.1, 492 ms), 120 ms after the screen's entrance starts: one Web Animation each, carrying both `transform` and opacity, as the dock's entrance does (9.3). The designer's frame readings at slow motion: opacity 0, .52, .95, 1 and −24, −11.6, −1.1, 0 px. Reduced motion: an opacity fade over 120 ms `linear`, no delay, no move (10.6). Crossing 1024 while a screen is open plays no entrance. As built (pull request 391, O301): on web the one navigation is mounted once above every signed-in route, so it enters once per sign-in or hard load, with the shell, and never on a switch between screens; on such a switch only the thumb moves, sliding to the new item (9.1). No haptics (10.7 lists none for the shell).

**The 1024 switch.** Under 1024 px the dock is 9.3's phone dock: centred at the bottom, a row, 360 wide at most (measured 331.5, 692, 360 × 64 at 1023x768), with no brand. From 1024 px it is this sidebar. The switch follows the width only (section 11, "Width, not input"). When the width crosses 1024, in either direction: the element is re-seated in the markup (above), the thumb jumps to the current item without a transition and transitions return on the next frame (9.1), and the brand shows or hides. The designer checked 154 readings across 1024 and 1168, including drags in 3 px steps without waiting, in several states: the shell was right after each, and nothing scrolled sideways.

**Short windows.** The sidebar's height follows the window; the items keep their places and Account stays at the foot. Measured down to 1024x400 (Account at y 324, 20 px under Tools). Account meets Tools (4 px gap) when the window is 384 px tall (computed: Tools ends at 304; Account's y is the height minus 76). At 1024x360 Account stays 4 px under Tools (y 308) and the sidebar's content is 12 px taller than its box (measured: scroll height 340 against 328); what the sidebar does in a window that short (scroll, hide the brand, tighten) is not specified in the prototype (open point 44). Screens' own layouts under 640 px tall were not checked by the designer (open point 45).

#### The page header

Every screen's title and its line under it, at the content's left edge. Measured on Today; the same rule for every screen as it is re-laid (a reading of the coordinator: the other screens move to the sidebar in later passes).

| Part  | Rule                                                                                                                                                                                           | Measured                                     |
| ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| Title | 48/52 `f-display`, weight 650, −.03em (measured −1.44 px), `ink-sky`, no wrap                                                                                                                  | 248, 24; "Today" 164.7 × 52                  |
| Date  | 16/24 `f-ui`, weight 400, `ink-sky`, no wrap, directly under the title (no gap)                                                                                                                | 248, 76; "Saturday 5 December" 164.7 × 24    |
| Block | `padding: 0; min-height: 76px; align-items: flex-start`; the header's height is 76 (`--hh`). Not a pinned strip: Today scrolls only in short windows, so the Plan's 56 px strip does not apply | top at the page's 24 px top padding, 76 tall |

Approved before, for comparison: 32/36 over 14/20 (shared 5, "Screen title"; Today doc 2.2). Not taken: 40/44 over 14/20 (O282). The type table in section 5 keeps its rows until the build moves its pins; this section wins for the desktop title and date from O282. Whether a screen with no date line keeps the 76 px header block or closes up to the title's 52 is not specified in the prototype (open point 46). What sits on the header's right is the screen's own (Today: the week ring, Today doc 2.5).

#### The content's edges and gutters

- The page's padding from 1024 px: `24px 16px 24px 248px`. So content starts at x 248 (16 sidebar inset + 216 sidebar + 16 gutter) and stops 16 px from the window's right edge, or earlier under the wide-window rule. Measured 248 at 1024, 1100, 1168, 1280, 1440, 1920 and 2560 wide.
- Columns inside the content start at its left edge and run left to right (`justify-content: start`); none is centred in the window.
- The gutter between content columns is 16 px from 1024 to 1439 and 24 px from 1440 (measured 16 at 1024 to 1280, 24 at 1440 and up). Today's column widths per band are Today's own (Today doc 2.5).
- The content does not scroll sideways at any width (measured: the page's scroll width equals the window's at every size above).
- **One way a screen's column scrolls (owner, 2026-12-11, "One shared screen scroller").** Every Glass Deck web screen scrolls its column in the shared `GdScreenScroll` (`packages/app/src/glass-deck/gd-screen-scroll.tsx`), at every width: no scroll bar, `overscroll-behavior: contain`, content ending clear of the phone's dock (safe area + 96; 24 from 1024) or of a pinned action bar (safe area + 24; 16 from 1024), alone or above the dock (safe area + 108; 24 from 1024), a control that takes keyboard focus stopping above the phone's dock on the `dock` and `none` screens (`scroll-padding-bottom`, safe area + 84; 0 from 1024; WCAG 2.4.11, technique C43; not on Meal instructions, whose pinned bar sits above the dock), and square corners at all times, the `wide` scroller of 9.43 included, so nothing in a header is ever inside its clip. It never rounds its corners while glass pins at its top (owner, 2026-12-14, "Drop the pinned clip", replacing 2026-12-11's "Round only while pinned"): a style change on the scroller mid-scroll ends iOS momentum scrolling (B11). While the search plate (24) or Tools' results pane (28) is pinned, rows may show square in the small gaps beside its curved corners; this is accepted. Its content ends clear of the dock (`foot: dock`, the default), of a pinned bar (`bar`) or at its last row (`none`: the 404, and Today, which scrolls only in a window too short for its card, Today 3.6). A screen draws no scroller of its own (O314). Named exceptions, each with its own scroller: the Clients desktop tray and Today's rail tray (a rounded tray whose title row stays outside it, rows 8 in from its edges) and the client page's pane inside its rounded glass card.

#### The wide-window rule (O283, "Leave open sky")

On a very wide window the content does not stretch to the right edge. Each content column has a largest width, and once every column has reached it, whatever is left on the right is open sky: the sky backdrop (section 3), with no glass and no content. On Today the last column, the detail pane, stops at 400 px (`minmax(0, 400px)`); it reaches 400 at 1524 px wide, and from there the content ends at x 1508 (248 + 372 + 24 + 440 + 24 + 400). Measured: at 1920x1080 the right 412 px of the window are open sky; at 2560x1300, 1052 px. Not taken: the detail fills the rest of the width with its wells two across (the drawing's "fill" switch). The sidebar still runs the window's full height. Each screen's own largest widths are set when it is re-laid (open point 47).

#### What changes and what does not

- Changes from 1024 px: the dock becomes this sidebar; the brand shows; the content's left edge moves from the rail's 136 (120 under 1280) to 248; the page header grows to 48/52 over 16/24.
- Does not change: everything under 1024 px; the dock's five items, order, names, glass, count and press; the sky; the sheet (9.6).
- The built shell and the built Today change in a build pull request after this doc; Clients, Inbox, Account, the client page and Tools are re-laid for the sidebar in later passes (a reading of the coordinator). Until a screen is re-laid, its doc's desktop measurements describe the old rail layout. As built (pull request 391, O301): the shell and Today have moved to this section, and the Clients column starts at 248 under the same header. Tools, Account, the client page and `/clients/new` stand inside the sidebar shell unrestyled until each is rebuilt: each on a plain `bg.canvas` panel, from x 248 to the window's right edge from 1024, and under 1024 from the top to 84 px plus the bottom safe area above the bottom, so the dock floats on the sky below it. Their old top bar stays at the panel's top without its bell: the title and Close on a task screen under 744 px, the breadcrumbs and the search field from 744 px. As built since: the Clients stage and card stand beside the column (pull request 397), and the Inbox is rebuilt on web in the shell (pull request 398, Inbox doc 3.2); on native the Inbox is still the old screen. **On native (ruled, O409).** From 1024 px wide native does not switch to the sidebar: it keeps the phone layout and the floating dock at every width (the iPad sidebar shell is issue #535). A screen not yet rebuilt on native (the Inbox, Tools, Account, the client hub and the intake) keeps its native stack header and its large title, and its content stands on a plain `bg.canvas` panel that ends `84px` plus the bottom safe area above the bottom, so the dock floats on the sky below it, as on web; each drops its panel when it is rebuilt.
- Checked by the designer on the drawing: no sideways scroll, nothing outside the window, no clipped or wrapped label, no overlapping blocks, at 1024x768, 1280x800, 1440x1000, 1920x1080, 1440x760 and every 24 px from 1024 to 2000 at 800 tall; every control at least 44 × 44 (sidebar items 192 × 48).
- Contrast on real pixels at the shipping glass values (the designer's measurements, lowest reading per pair, light / dark): current item 15.38 / 9.16; other items 5.50 / 6.41; Inbox count 15.71 / 17.51; brand 15.02 / 12.13; title 12.26 / 10.56; date 12.00 / 10.23.

### 9.34 The results pane that pins, and its fold

Introduced by Tools (Tools doc 5.3). A mid-glass pane holding a calculator's result, which stays in view while its inputs are edited: on the phone it pins to the top of the scroller and takes the pinned bar's fill once the inputs pass beneath it (O285); on desktop it is a column on the right that stays in view. Source: `.res`, `.rbk`, `.stuck`, `.fold`, `onScroll()`.

| Part            | Phone (< 1024)                                                                                                                                      | Desktop (≥ 1024)                                |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| Pane            | mid glass `g2` (section 4), radius 28, padding `12px 8px 12px 20px` (left 16 under 360); `position: sticky; top: 0; z-index: 6`                     | padding 24; sticky, top 0; never takes the fill |
| Top row         | flex, items centred, gap 4: the hero (`flex: 1`, min-height 72, flex with gap 12), then the 44 px round "Show the working" button                   | the hero as a block, no button                  |
| Hero label      | 500 12/16 `ink-2`, flex, gap 6                                                                                                                      | the same                                        |
| Hero number     | 650 28/32 display, `−.02em`, wraps anywhere; its unit 500 14/20 `ink-2`, no wrap; under 360 the number 24/28                                        | 40/44                                           |
| Line under it   | 14/20 `ink-2`, min-height 20, flex, gap 6, `text-wrap: pretty`; a state line takes the state's colour (`--c`) at 500 with a 16 px icon (stroke 2.2) | margin-top 4                                    |
| Beside the hero | a list (`dl`), gap 4, right-aligned: a label 500 12/16 `ink-2` and a value 650 14/20 per row; hidden under 360; fades out while the fold is open    | none                                            |
| Measured        | Tools TDEE, 390x844: pane 16, 128, 358 × 97; hero 36, 141, 282 × 72; button 322, 155, 44 × 44                                                       | Tools TDEE, 1440x1000: pane 848, 180, 360 × 308 |

**The pinned fill.** A layer inside the pane (`position: absolute; inset: 1px`, the pane's radius) filled with `bar` (2.1), opacity 0 at rest. When the pane's scroller has moved past the content above the pane (Tools: `scrollTop` greater than the plate's bottom plus 12), the pane takes the stuck state: the layer to opacity 1 over 240 ms, and the shadow `0 1px 0 edge, 0 16px 24px -20px lift-sh` over 240 ms. Phone only; it never sticks in the error state. Unlike 9.22 nothing changes its blur: the pane is already mid glass.

**The fold** ("the working"). Under the top row, a fold that opens the lines behind the number: `display: grid; grid-template-rows: 0fr` to `1fr` on the layout spring (492 ms), opacity over 240 ms, hidden at the end of closing (`visibility` after 492 ms); its content clipped; padding-right 12 on the phone. Inside, the key-value rows of Account 5.11 (min-height 36, padding `8px 0`, 14/20, a `rule` line above every row but the first) with a `rule` line on top and 8 above (16 on desktop); a row's name may carry a small line (12/16) and its value does not wrap; a current row is `ink` at 650. On the phone the round button opens it: `ink-2`, the 20 px `down` icon, which turns 180° on the control spring (390 ms) when open; its name "Show the working" / "Hide the working", `aria-expanded`, `aria-controls` the fold. On desktop the fold is always open and the button is not drawn.

Reduced motion: the fill, the shadow and the fold's opacity over 120 ms, no fold movement, no turn (10.6). React Native: a sticky header (`stickyHeaderIndices`), the stuck state from the scroll offset on the UI thread, the fold an animated height on the layout spring from `onLayout`.

**Unpinned, on the check-in** (check-in doc 5.3). The check-in uses this pane for the client's last check-in without pinning on the phone (`position: relative`, so it scrolls away and never takes the pinned fill), with the same padding, hero, side list, round button and fold; on desktop it is the right column, sticky at the top, padding 24, the fold always open. Its round button is named "Show the trend, notes and targets" / "Hide the trend, notes and targets".

### 9.35 The labelled slider

Introduced by Tools for the activity level and the calorie target (Tools doc 5.6, 9.42). A rail with named stops and a knob, over an invisible native range input so the keyboard and screen readers get a real slider. Source: `.sl`, `.rail`, `.fill`, `.tks`, `.tk`, `.knob`, `setSl()`.

| Part        | Value                                                                                                                                                                                                                                   |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Box         | 44 tall, full width; `touch-action: pan-y` (a vertical drag scrolls the page)                                                                                                                                                           |
| Rail        | `left: 14px; right: 14px; top: 19px`; 6 tall, radius 3; the well's groove: `well` fill, the well shadow, plus `inset 0 0 0 1px rule` (the edge that keeps it visible in dark)                                                           |
| Filled part | inside the rail, radius 3, `lens`; it runs between two values (Tools: from the left end to the knob for activity; from TDEE to the knob for the calorie target, so it shows the size of the change)                                     |
| Ticks       | 2 × 6, radius 1, `ink-2`, 10 from the top (above the rail), at the named stops; a floor tick in `flag` 28 from the top (below the rail) when a floor lies inside the range                                                              |
| Knob        | 28 round, 8 from the top, at `left: v × (100% − 28px)` so its centre runs along the rail; `lens`; `box-shadow: 0 1px 0 rgba(255,255,255,.3) inset, 0 6px 14px -6px rgba(0,0,0,.45)`; a 6 px `on-lens` dot in its centre (`inset: 11px`) |
| Input       | `type="range"` over the whole box, opacity 0, thumb 28 × 44; cursor `grab`, `grabbing` while held; named by the screen; `aria-valuetext` gives the value in words                                                                       |
| Held        | the knob grows to 1.14 (`scale`) over 420 ms on the control spring curve                                                                                                                                                                |
| Focus       | a 2 px `focus` ring on the knob, offset 3 px                                                                                                                                                                                            |
| Waiting     | opacity .4, no input                                                                                                                                                                                                                    |
| Measured    | Tools, 390x844: 44, 505, 302 × 44 (activity); 44, 767, 302 × 44 (calorie target)                                                                                                                                                        |

Around it: a value line above (`vl`: 500 16/20 `ink`, a secondary part 400 `ink-2`; 10 below the element before it, 4 below a heading) and the two ends below (`ends`: flex, space between, gap 12, 12/16 `ink-2`). Labels are not put under the stops: they collide on a phone (designer: Standard and Aggressive 21 px apart at 390). **Glide:** when a choice moves the value, the knob's `left` and the filled part's ends move over 390 ms on the control spring curve; while the knob is dragged nothing eases. Reduced motion: no glide, no grow (10.6). React Native: a custom track with a Gesture Handler `Pan` on the knob and the `adjustable` accessibility role with increment and decrement actions and a value text.

### 9.36 The unit in a field well's label row

Introduced by Tools. The field well (9.11) with its unit at the right end of the label row, so the value has the whole well: `position: absolute; right: 16px; top: 8px`, 400 12/16 `ink-2`, no pointer events, hidden from assistive technology (`aria-hidden`). The label carries the unit for screen readers in a hidden span (", in kg", ", in years", ", in cm", ", in kcal"). Source: `.un`, `fld()`.

**Height in feet and inches** (Khubaib, 2026-12-24): one well with two inputs, `GdHeightField`, used by Tools and New client. The label "Height" sits in the label row; each input has half the well, with its unit at the half's right end on the value's line (32 from the top, 16 in), and a 1 × 20 px line in `rule` stands between them, 28 from the top. The focus ring, the fill and the error edge are the whole well's. For screen readers it is a group named "Height" holding "Feet" and "Inches".

### 9.37 One error line for a group of narrow wells

Introduced by Tools. Where narrow field wells share a row (three across on a phone), each cannot carry its own sentence (designer: three errors wrapped to four lines each), so the row has one error line under it that names the fields: "Weight, age and height need a number above 0." Each bad well still takes the red edge (9.11, `bad`) and `aria-invalid`; every field in the group is described by the line (`aria-describedby`). The line is 9.11's error look (500 14/20 `flag`, padding `4px 16px 0`, a 16 px `alert`, stroke 2.2, 2 px down, gap 6), `role="alert"`; it opens on the layout spring (height from 0, with its opacity) and is empty, with no room, when no field is bad. A field is checked when it is left and on each keystroke while it is marked. Measured (Tools, 390x844): 44, 341, 302 × 44 (two lines). Source: `.msg`, `check()`.

### 9.38 The BMI band scale

Introduced by Tools (Tools doc 5.3). A scale from BMI 15 to 40 (4% of its width per unit) under the BMI number. Source: `.scale`, `.bd`, `.mk`, `.tk`, `BANDS`.

- Box: 38 tall, 6 below the line above it (12 on desktop), full width; hidden from assistive technology.
- Bands: four, 6 tall, radius 3, 8 from the top, each 1 px in from its cut points (`left: calc((from − 15) × 4% + 1px); width: calc((to − from) × 4% − 2px)`), at the pool strength (`need-a`: .55 light, .34 dark): Underweight (15 to 18.5) `over`, Normal (18.5 to 25) `ink-2`, Overweight (25 to 30) `over`, Obese (30 to 40) `flag`.
- Cut points: "18.5", "25", "30" under the gaps, 22 from the top, centred on the point, 400 12/16 `ink-2`.
- Marker: 18 round, `lens`, 2 from the top, centred on `clamp(0, (BMI − 15) ÷ 25, 1)`, with a halo `0 0 0 4px` of `lens` at 16% and `0 4px 10px -4px rgba(0,0,0,.45)`; hidden (opacity 0) when there is no BMI. It glides over 390 ms on the control spring curve; its opacity over 240 ms.
- Measured (Tools, 390x844): 36, 215, 282 × 38; bands 37.5, 71.3, 54.4, 110.8 wide; marker 134, 217 for BMI 24.5.

### 9.39 The macro bar

Introduced by Tools. One 8 px bar split into three parts by share, under three figures. Source: `.mbar`, `.sw`. The client page draws its own macro bar with other values (9.27); both are written and neither is chosen (open point 53).

- Bar: flex, gap 2, 8 tall, 6 below the figures; hidden from assistive technology. Parts: `flex: share 1 0`, at least 4 wide, radius 4, `lens` at opacity 1 (protein), .55 (fat), .28 (carbs). A change of shares resizes the parts on the layout spring (`flex-grow`, 492 ms).
- Each figure's label has a matching 8 px round swatch in `lens` at the same opacity, before the word (gap 6).
- Measured (Tools, 390x844, 30/30/40): 36, 215, 282 × 8; parts 83.4, 83.4, 111.2 wide.

### 9.40 The accordion

Introduced by Tools for the guides (Tools doc 5.11; O289: "One at a time (Recommended)"). A list of headers, each opening its body below it; one open at a time. Source: `.acc`, `.ai`, `.ah`, `.ab`, `accSet()`.

| Piece          | Value                                                                                                                                                                                                  |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Item           | a header and a body; items separated by a 1 px `rule` line                                                                                                                                             |
| Header         | a `button` inside a heading: flex, items centred, gap 12, `min-height: 52px`, padding `6px 8px`, radius 12, left-aligned, 8 px past the text on each side (`margin: 0 -8px; width: calc(100% + 16px)`) |
| Header words   | the title 500 16/20 `ink`; a small line under it 400 12/16 `ink-2`; the 20 px `down` chevron (stroke 1.75) in `ink-2` at the end                                                                       |
| Body           | 14/20 `ink`, at most 70 characters wide, `text-wrap: pretty`, padding `2px 0 14px`                                                                                                                     |
| Open           | the body's row from `0fr` to `1fr` on the layout spring (492 ms), opacity over 240 ms; the chevron turns 180° on the control spring (390 ms)                                                           |
| Close          | the same, reversed; hidden at the end (`visibility` after 492 ms)                                                                                                                                      |
| One at a time  | opening one closes the open one in the same motion; pressing the open one closes it; none open is allowed                                                                                              |
| Hover / focus  | `hover` fill on pointer devices; press 9.2; focus ring offset −2 px                                                                                                                                    |
| Keyboard       | Tab reaches every header; Enter or Space opens and closes; Up, Down, Home and End move between headers, wrapping                                                                                       |
| Names          | the header `aria-expanded` and `aria-controls` its body; the body a `region` named by its header                                                                                                       |
| Reduced motion | no fold and no turn: a 120 ms fade                                                                                                                                                                     |
| Measured       | Tools' panel, 390x844: headers 342 × 52; at 1440x1000, 324 × 52; at 320, a header whose small line wraps is 64 tall (designer)                                                                         |

React Native: an animated height on the layout spring from `onLayout`; the chevron's rotation by `withSpring({stiffness: 380, damping: 32})`.

### 9.41 The help button

Introduced by Tools (Tools doc 5.10; O287: "Help button with a panel (Recommended)"). A round button that opens help for what is on screen in the sheet (9.6). Source: `.hb`, `#bHelp`.

- 44 × 44, round; far glass with the `g1` tint and the sheen, no blur, and no edge or shadow (`--sh: none`, as the filter plate; measured `box-shadow: none`); the 20 px `help` icon (stroke 1.75) in `ink`, centred. Press 9.2; focus ring 9.1's.
- Named for what it opens ("Guides" on Tools), `aria-haspopup="dialog"`, `aria-expanded` while the sheet is open; focus returns to it when the sheet closes.
- The sheet's close button is the same 44 round button with no glass (transparent) and the 20 px `x`.
- This is not 9.21's round header button (a 28 px seat, a 16 px icon); which look a help button takes in the build is open point 48.

### 9.42 The Goal part

Introduced by Tools (Tools doc 5.7). The owner on v1: "i like the "Goal" component design; can probably re-use it in client intake?" (O284). It sets a goal, its pace and a calorie target in one well, and is written here so the client-intake design (S08) can reuse it. Source: the "Goal" well of the Tools file (`inputs()`, `cT()`, `.secs`, `.pace`, `.sl`).

**Pieces, top to bottom, in one well** (radius 16, padding `12px 16px`, 16 on desktop):

1. **Heading:** the 14 px `target` icon and "Goal" (500 12/16 `ink-2`).
2. **Goal choice:** the section control (9.23) at full width, four equal buttons (`flex: 1 1 0`, padding `0 6px`): "Lose fat", "Recomp", "Maintain", "Gain". 34 tall with a 44 px touch area; 13 px (12 under 360; 14 on desktop). A `group` named "Goal".
3. **Small label** "Pace" (500 12/16 `ink-2`, 14 above, 6 below).
4. **Pace choice:** the same control, three buttons: "Gentle", "Standard", "Aggressive". A `group` named "Pace". When the target is custom no button is pressed and its thumb fades out (240 ms).
5. **Value line** (9.35's `vl`, 14/20 on the phone, 16/20 on desktop): "{pace} · {change} {unit} a week · {n} kcal a day" ("Standard · 0.48 kg a week · 2,106 kcal a day" in the file); the pace's name is "Custom" for a custom target and is dropped at the calorie floor; the weekly part is dropped when there is no change. The words are `buildPaceControlView`'s (`label`, `hint`), as shipped.
6. **The calorie slider** (9.35): the range, the three stops (ticks), the floor tick and the value from `buildPaceControlView`; the filled part from TDEE to the knob. Named "Calorie target"; its value text is the value line plus any warning. Arrows move 10 kcal, Page Up and Page Down 100, Home and End the ends.
7. **Ends:** the range's two numbers, the TDEE end marked: "{min}" and "{max} · TDEE" for Lose fat and Recomp; "TDEE · {min}" and "{max}" for Gain; plain numbers for Maintain.
8. **Helper line** (400 12/16 `ink-2`, 8 above), which becomes the warning (500 14/20 in the warning's colour with the 16 px `alert`).

**States and their words** (the helper's words are the shipped `buildPaceControlView`'s, `lib/pace-control.ts:105-112`):

| State               | What shows                                                                                                                                              |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Suggested           | the nearest pace pressed; "Suggested for this goal."                                                                                                    |
| Custom              | no pace pressed (the thumb faded); "Custom target · suggested is {n} kcal."                                                                             |
| Beyond Aggressive   | the warning in `over`: "Beyond the recommended Aggressive pace. This may not be healthy for every client. Review at check-in."                          |
| Below the floor     | the warning in `flag`: "Below the {floor} kcal minimum for this client. This may not be healthy. Review at check-in."                                   |
| Maintain            | the pace choice waits at opacity .4; "Maintain keeps calories at TDEE. Move the slider to set your own." (the file's words; open point 52)              |
| No body details yet | the pace choice, the slider and the ends wait at .4; no value line; "Enter weight, height and age to set a calorie target." (shipped, `tools-tdee.tsx`) |

The warnings name "this client" and "check-in" even where no client is open, as shipped (v1 choice 8, kept by O284).

**Motion:** the thumbs slide on the control spring (390 ms); on a goal or pace choice the knob and the filled part glide to the stop (9.35); the knob grows to 1.14 while held; the warning line opens on the layout spring (492 ms); numbers roll, and cut while dragging (10.4). Choosing a goal resets the pace to Standard and clears a custom target. Reduced motion: cuts and 120 ms fades.

**Measured** (Tools, TDEE): at 390x844 the well 28, 585, 334 × 278; goal choice 44, 621, 302 × 40; pace choice y 697; value line y 747; slider y 767; ends y 811; helper y 835. At 1440x1000 the well 260, 544, 560 × 286; goal choice 276, 584, 528 × 40.

**Data it needs:** sex, age, height, weight and activity (for TDEE); the goal (`preset`), the pace (`rate`) and an optional calorie target (`targetKcal`); the workspace's `nutrition.weeklyDeltaKg` from `GET /v1/config`; the coach's weight unit (`GET /v1/me` `unitPrefs`). All of it goes through the shipped `buildPaceControlView` (`packages/app/src/lib/pace-control.ts`), which returns the range, the stops, the value, the label, the hint, the helper, the warning and the floor; every number comes from `packages/core`. The shipped goal form draws it through `PaceField` (`features/goal-form/pace-field.tsx`), and the shipped intake's goal step uses the same `GoalFields` and `PaceField` (`features/client-onboarding/step-goal.tsx:11`), so reusing this part in intake is a restyle with no API or database change. How it sits in the intake design is that screen's choice (open point 51).

### 9.43 The scroller that reaches into the gutters

Introduced by the check-in (check-in doc 3.7; O297). The column's scroller is 16 px wider than the column on each side, so a near-glass card's shadow (`shadow-near`, which spreads about 17 px past the card) fades out in the gutter instead of stopping at the column's edge. Source: `#scroll`.

- `#scroll { inset: 0 -16px var(--kb, 0px); padding-inline: 16px; border-radius: 44px 44px 0 0 }`: content sits where it sat; the top corners stay concentric with the column's 28 (28 + 16). The bottom inset `--kb` is the soft keyboard's height (9.44). **As built (owner, 2026-12-11):** the scroller is square (`border-radius: 0`): a 44 px corner cuts any small control flush with the content's top corner (9.33). The `--kb` inset is not built (the bottom inset is 0); see the check-in doc 4.3.
- Measured (check-in): the scroller 0, 12, 390 wide on a 390 window (column 16, 358 wide); 232, 24, 1,208 wide on a 1440 window (column 248, 1,176 wide).
- The designer's step test across the column's left edge, on rows where no card sits (the sky's own grain gives 3 to 7 levels of 255): 9.3 to 17.9 with the column-wide scroller, 2.1 to 4.5 with this one, phone and desktop, both themes. The same cut measures 17.2 (phone) and 16.1 (1440) on the Tools prototype and about 12 to 14 on Clients.
- **Where it applies (O297, "Only where you notice it"):** a screen takes this scroller when the cut is noticed on it; it is not built into the shared shell for every screen. The check-in has it. Account and Tools go further since 2026-12-24: their scrollers reach the screen's edges (account doc 4, Tools doc 4), because 16 px still left a line on desktop. No glass, ink or veil token changes.

### 9.44 The action bar

Introduced by the check-in (check-in doc 4.2, 5.10). A form's way forward and way out, always in view: on the phone where the dock sits while the form is open (the dock hidden, O295), on desktop at the foot of the form's column. Source: `.bar`, `.qb`, `.go`.

| Part        | Phone (< 1024)                                                                                                                           | Desktop (≥ 1024)                                                                                                    |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Surface     | the dock's material (9.3: the `g1` tint with mid glass's blur, the light edge and `shadow-near`), radius 26, padding 8, flex, gap 8      | the same, `justify-content: space-between`, 12 below the form                                                       |
| Place       | `position: sticky; bottom: calc(safe-b + 12px); z-index: 7`, with the scroller's `padding-bottom: safe-b + 12px`                         | `position: sticky; bottom: 0`, with the scroller's `padding-bottom: 16px`, so its bottom edge sits on the sidebar's |
| Way out     | the page quiet button (9.27): `field` fill, `inset 0 0 0 1px rule`, 48 tall, radius 18, padding `0 20px` (`0 14px` under 360), 500 15 px | 56 tall, padding `0 28px`                                                                                           |
| Way forward | the screen's one primary (9.2, O292), 48 tall, radius 18, taking the rest of the width; it waits as 9.14                                 | 56 tall, `flex: 0 1 300px`                                                                                          |
| Measured    | check-in, 390x844: 16, 756, 358 × 64 (bottom edge 24 above the window's); buttons 88.3 and 245.7 × 48                                    | check-in, 1440x900: 248, 812, 584 × 72 (bottom edge 16 above the window's); buttons 104.3 and 300 × 56              |

**As built (owner, 2026-12-25).** The build's bottom space sits inside the scroller's content, so it does not add to the bar's `bottom` as it does in the file. On the phone one value sets both, so the bar never moves over the 12 px under the form: 24 above the safe area on every form (`GD_BAR_REST.bar`), and 108 where the dock stays under the bar (Meal instructions, `GD_BAR_REST['dock-bar']`). A focused field comes to rest 12 px above the bar: its bottom scroll margin is that value plus 76 (the bar's 64 and the 12), so it counts the safe area too. This is the web build; desktop did not change.

**Structure (O296).** The bar must never be a grid item in a grid row of its own: a grid item's containing block is its grid area, and a sticky box may not leave its containing block, so an engine that holds to the rule leaves the bar at the end of the form, below the fold (the suspected cause of the owner's "the submit action seems to be missing" on check-in v1). Under 1024 the bar is a flex item of a flex column holding the whole page's blocks (the check-in's `.lc` wrapper is `display: contents`); from 1024 it is a block after the form inside the form's grid cell. A screen that uses the bar checks its place in Safari and an embedded web view as well as Chromium (check-in doc 4.2).

**Toasts (O550, 9.59).** A toast may cover the form's bar for its 4 seconds. Its words never name a button it can cover.

**The soft keyboard.** The page writes the height the keyboard covers (`innerHeight − visualViewport.height − visualViewport.offsetTop`, at least 0) into `--kb` on the visual viewport's `resize` and `scroll`, and the scroller ends at the keyboard's top (9.43), so the bar rides above it; fields carry `scroll-margin: 24px 0 calc(safe-b + 100px)` so a focused field comes to rest clear of the bar (a scroll padding would also move the sticky bar). Simulated only (open point 26).

**Motion.** In: from `translateY(16px)` and opacity 0 on the layout spring (492 ms). Out: to `translateY(16px)` and opacity 0 over 180 ms `cubic-bezier(.5,0,.9,.4)`, then hidden. The phone dock leaves as the bar comes (to `translate(-50%, calc(100% + 40px))`, opacity 0, over 180 ms on the same curve, then hidden and `inert`) and returns on the layout spring with its opacity over 240 ms. Reduced motion: no move; 120 ms fades. React Native: a footer view outside the scroll view.

### 9.45 The adherence stops

Introduced by the check-in (check-in doc 5.7; O295, "Five stops in words"). A required choice of five named stops on the labelled slider's rail (9.35), chosen by a tap or the arrow keys, with nothing chosen at first. Source: `.adh`, `.rail`, `.fill`, `.was`, `.stops`, `.knob`.

| Part             | Value                                                                                                                                                                                                                                                                                               |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Box              | 44 tall, full width, 2 below the value line                                                                                                                                                                                                                                                         |
| Rail             | `left: 22px; right: 22px; top: 19px`; 6 tall, radius 3; 9.35's groove (`well` fill, the well shadow, `inset 0 0 0 1px rule`); its shadow changes over 240 ms                                                                                                                                        |
| Fill             | from the left end to the chosen stop (`width: v × 100%`), radius 3, `lens`; width over 390 ms on the control spring curve, opacity over 240 ms                                                                                                                                                      |
| Last week's tick | 2 × 6, radius 1, `ink-2`, 32 from the top (under the rail), at last week's stop                                                                                                                                                                                                                     |
| Stops            | five round buttons 44 × 44, spread end to end (`justify-content: space-between`); each draws an 8 px `ink-2` dot with a 2 px ring of `g2f` (the pane's glass fill); the chosen stop's dot fades out (140 ms `linear`); hover (pointer devices): the dot grows to 1.4 (420 ms, control spring curve) |
| Knob             | 9.35's knob (28 round, `lens`, the 6 px `on-lens` dot, its shadow), 8 from the top, at `left: 8px + v × (100% − 44px)`, no pointer events; `left` over 390 ms on the control spring curve; grows to 1.14 while a stop is pressed (420 ms)                                                           |
| Unset            | the knob at opacity 0 and `scale(.5)`, the fill at opacity 0                                                                                                                                                                                                                                        |
| Focus            | the shared 2 px ring at −4 px on the focused stop                                                                                                                                                                                                                                                   |
| Names            | a `radiogroup` labelled by its heading, `aria-required`; each stop a `radio` named by its word, `aria-checked`; one stop in the tab order (the chosen one, else the first)                                                                                                                          |
| Keys             | Left and Down the stop before, Right and Up the stop after, Home and End the ends, each choosing; Enter or Space chooses the focused stop                                                                                                                                                           |
| Measured         | check-in, 390x844: 44, 431, 302 × 44; rail 66, 450, 258 × 6; stops 64.5 apart (computed). 1440x1000: 276, 354, 528 × 44; stops 121 apart                                                                                                                                                            |

Around it: a value line above (9.35's `vl`) that shows the chosen word, rolling (10.4), or a question in `ink-2` while unset; the two end words below (9.35's `ends`); the well's helper and error. The error edge goes on the well, not on the rail. Reduced motion: no glide, no grow; 120 ms fades. React Native: five `Pressable`s over a drawn rail, `accessibilityRole="radiogroup"` with `radio` children.

### 9.46 The multi-line well

Introduced by the check-in (check-in doc 5.8): the multi-line field well that 9.6 rules (O200), now drawn. Source: `.fld.ta`.

- The field well (9.11) with `height: auto`; the text area fills it: `min-height: 104px; max-height: 200px`, then it scrolls (thin scroll bar in `rule`); `field-sizing: content`, so it grows with the text; padding `28px 16px 10px`; no border, background, outline or resize handle; caret `ink`; 400 16/24; long words wrap anywhere.
- The label sits 8 from the top as in 9.11 (`right: 16px`, no background behind it).
- Focus: the well takes 9.11's focus look through `:has(textarea:focus)` (the `field` fill, a 2 px `focus` outline at −2 px, the label to `ink`).
- A count helper may appear near the limit (check-in: from 1,800 of 2,000 characters, "1,800 of 2,000 characters"); an empty helper takes no room.
- Measured (check-in): 44, 571, 302 × 104 at 390x844; 276, 502, 528 × 104 at 1440x1000.

### 9.47 The verdict plate

Introduced by the check-in (check-in doc 5.13, 5.14). One raised plate on the next-steps plate's milk glass (9.24) that says what the engine decided and the one thing to do next. Source: `.vd`, `.vt`, `.vr`, `.flags`, `.s-row`, `.pg`, `.err`, `.diff`.

| Part           | Value                                                                                                                                                                                                                                                                                                       |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Plate          | 9.24's milk glass exactly (`thumb` fill, `inset 0 1px 0 edge-lo, inset 0 0 0 1px edge, 0 10px 24px -14px lift-sh`), radius 20, padding 16 (20 from 1024), flex column; no blur                                                                                                                              |
| Title          | 650 22/28 display, `−.02em`, `text-wrap: balance` (28/32 from 1024; 20/26 under 360); focusable by script, no ring                                                                                                                                                                                          |
| Reason         | 16/24, at most 52 characters wide, `text-wrap: pretty`, figures 650; 8 below the title; a second reason 6 below the first                                                                                                                                                                                   |
| Flag rows      | a list, gap 4, 8 below the title; each row flex, gap 8, 650 16/24, an 18 px icon (stroke 2.2, 3 px down)                                                                                                                                                                                                    |
| Key-value rows | Account 5.11's rows, 12 below, a `rule` line on top; names `ink`, values 650, no wrap; a changed value shows the old one at 400 with " →" and 6 px before the new                                                                                                                                           |
| Action row     | flex, wrapping, gap 8, padding-top 16, pushed to the plate's bottom (`margin-top: auto`): the primary (9.2) 46 tall, radius 14, 15 px, `flex: 1 1 150px`; a quiet button (9.27) `flex: 1 1 auto`, 46 tall, radius 14, padding `0 16px`. From 1024: 56 tall, radius 16, 16 px, the primary `flex: 1 1 220px` |
| Progress       | under the row, 500 12/16, centred, 8 below ("2 of 5 done")                                                                                                                                                                                                                                                  |
| Error          | above the row, flex, gap 6, 10 below, 500 14/20 `flag`, a 16 px `warn`, an alert region                                                                                                                                                                                                                     |
| Diff           | a list, 10 below, a `rule` line on top and under each row; rows padding `8px 0`, 14/20, bold 650                                                                                                                                                                                                            |
| Measured       | check-in, 390x844, ADJUST_TARGETS: 28, 269, 334 × 482; HOLD: 334 × 178. 1440x1000: 260, 200, 560 × 398                                                                                                                                                                                                      |

Above the plate, a strip (min-height 44, padding `0 4px 0 8px`, `0 8px 0 12px` from 1024, 14/20) holds the state in words (9.22's `kind`). Only `ink` text on the plate, as on 9.24. Motion: the plate arrives with the form panel's content exchange (9.10); a change of contents resizes the pane on the layout spring and fades the plate from .4 to 1 over 240 ms. React Native: as 9.24, without the stack.

### 9.48 The pace bars

Introduced by the check-in (check-in doc 5.15). Planned against actual, kg a week, as two bars on one scale. Source: `.pace2`.

- A grid `auto minmax(0, 1fr) auto`, gap `8px 10px`, items centred, 14/20, 14 below the reason: the label ("Planned", "Actual"), the bar, the figure (650, right-aligned, no wrap).
- Bars: 8 tall, radius 4, `lens`, at least 4 wide; the planned bar at opacity .4 and full length, the actual at `min(1, |actual ÷ planned|)` of it; `transform-origin: left`; the width moves on the layout spring (492 ms).
- `role="img"` named "Planned {rate}, actual {rate}". Measured (check-in): 44, 411, 302 × 48 at 390x844.

### 9.49 The mini trend

Introduced by the check-in (check-in doc 5.4). A small line of the last weigh-ins against the planned path. Source: `.trend`, `.tcap`, `trend()`.

- An SVG 76 tall, full width, 10 below the block before, `overflow: visible`, drawn in the box's own width (at least 120): points from x 8 to width − 8, y from 8 to 60 across the range of the weigh-ins and the path.
- The planned path: `ink-2`, stroke 1.5, dashed `2 5`, round caps, opacity .7. The weigh-ins: a `lens` line, stroke 2, round caps and joins, with 3 px `lens` dots.
- A new weigh-in: a segment from the last dot to the new one (`pathLength = 1`, dashed `1`), drawn by `stroke-dashoffset` 1 → 0 over 420 ms (`OUT`) after 200 ms; then its 4.5 px dot with a halo (an 8 px stroke of `lens` at 16%, painted under the fill) pops from `scale(0)` on the card spring (440 ms) after 480 ms.
- Caption under it (`tcap`): flex, space between, gap 12, 400 12/16 `ink-2`, padding-bottom 4: "Weigh-ins" after a 14 px `lens` line sample (2 px), "Planned path" after a dotted `ink-2` sample.
- `role="img"` with a name giving the count, the first and last weights and "against the planned path". Reduced motion: drawn at once. React Native: react-native-svg, the segment's `strokeDashoffset` through `useAnimatedProps`.

### 9.50 The alert well and the note well

Introduced by the check-in (check-in doc 5.5, 5.12). Two wells that carry a sentence instead of a field. Source: `.alert`, `.note`.

- **Alert well** (a save that failed): flex, gap 8, radius 16, padding `12px 16px`, the `well` fill and shadow with 9.11's soft red edge (`inset 0 0 0 1px` of `flag` mixed 62% with transparent), 500 14/20 `flag`; a 16 px `warn` (stroke 2.2, 2 px down); the title as a block in `flag` 500, the sentence after it in `ink` 400. It arrives fading in from −4 px over 240 ms (`OUT`) while its pane resizes.
- **Note well** (a warning before an action): flex, gap 10, radius 16, padding `12px 16px`, the `well` fill and shadow, 14/20, `text-wrap: pretty`; a 16 px `alert` in `over` (stroke 2.2, 2 px down).

### 9.51 The back pill

Introduced by the check-in (check-in doc 5.1, 5.2). On desktop, the way back from a pushed page, under the title so the title keeps the shell's place (9.33). Source: `.bk2`.

- Inline flex, items centred, gap 6, 44 tall, padding `0 16px 0 10px`, radius 22; far glass with the `g1` tint and no shadow (`--sh: none`, as the help button, 9.41); 500 15/20 `ink`; the 20 px `left` arrow then the name of where it leads ("Sana Mirza"). Named "Back to {name}". Press 9.2; focus ring 9.1's.
- Desktop only; on the phone the way back is the round button at the head's start (the help button's look, 9.41, with `left`).
- Measured (check-in): 248, 80, 130 × 44 at 1440x1000.

### 9.52 The amount stepper

Introduced by the Plan screen (Plan doc 5.8). An amount in a food's own unit with a step down and a step up. Source: `.stp`.

- Group: inline flex, items centred, radius 14, `field` fill, `inset 0 0 0 1px rule`; `role="group"` named "Amount of {food}".
- Buttons: 44 × 44, radius 14, a 16 px `minus` or `plus` (stroke 2.2), pressable (9.2), named "Less {food}" and "More {food}". At the smallest amount (one step) or the largest (the food's most for one meal) the button is `aria-disabled="true"` at opacity .35 and does nothing.
- Amount: an `output`, `min-width: 76px`, centred, 14/20 weight 500, tabular, no wrap: "{1} cup", "{50} g", "{2}" (a piece food shows the bare count).
- A step changes the amount at once; figures that depend on it count to their new value over 150 ms (Plan doc 7.4).
- Measured (Plan): 229.2 × 44 at 390x844 (Lunch A, rice), 239.2 × 44 at 1440x1000.

### 9.53 The check row

Introduced by the Plan screen's review (Plan doc 5.9). A real check box inside its label. Source: `.ck`.

- Row: a `label`, flex, gap 12, items at the top, `min-height: 44px`, padding `10px 0`, 15/22, the pointer cursor.
- Input: a native `checkbox`, 24 × 24, transparent, laid over the box.
- Box: 24 × 24, radius 8, `field` fill, `inset 0 0 0 1.5px ink-2`. Checked: `lens` fill, no edge, a 14 px `check` (stroke 3, `on-lens`) drawn by `stroke-dasharray: 22`. Fill and edge over 140 ms; the check draws (`stroke-dashoffset` 22 → 0) over 240 ms `cubic-bezier(.16,1,.3,1)`. Reduced motion: the check at once.
- Focus: the ring (2 px `focus`) on the box, offset 2.
- A required mark after the words: "required", 12 px `ink-2`, not italic, 6 to the left.

### 9.54 The confirm dialog and the danger button

Introduced by the Plan screen (Plan doc 5.12), for anything that removes. Source: `.dlg`, `.scrim2`, `.danger`, `.a-no`, `confirmDlg()`.

- Dialog: `role="alertdialog"`, `aria-modal`, labelled by its title, described by its line; top glass `g3`; centred in the window (`left: 50%; top: 50%`); width `min(360px, 100% - 32px)`; radius 28; padding 24; z-index 61 over its own scrim (`scrim`, z-index 60, opacity over 240 ms).
- Title 22/28 display 650 `−.02em`, balanced; line 15/22 `ink-2`, 6 below, `text-wrap: pretty`.
- Two buttons, 8 apart, 20 below, sharing the width, 48 tall, radius 14, 15 px: first the way back ("Keep …", the Cancel recipe of 9.2), then the act ("Remove …", "Discard …"): `flag` fill, `base` text, weight 650.
- Waits at `translate(-50%, -46%) scale(.96)`, opacity 0, hidden. In: `transform` 440 ms on the card spring curve (`cubic-bezier(.3,1.4,.5,1)`), opacity 240 ms. Out: `transform` 180 ms `cubic-bezier(.5,0,.9,.4)`, opacity 180 ms on the default `ease`, then hidden. Reduced motion: opacity only, 120 ms.
- Focus moves to the way-back button 60 ms after opening; Tab and Shift+Tab cycle the two buttons; Escape or the scrim takes the way back; focus returns to the opener unless the act removed it.
- Measured (Plan): 358 × 194 at 390x844, 360 × 194 at 1440x1000.
- **When the act fails:** the dialog stays open with a failure line and its mark, and the act button reads "Try again" (9.61, ruled 2026-12-24).
- **The danger button** (`.danger`), the act that opens the dialog from a sheet's footer ("Remove option"): the action button (9.2) on `field`, `flag` text, `inset 0 0 0 1px` `flag` at 50%. It is not the screen's main action (9.2, O292).

### 9.55 The change mark in a row

Introduced by the Plan screen for a draft made from a check-in (Plan doc 5.5). What changed sits in the row itself. Source: `.f .ch`, `.f s`.

- A changed or new food: the food's words on a plate: padding `1px 6px`, radius 7, `draft` mixed at 16% with transparent, `inset 0 0 0 1px` `draft` at 30%, cloned across line breaks (`box-decoration-break: clone`); after the words, 4 apart, 12/16 weight 500 `ink-2`: "was {1 cup}" or "new".
- A removed food: struck through, `ink-2`, line 1.5 px, followed by a visually hidden " removed".

### 9.56 The stage line

Introduced by the Plan screen while a draft is built (Plan doc 6, 7.8). Source: `.stage-l`, `.roll`.

- A line, `role="status"`, flex, items centred, gap 8, 16 below its place's top, weight 500: an 8 px `ink` dot breathing (opacity to .35 and back, 600 ms `ease-in-out`, alternating) and the step's words in a 24 px tall clipped box.
- A new step: the old words move up by their height and fade (`transform` 390 ms `cubic-bezier(.16,1,.3,1)`, opacity 240 ms) while the new ones come from one height below; the old ones are removed at 400 ms. The Plan file's steps: "Checking restrictions", "Fitting portions", "Naming meals", 900 ms apart.
- Reduced motion: the words change at once; the dot does not breathe.

### 9.57 Route data: a layout draws the screen, the browser fetches its data

Rule for every coach route, ruled by the owner 2026-12-12 (Today as Clients; "like /clients") and recorded in ADR-0027 (accepted 2026-12-12). The server renders the shell and the skeleton HTML, checks the session, and the coach layout prefetches `me` and `unread` once; nothing else is fetched on the server. A screen is drawn by its route segment's `layout.tsx`, not its `page.tsx`, so it paints as soon as the router commits, from the browser's query cache, fetches its own data through its TanStack Query hooks, and refetches behind what is on screen (the provider's `staleTime`, 15 s).

- **First visit:** the screen's own loading state (Today 4.1, Clients state 1, Inbox, Tools and Account loading) shows, drawn by the same code as the loaded screen, so its frame cannot drift. Every box the two share is marked `<screen>-block-<name>` (test id) and an e2e test keeps each within 1 px of the loaded screen's, with 0 layout shift where the answer does not decide the layout.
- **Return visit:** the cached answer is drawn at once, with no skeleton frame. The refresh does not move anything; what changed (counts, rows) changes in place, with the screen's own motion for it.
- **No server data prefetch for a page.** `page.tsx` renders `null`. A page that waited for the API on the server would make every client-side visit wait for it (Next keeps no router-cache copy of a dynamic page) and show `loading.tsx` each time.
- **`loading.tsx` draws nothing** (the layout is already on screen) and exists so Next commits the navigation at once and the dock's prefetch (PR 442) covers the route.
- **Route groups** keep the files from being inherited: a segment with nested routes puts the screen's `layout.tsx`, `loading.tsx` and `page.tsx` in a group folder, `(today)`, `clients/(roster)`, `tools/(deck)`, `settings/(account)`, so only that route gets them.
- **The loading mechanism is the existing one:** `useQuery` hooks, with the screen's own loading, error and retry states (with a hand-over that shows the skeleton after 150 ms, with no minimum on Today and 400 ms on auth, Today 4.1). Not `useSuspenseQuery` with `<Suspense>`: see ADR-0027. The same hooks run on native, so the pattern carries over.
- **To adopt it on a route:** move the screen from `page.tsx` into a client `layout.tsx` beside it (`{children}` first, then the screen); make `page.tsx` return `null`; add `loading.tsx` returning `null`; put `testID="<screen>-block-<name>"` on the boxes shared by the loading and loaded states and add the route to `apps/web/e2e/route-skeletons.spec.ts`. Nested routes (the client page, plan, check-in and the rest) adopt it after 16 December 2026.

### 9.58 The date field and its calendar panel

Approved 2026-12-20 (O452 to O456; the prototype O443 asked for). Every date field uses this field and this panel. The behaviour is the kit calendar's (O117, O118; `DateField` in `@gymos/ui`, `calendar-math.ts`); this section is its Glass Deck look and motion. Source: [`../calendar/prototype.html`](../calendar/prototype.html) (sha256 `f3b6aea25a5ac2608deef735ca25e9fce9f5d6594d8870fa4094466944f80bd8`; the same file is [`../../screens/calendar.html`](../../screens/calendar.html)), which wins where this text and it disagree: `.dfld`, `.pop`, `.sheet.cal`, `.chead`, `.pill`, `.days`, `.d`, `.disc`, `.grid4`, `.yscroll`, `.c`. Its proto and glass tabs, its stand-in page and its demo "today" (Sun 20 Dec 2026) are not the design.

**The field.** The field well (9.11) as one `button`: 56 tall, radius 16, `well` fill and the well shadow; the label at 16, 8 with the red asterisk when required; the chosen date at 16, 26 in 400 16/24, tabular numerals, day first ("12 Mar 1994", O439), an ellipsis when it does not fit, stopping 52 from the right; a 20 px `calendar` icon (stroke 1.75; path `M5 6.5h14a.5.5 0 01.5.5v12a.5.5 0 01-.5.5H5a.5.5 0 01-.5-.5V7a.5.5 0 01.5-.5zM4.5 10.5h15M8.5 4v4M15.5 4v4` in a 24 box) in `ink-2`, 16 from the right and 18 from the top. Focused, or while its panel is open: the `field` fill, the 2 px `focus` ring at −2 px, the label in `ink` (9.11's focus look). `aria-haspopup="dialog"`, `aria-expanded`; named by its label and its value, described by its line. A press, Enter, Space or the Down arrow opens the panel; a press while open closes it.

**The helper line (O453).** Under the field, 9.11's helper line (400 12/16 `ink-2`, padding `4px 16px 0`): the date in words and the age, "12 March 1994 · 32 years old" ("1 year old"; "under 1 year old"). It shows once a date is chosen and takes no room before. A date that is not a birth date gives its own line instead (`helper`, web). An error replaces it in the same place (9.11): the field takes the error edge and the line reads the screen's sentence ("Enter a date of birth").

**The panel on the phone (< 1024).** The sheet (9.6) with padding `16px 24px 24px`: a head row (space between, the title 650 24/28 display `−.02em`, here "Date of birth", and a 44 px round Close button with the 20 px `x`, 10 px past the padding at the right), then the calendar. The page dims with the sheet's scrim. Measured at 390x844: 8, 414, 374 × 422.

**The panel from 1024.** A popover of top glass `g3` (4), 340 wide, radius 28, padding 16, `z-index: 30`, its left edge on the field's and 8 under it; when it does not fit below with 16 to spare it sits 8 above the field. No head row and no scrim; a press outside closes it. Measured at 1440x1000: 340 × 366.

**The calendar's head.** A row, items centred, gap 4, 4 px past the content on each side: a 44 px round "earlier" button (the 20 px `prev` chevron), then, centred with a 6 px gap, two pills, the month ("March") and the year ("1994"), then a 44 px round "later" button (`next`). A pill: 36 tall with a 44 px touch area, padding `0 8px 0 14px`, radius 14, 650 15/20, `field` fill, `inset 0 0 0 1px rule`, a 16 px `down` chevron (stroke 2.2) in `ink-2`. The pill whose view is open: `lens` fill, `on-lens` text, the chevron turned 180° (390 ms, control spring). An earlier or later button with nowhere to go is at opacity .35 and does nothing; in the year list both are off.

**The body** is 286 tall in all three views, so the panel never changes size.

- **Days.** A weekday row 22 tall (the first two letters, Monday first, 500 12/16 `ink-2`, centred), then six rows of seven: each day a `button`, 44 tall and a seventh of the width (44 in the popover, 46.6 in the sheet at 390), holding a 40 px round disc with the number in 500 15/20, tabular numerals. **The days of the months around are not drawn (O456):** their cells stay, empty and not pressable, so the grid is always six rows of seven and a dimmed day only ever means an unavailable one. Today: a ring, `inset 0 0 0 1.5px ink`. The chosen day: `on-lens` at 650, on **one lens disc** (40 round, `lens`, the knob's shadow of 9.35) that sits behind the days and slides to a newly picked day. A day outside the allowed dates: `ink-2`, its disc at opacity .5, `aria-disabled`, nothing on a press; **dimmed only, no strike-through (O452)**. Hover (pointer devices, a day that can be picked and is not chosen): the `hover` fill on the disc. Focus: the 2 px ring on the disc at 2 px offset.
- **Months.** Twelve, four across (gap `8px 6px`, centred in the body): each 44 tall, radius 14, the first three letters in 500 15/20. Chosen: `lens` fill, `on-lens` at 650, the knob's shadow. This month, when not chosen: the ring. Outside the allowed dates: `ink-2` at opacity .5 and off.
- **Years.** The same cells, four across, from the earliest allowed year to the latest, in a list that scrolls inside the body (thin scroll bar in `rule`, `overscroll-behavior: contain`), padding `14px 0`, with a 20 px fade at its top and bottom edges. It opens with the chosen year centred. This year, when not chosen, has the ring.

**What a press does (O454, O455).** The field opens on the chosen date's month, or on this month when empty (O454), with focus on that day or on today. A date of birth is the exception: when empty it opens 30 years back, with focus on that day (O531; the field's `opensOn`). A press on a day picks it: the disc slides to it and the panel closes 260 ms later, with focus back on the field; there is no Done button (O455). The month pill opens the month view and the year pill the year list; pressing the open one returns to the days. Picking a month or a year returns to the days. Earlier and later move a month in the days, a year in the months.

**Motion.**

| Moment                  | Values                                                                                                                                                                                                            |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The sheet opens, closes | 9.6's: in, `transform` 400 ms `out` from `translateY(56px)` with opacity 240 ms; out, 180 ms `cubic-bezier(.5,0,.9,.4)`                                                                                           |
| The popover opens       | from `translateY(-8px) scale(.98)` and opacity 0, `transform-origin: 24px 0` (`24px 100%` when above the field): `transform` 440 ms on the card curve (`cubic-bezier(.3,1.4,.5,1)`), opacity 240 ms               |
| The popover closes      | back to that state over 180 ms `cubic-bezier(.5,0,.9,.4)`, opacity 180 ms, then hidden                                                                                                                            |
| A month for another     | the days leave over 100 ms `linear`, sliding 16 px (left going later, right going earlier) to opacity 0; the new days arrive from 16 px on the other side on the layout spring (492 ms). The head changes at once |
| A view for another      | the body leaves over 100 ms `linear` to `scale(.98)` and opacity 0; the new view arrives from `scale(.98)` on the layout spring; the pill's fill over the default transition and its chevron 390 ms               |
| A day picked            | the disc's `transform` over 390 ms on the control spring, opacity 240 ms (it is placed without a slide when no day was chosen in view); the day's colour 140 ms `linear`; the panel closes 260 ms after the press |
| Press                   | 9.2                                                                                                                                                                                                               |

Reduced motion (10.6): no slide, no scale; the body and the disc change with 120 ms fades, and the panel closes at once after a pick. No haptics (10.7 lists none).

**Keys** (O118). In the days: Left and Right a day, Up and Down a week, Home and End the week's first and last day, Page Up and Page Down a month, with Shift a year; a move never leaves the allowed dates, and a move into another month slides it in. Enter or Space picks and closes. Escape closes and returns focus to the field. One day is in the tab order (the focused one); Tab cycles the head's buttons and that day inside the panel. In the months and years the arrows move between the choices that can be picked (Left, Right, and Up, Down by four), Home and End to the ends.

**Names** (O118). The panel is a modal `dialog` named for its field ("Choose date of birth"). A day: "Thursday, 14 March 1991", then ", selected", then ", unavailable, after the latest date" or ", unavailable, before the earliest date", then ", today". The pills: "Choose month, March", "Choose year, 1991". Earlier and later: "Previous month" / "Next month", "Previous year" / "Next year". A month: "March 1991", with ", selected" or ", unavailable". Opening says the dialog's name and the month; a pick says the day and "selected". With the strike-through gone (O452) and the neighbouring months' days not drawn (O456), dimming has one meaning, unavailable, and an unavailable day also carries `aria-disabled` and says so in its name. The empty cells are hidden from assistive technology.

**Bounds.** The field gives the earliest and latest date. For a date of birth: today back to 120 years (`use-dob-bounds.ts`).

**Right-to-left.** As O118's mock rules: earlier and later swap sides and their chevrons flip, the week starts on the right, the icon sits at the field's start. Not drawn in this file.

React Native: the kit's `DateField` with these values; the sheet as 9.6; the disc a shared value on `withSpring({stiffness: 380, damping: 32})`; the month exchange two keyed grids with `exiting` and `entering` as 9.10.

### 9.59 The toast

The app's one toast, on web, iPhone and Android (ADR-0030). Source: [`toast-search/prototype.html`](toast-search/prototype.html), look C, approved by the owner on 2026-12-24. It replaces the washed card first built and the pill of intake 5.16.

- **Surface:** top glass `g3` (section 4), radius 24, `min-height: 48px`, padding `10px 20px 10px 16px`, 20 on the start side when there is no icon, gap 8.
- **Width:** as wide as its words, up to `min(400px, 100% - 32px)`. One sentence is 500 15/20 `ink`, wraps to two lines, then ends in an ellipsis. A message in two parts: the first line 650 15/20 `ink`, the second 400 13/18 `ink-2`, at most three lines, then an ellipsis, the icon at the top.

| Kind    | Icon                                                               | Ring                       | Said     |
| ------- | ------------------------------------------------------------------ | -------------------------- | -------- |
| Plain   | none                                                               | the glass's 1 px `edge`    | politely |
| Saved   | `check`, 18 px, stroke 2.4, `ink`                                  | the glass's 1 px `edge`    | politely |
| Warning | `caution`, 18 px, stroke 2.4, `base`, on a round 28 px `over` disc | `inset 0 0 0 1.5px` `over` | politely |
| Failed  | `alert`, 18 px, stroke 2.4, `base`, on a round 28 px `flag` disc   | `inset 0 0 0 1.5px` `flag` | at once  |

- **Which kind (O610):** failed only when something surely didn't work ("wasn't saved", "wasn't created"). "Your session ended. Sign in again." (8 s) and a result nobody knows yet ("may be saved", "may already be added") are warnings.
- **Two parts (O610):** a sentence too long for two lines on a phone is split, in the same words: what happened first, the next step second.
- The disc's margins are `0 2px 0 -6px`, and 5 on top beside two parts (the check: 1 on top). The words stay `ink` in every kind.
- **Button:** underlined words (1 px, 4 below), 650 14/20 `ink`, a 44 px target, padding `0 10px`, margins `-8px -10px -8px 4px`, centred in the height.
- **Place:** 16 from the right; 100 above the safe area on the phone, 16 from the bottom on desktop. At most two, 8 apart, the newest at the bottom. A third waits until one is gone.
- **Place on a phone, above a screen's own buttons (owner, 2026-12-25, O769):** where a screen has its own fixed row of buttons above the dock, or in the dock's place (Today's "Skip" and "Review check-in", New client's action bar), the whole stack sits 8 above the top of that row when that is higher than the 100 rule, for every kind of toast. On the check-in form the 100 rule is the higher one and leaves 20 to its action bar (measured). Measured at 390x844: on Today the lowest toast ends at 698 and the buttons start at 706, which is 46 higher than the 100 rule; on New client it ends 16 above the bar's button; on Clients and the Plan page the 100 rule holds and leaves 28 to the dock.
- **The status toast is not one of the two (O769):** the status toast of 9.62 is the top card of the stack and does not count toward the two. While a failed or warning toast shows, it is folded to its small sign (9.62), so a save's toast is always nearest the bottom.
- **A toast that stays (O769):** a toast with no timer (9.61's toast that stays, 9.62's status toast) has the page colour under its glass: `g3` over solid `base`, with the same sheen, ring and shadow, so what is behind it cannot be read through it. Computed from the tokens: `ink` on that fill 15.17:1 light and 15.93:1 dark; `ink-2` 8.51:1 and 11.62:1. A toast with a timer keeps the glass alone.
- **Time:** 4 s, 6 s with a button. A failed or warning toast with a button has no timer and a close button: the toast that stays (9.61). A mouse on it, keyboard focus in it, a press on its button, a drag or a hidden tab holds it, and it goes on with the time that was left. Escape closes the focused one and nothing under it. When a toast with keyboard focus leaves, focus goes to the other toast, else back to where it came from.
- **Read aloud:** one hidden polite region is always there, empty until a saved, plain or warning toast shows; it gets that toast's words, and the toast itself has no role (on native: role `none`, `aria-live` off). An open sheet does not silence the region (9.6). A failed toast has `role="alert"` and is not in the region. So nothing is read twice.
- **In:** from 16 px lower on the layout spring (492 ms), opacity over 240 ms. **Out:** the same way in 180 ms `cubic-bezier(.5,0,.9,.4)`. The other toast moves by the height plus 8 on the layout spring.
- **The icon:** the check draws over 240 ms `out` after 120 ms. The disc grows from `scale(.4)` and opacity 0 on the control spring (390 ms) after 80 ms.
- **Held:** `scale(1.02)` over 420 ms on the control spring's curve.
- **Dragged sideways,** either way: it follows the pointer at opacity `max(.2, 1 - |dx| / 260)`. Past 72 px it flies off by its width plus 48 in 180 ms, else it springs back as when released.
- **Reduced motion:** no slide, growth, lift, drag travel or drawing; opacity fades of 120 ms.
- **Vibration (web):** a failed toast vibrates once as it takes its place, `navigator.vibrate([12, 60, 12])`, where the browser has the call and the pointer is coarse. A switch in Account (5.14), on at first. It works in Chrome on Android. Safari, so every iPhone browser, and Firefox have no such call, and a phone on silent or Do Not Disturb may not vibrate.
- **Sound (web):** off until the coach turns on Sounds in Account (5.14). Then every toast has a tone, plain ones too (O612). A sine tone of 0.12 s as a toast takes its place: 196 Hz for failed, 330 Hz for a warning, 660 Hz for saved and plain; its level goes from .0001 to .05 in 12 ms and back by 110 ms. Browsers let a page make sound only after a press, so a toast that comes before the first click or key after a load is silent, and its tone is not played later. Toasts that arrive together play one tone, the most serious kind's. Turning Sounds off stops the audio engine.
- **React Native:** no vibration and no tone from a toast; the app's own haptics are unchanged (10.7).
- **React Native:** the same card, disc and check. The way in and out, the stack's move and the swipe (down, not sideways) are `@tamagui/toast`'s own, and there is no lift while held. The time is the app's own: a finger on the toast holds it, and so does the app in the background; it goes on with the time that was left. A drag (over 10 px) that springs back starts it again.

### 9.60 The search window

The window `⌘K` (`Ctrl K`), `/` and the search field open, from 744 px (rulings O71). Web only: phones and the native app search on Clients. Source: [`toast-search/prototype.html`](toast-search/prototype.html), approved by the owner on 2026-12-24 with one effect, the gliding lens. The words, the keys, the order of the rows and the 640 px stay as F6 built them; only the look changes.

- **Surface:** near glass `g3` (section 4), 640 wide, at most 92% of the window, 96 from the top, radius 28, padding 8. Behind it the `scrim`.
- **Field:** 56 high, padding `0 16px`, a 20 px `search` icon in `ink-2`, 10 from the text. Text 400 16/24 `ink`, the placeholder `placeholder` (section 2). The caret shows the focus; there is no ring and no line under the field.
- **Results:** the recessed well, radius 20, padding 4, at most 440 high, then it scrolls with a thin `rule` scrollbar.
- **Heading:** 500 12/16 `ink-2`, padding `8px 12px 4px`.
- **Row:** 48 high, radius 16, padding `0 16px 0 10px`, gap 12, text 500 15/20 `ink` on one line with an ellipsis, 650 when chosen. A client has a round 28 px disc, `g1` with an `edge` ring and the initials in 650 11/1. An action has the 18 px `rightArrow` in `ink-2` in a 28 px box.
- **The lens:** one, under the chosen row and as large as it: radius 16, the lens fill (section 4), `inset 0 1px 0` `edge-lo` and a 1 px `edge` ring. It glides on the control spring (390 ms) when the arrows or the pointer choose another row, and the list scrolls to keep that row in view. When the rows change it is on the first one at once.
- **Waiting:** three rows of a 28 px disc and a 160 by 12 bar, breathing (9.8). Their place is held at once and they show after 150 ms, over 240 ms.
- **No match or a failure:** 400 15/22 `ink`, padding 12. "Try again" is 650 14/20, underlined, a 44 px target.
- **Keys and reading:** Escape closes from anywhere in the window. On a toast over it, Escape closes the toast only. Keys pressed while a word is still being composed (Urdu, Arabic or Chinese input, for example) belong to that word. "Try again" puts focus back in the field. "No clients match" is also said by a live region outside the list.
- **In:** from `translateY(-8px) scale(.98)` over 440 ms on the card curve, opacity over 240 ms. **Out:** the same way in 180 ms `cubic-bezier(.5,0,.9,.4)`; it takes no key or pointer while it leaves. The scrim fades over 240 ms both ways.
- **Reduced motion:** opacity fades of 120 ms; the lens is on the next row at once.

### 9.61 When a request fails

One rule for every request to the server that fails, reads and saves, on every screen (owner rulings, 2026-12-24: "that should be globally handled on every api in a suitable ui ux for get vs post/patch (mutations) apis failures"; "Yes, reads and saves"; "Every place"; "Quiet first"; "Each part its own"). A screen doc says "shared 9.61" and states only its own words. Source for the four drawn parts (the failure line in a dialog, the failure line in a sheet, the toast that stays, the mark on a part): [`request-fails/prototype.html`](request-fails/prototype.html); the mark on a part and the offline line were replaced on 2026-12-25 by the status toast (9.62, O769), so of that file only the first three parts still stand, with its "Look" switch at "Proposed"; the pages and the sheet's form in that file are stand-ins, not designs. Where a value came from: "read" is from the file's CSS or script, "measured" is from its layout in Chromium at 390x844 and 1440x900, "proposed default" is not drawn and not ruled, and "not specified" has an open point.

**Parts 1 and 2 are live** (pull requests #874 and #876, merged in #878): the shared parts, each connected to one real place: the toast that stays (Inbox, mark as read), the failure line in a dialog (client page, date of birth), the failure line in a sheet (Plan, "Plan name") and the mark on a part with its narrow forms (client page, Notes; to be replaced by the status toast, 9.62). The goal, vitals, dietary profile and date of birth forms, the check-in, the adjustment, the client note and the meal instructions are connected too. **Not built yet:** the status toast; the other places; there each screen still handles its own failures. The classic plan editor is left out of this rule (owner, 2026-12-24).

#### The rule

Two things decide what shows: did the coach ask for it, and is the coach still at the place that asked.

| Request                                                  | The coach is still there                                                                                                                                                            | The coach has left                        |
| -------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| Read, first load                                         | The error note in place of the content (9.7), with "Try again". Each part that failed shows its own; the others show normally                                                       | Nothing. It loads again when they return. |
| Read, a refresh in the background while content is shown | The content stays. The app repeats by itself. If it is still old after that, the status toast (9.62) says so once, with the time of the last update; an old part shows its own time | Nothing                                   |
| Read, "load more"                                        | A row in the list: "Couldn't load more." with "Try again" (Clients doc 6)                                                                                                           | Nothing                                   |
| No connection                                            | The status toast (9.62), once, for the whole app, after 4 s without a connection. It leaves by itself when the connection is back                                                   | The same on the next screen               |
| Save from a form                                         | The alert well in the form (9.50); the form's main button reads "Try again" (as the check-in, 5.12)                                                                                 | The toast that stays (below)              |
| Save asked in a dialog or a sheet                        | It stays open with the failure line and its mark (below); its act button reads "Try again"                                                                                          | The toast that stays                      |
| Save with no form (a tap, a switch)                      | The control goes back to what it was, and the toast that stays, failed, with "Try again"                                                                                            | The same toast                            |

Always true:

1. Nothing the coach asked for fails without a message they can see. The words say what happened and what to do next.
2. The repeat button reads "Try again" everywhere. No "Retry".
3. "Try again" is offered only where a repeat cannot double the data. Where it could (a second reading, a second note), the button is "Open {place}" and the coach repeats it there. A dialog or sheet whose repeat could double the data keeps its own verb.
4. When nobody knows whether it was saved (no answer came), the mark is amber and the words say "may": the warning kind of 9.59 (O610).
5. A failure message that carries a button does not leave on a timer.
6. A read that fails while the coach is away shows nothing: there is nothing they asked for on screen.
7. Quiet first: a refresh the coach did not ask for never raises a failed or warning toast. The app repeats it by itself (up to two more tries, again when the window gets focus, again when the connection returns, and every 30 s while it is still old); only when the screen is still old after that does the status toast say so (9.62), in the plain kind, said politely.
8. No count is shown anywhere. With 2 of 6 parts old, two parts show their time and one status toast offers the repeat.

#### The failure line in a dialog

The confirm dialog (9.54) when its act fails. Ruled "Stays open, red mark" (owner, 2026-12-24). It replaces the dialog's line; the title stays.

- Read: flex, gap 10, items at the top, 15/22 `ink` (the line it replaces is `ink-2`), 10 below the title (the plain line is 6 below).
- The mark is the failed toast's disc (9.59): round 28 px, `flag` fill, the 18 px `alert` (stroke 2.4) in `base`, 3 px up (`margin-top: -3px`). When the result is not known: the `over` disc with `caution`.
- The act button's label becomes "Try again". Its fill does not change (`flag` on a removing dialog). The way-back button keeps its words.
- While the act waits (read): the act button has `aria-busy` and its waiting word (the file: "Discarding…"); the way-back button is `aria-disabled` at opacity .5 and takes no press.
- Motion (read): the disc grows from `scale(.4)` and opacity 0 on the control spring (390 ms) after 80 ms, as in the toast. The dialog's height changes with the line; the file animates no height. Reduced motion: no growth.
- Focus stays on the act button (the file moves nothing). The scrim and Escape still take the way back.
- Read aloud: the line is the dialog's description and is announced at once (`role="alert"`). The prototype does not specify it; ruled 2026-12-25 (O722).
- Measured, with "The draft was not discarded. Check your connection, then try again.": the dialog 358 × 198 at 390x844 and 360 × 198 at 1440x900; the line 310 × 44 (312 on desktop), two rows; buttons 167 × 48 and 135 × 48 (168 and 136). With the no-answer sentence (three rows, 66): 358 × 220 and 360 × 220.
- A second failure shows the same line again; a success closes the dialog as it does today.
- New client, "Keep this draft?", when "Keep draft" fails (owner, 2026-12-25, O755): the buttons keep their places. "Try again" stands where "Keep draft" was and "Discard draft" stays where it was. The approved file still draws them the other way round; this line wins.

#### The failure line in a sheet

A sheet (9.6) whose save fails. Ruled "With the red mark" (owner, 2026-12-24). The sheet stays open. The file draws it on the Plan name sheet as a stand-in.

- The line sits where the sheet's own error line sits, and that small line is not drawn while this one shows. A field's own check (a value the form refuses) keeps the sheet's small line; this line is for a failed request.
- Read: flex, gap 10, items at the top, 400 14/20 `ink`, `text-wrap: pretty`, 12 below the part above it; `role="alert"`.
- The mark is the failed toast's disc as in the dialog, 4 px up (`margin-top: -4px`); amber with `caution` when the result is not known. It grows as in the dialog.
- The sheet's main button reads "Try again" under rule 3 and keeps its look. While it waits it has `aria-busy` and its waiting word (the file: "Saving…"); the way-back button is `aria-disabled` at opacity .4.
- Focus stays on the main button. A success closes the sheet as it does today (the file: the saved toast "Plan named Week 12 cut.").
- The plan name, when nobody knows whether it was saved: "The name may not be saved. Try again." (owner, 2026-12-25, O721).
- Measured, with "The connection dropped. Try again.": the line 326 × 24 at 390x844 and 308 × 24 at 1440x900; the sheet 374 × 344 and 372 × 852; its two buttons 159 × 56 each and 150 × 56 each.

#### The toast that stays

The toast of 9.59 for an answer that arrives after the coach left the place, and for a save with no form. Ruled "Staying notification" and "Try again, else Open" (owner, 2026-12-24). Everything not stated here is 9.59's: the glass, the kinds, the rings, the place, the stack of two, the way in and out, the drag, vibration and sound.

- Kinds: failed when it surely didn't work, warning when nobody knows (rule 4). Never saved or plain. Never for a refresh (rule 7).
- No timer. It leaves when its close button is pressed, when its own button has done its work, when it is swiped away (9.59), or on Escape while focus is in it.
- Layout (read): a grid of three columns (`auto minmax(0, 1fr) auto`), items at the top, column gap 8, padding `10px 8px 6px 16px`. The disc first (margins `0 2px 0 -6px`); the words second, 4 px down; the close button third. The toast's own button sits on a second row under the words, at the start (margins `-8px 0 -2px -10px`), so a long label never squeezes the words.
- Words: one sentence, or two parts as 9.59 (O610). The file's three: "The goal wasn't saved."; "The vitals may not be saved."; "The client wasn't created." with "Open New client to try again." under it.
- Its button: one, the button of 9.59 (underlined, 650 14/20, a 44 px target). "Try again" under rule 3, else "Open {place}". The places (owner, 2026-12-24): "Open New client", "Open goal", "Open vitals", "Open dietary profile", "Open client", "Open check-in", "Open plan", "Open instructions", and for parts 3 and 4 "Open account" (O749).
- "Try again", pressed: the button reads "Trying…", is `aria-disabled`, loses its underline and turns `ink-2`; the toast stays. On success the toast leaves and a saved toast says what was saved (the file: "Goal saved for Sara"). A second failure (not drawn; ruled 2026-12-25, O722): the button reads "Try again" again and the words do not change; when nobody knows whether that try was saved, rule 4 applies.
- "Open {place}", pressed: the toast leaves and the place opens. The place shows its own state (its alert well, its unsaved values).
- Close button: 44 × 44, round, `ink-2`, the 16 px `x` (stroke 2.2), margins `-8px -4px 0 0`, name "Close". From the toast's edge to the icon is 18 px (computed: 8 − 4 + 14).
- Several at once (owner, 2026-12-24, "One per action"): one toast per failed action, and the same action never twice; when it fails again its toast is replaced. Different actions each get one; two show and the rest wait (9.59). Many taps of one kind (five notices marked read with no connection) share one toast, and its "Try again" repeats them all.
- Keys: Tab reaches the toast, its button, then the close button. Escape closes the focused toast and nothing under it (9.59).
- Read aloud: as 9.59. Failed is `role="alert"`; a warning goes to the hidden polite region.
- Measured, the same at 390x844 and 1440x900: 265.6 × 94 ("The goal wasn't saved.", "Try again"); 305.4 × 94 ("The vitals may not be saved.", "Open vitals"); 290.4 × 100 (two parts, "Open New client"). The button's row is 44 high.
- Reduced motion: as 9.59.
- React Native: not drawn. On iPhone, VoiceOver may not reach a button inside a toast (not solved), so the words always name the place ("Open New client to try again.") and the place shows its state on return.

#### An old screen, an old part, no connection

Replaced on 2026-12-25 (owner, O769: "How about a right toast that stays and user can dismiss it?", then "As drawn (Recommended)"). The "Out of date" mark on a part, its narrow forms (open point 60) and the offline line in a row of its own are no longer the design. All three are now the status toast: 9.62. The mark that is live on the client page's Notes is to be replaced with it.

#### Parts 3 and 4: approved, built in steps

Owner, 2026-12-25 (O744 to O747, O749, O753 to O756).

Goal, vitals, dietary profile and date of birth keep the words they have. The plan name, both PDFs and discarding a New client draft have their own, below (O756). The new sentences (O745):

| Save                               | Surely failed                           | Nobody knows                                                                  |
| ---------------------------------- | --------------------------------------- | ----------------------------------------------------------------------------- |
| Check-in                           | "The check-in wasn't saved."            | "The check-in may not be saved."                                              |
| Adjustment                         | "The adjustment wasn't applied."        | "The adjustment may not be applied."                                          |
| Note                               | "The note wasn't saved."                | "The note may not be saved."                                                  |
| Make a plan, new meals for a draft | "The draft wasn't made."                | "The draft may not be ready."                                                 |
| Change in a plan                   | "The change to the plan wasn't saved."  | "The change to the plan may not be saved."                                    |
| Discard a plan draft               | "The draft wasn't discarded."           | "The draft may not be discarded."                                             |
| Publish                            | "The plan wasn't published."            | "The plan may not be published."                                              |
| Meal instructions                  | "The instructions weren't saved."       | "The instructions may not be saved."                                          |
| New client draft                   | "The draft wasn't saved."               | "The draft may not be saved."                                                 |
| Unit                               | "The unit wasn't changed."              | "The unit may not be changed."                                                |
| Password                           | "The password wasn't changed."          | "The password may have changed. If you're signed out, try the new one first." |
| Sign out everywhere                | "The other devices weren't signed out." | "The other devices may still be signed in."                                   |
| Plan name (O756)                   | "The plan name wasn't saved."           | "The plan name may not be saved."                                             |
| Discard New client draft (O756)    | "The draft wasn't discarded."           | "The draft may not be discarded."                                             |

- After "Try again" saves the plan name: "Plan name saved." (O756).
- Plan or intake PDF (O756): when it failed, "Couldn't prepare the PDF.", with "Open plan" or "Open client" once the coach has left. After "Try again" makes the plan PDF: "The plan PDF is ready."
- On the Plan page, when the server didn't make the draft: "The server didn't make the draft. Try again."
- On the dietary form, when what the change does to the live plan can't be read: "Couldn't check the live plan. Try again."
- After a failed save the form still holds what was typed, on goal, vitals, dietary profile, note and check-in (O746). It is kept in the app's memory only, until saved or signed out; a reload clears it. Every unsaved note and vitals entry is kept, each with its time, the time it was written; "Add note" opens the oldest unsaved one first (O753, O754).
- After the coach left the page (O749): plan changes get "Open plan", the unit choice "Try again", and password and "Sign out everywhere" a new button, "Open account". Quiet: the gym's colours, the client's name in the path at the top and "who is next" after a check-in. The number on the Inbox tab keeps its last value.
- **Plan changes, one "Save" (owner, 2026-12-25, O783).** The rows and sentences of this section that speak of a change in a plan hold for the phone app, the only place that still has the classic editor (O802) and where each change is its own save, and for what the planner does. The web's plan page saves the whole draft with one "Save" (Plan design 18, [`docs/specs/plan-one-save.md`](../../../specs/plan-one-save.md)): a failed save of plan changes is one message in the page's save bar, with "Try again" (the repeat carries the same request key) or, for a refused food, "Show the food"; the changes stay on the page and, after a failed save, in the app's memory as O746 says. After the coach has left, the toast keeps the words of the row "Change in a plan" and "Open plan" (O749). Publish, discard, the PDFs, the plan name and making a draft are not changed by this.
- The seven places named in O747 (the "Out of date" mark on Today, Inbox and Clients, and the offline line on the Plan page, New client, meal instructions and the targets guide) are no longer drawn: the status toast (9.62, O769) covers them.

#### Data and platform

- Which requests count: every read and every save the app sends. A failed sign-in answer, a field the server refuses (a 422 shown on its field) and a session that ended ("Your session ended. Sign in again.", 9.59) keep their own handling.
- The app repeats a failed read on its own before it shows a failure (up to two more tries; none after a timeout, or when the server says the coach may not see it or it isn't there). That stays, and rule 7 depends on it.
- How one handler serves every failed save is [ADR-0032](../../../adr/0032-one-place-that-hears-failed-saves.md) (accepted 2026-12-25). It is not part of this doc.
- How old the content is: the status toast and the time on an old part (9.62).
- No haptics and no sound beyond 9.59's.

#### Accessibility

| Part                     | Name                        | Role and state                                 | Target |
| ------------------------ | --------------------------- | ---------------------------------------------- | ------ |
| Dialog failure line      | its sentence                | `role="alert"`; the dialog's description       | n/a    |
| Dialog act button        | "Try again"                 | `aria-busy` while it waits                     | 48     |
| Sheet failure line       | its sentence                | `role="alert"`                                 | n/a    |
| Sheet main button        | "Try again"                 | `aria-busy` while it waits                     | 56     |
| Toast that stays, failed | its words                   | `role="alert"`                                 | n/a    |
| Its button               | "Try again", "Open {place}" | `aria-disabled` and "Trying…" while it repeats | 44     |
| Its close button         | "Close"                     | button                                         | 44     |

The status toast's names, roles and targets are in 9.62. Contrast of the marks and words is 9.59's and 9.54's; no new colour is used. Not measured again here.

**Acceptance.** A place follows this section when each of its requests has a row in the rule's table, its failure can be seen and repeated as that row says, nothing it shows leaves on a timer while it carries a button, and a refresh the coach did not ask for raises no failed or warning toast.

**Truth check.** The read values were compared with the file's CSS and script line by line on 2026-12-25, and the measured boxes were taken from the file in headless Chromium at 390x844 and 1440x900, light theme, with 0 script errors. Not checked: dark theme boxes, Safari and Firefox, a real phone, the motion frame by frame.

### 9.62 The status toast

How a coach learns that the screen is old or the connection is gone, on every screen (owner, 2026-12-25, O769: "How about a right toast that stays and user can dismiss it?", then "As drawn (Recommended)"). It replaces the "Out of date" mark on a part and the offline line (9.61, 9.29). Source: [`status-toast/prototype.html`](status-toast/prototype.html); its four screens are copies of those screens' approved files with the toast put in, stand-ins for the place and not designs of the screens. Where a value came from: "read" is from the file's CSS or script, "measured" is from its layout in headless Chromium, "proposed default" is not drawn and not ruled, and "not specified" has an open point.

**Not built yet.** It is for the signed-in screens; the sign-in pages keep their own notice: proposed default.

#### When it speaks

| What happened                                                            | What the app does by itself                                                    | What the coach sees                                                 |
| ------------------------------------------------------------------------ | ------------------------------------------------------------------------------ | ------------------------------------------------------------------- |
| A refresh fails while content is shown                                   | Its own repeats (9.61, "Data and platform")                                    | Nothing                                                             |
| It still fails after those                                               | Repeats every 30 s, when the window gets focus and when the connection returns | The toast, "Couldn't refresh."                                      |
| The same, for one part or some parts of a screen while the rest is fresh | The same                                                                       | Each old part's time, and the toast, "Couldn't refresh everything." |
| No connection for under 4 s                                              | Waits                                                                          | Nothing                                                             |
| No connection for 4 s or more                                            | Waits                                                                          | The toast, "Offline."                                               |
| The connection returns                                                   | Sends every read again                                                         | "Back online.", then "Up to date."                                  |
| A repeat works                                                           | Nothing more                                                                   | "Up to date."                                                       |

The 4 s and the 30 s are proposed defaults; the file's captions state them and play them shortened. A first load that fails, and every save, are 9.61's and do not change.

#### The toast

It is the toast of 9.59 in its plain kind, laid out as 9.61's toast that stays: the icon, the words in two parts, the close button at the top right, the button under the words. It has no timer.

| State         | Icon    | First line (650 15/20 `ink`)   | Second line (400 13/18 `ink-2`)    | Button      | Close |
| ------------- | ------- | ------------------------------ | ---------------------------------- | ----------- | ----- |
| Old screen    | `clock` | "Couldn't refresh."            | "Last updated {time}."             | "Try again" | yes   |
| Old parts     | `clock` | "Couldn't refresh everything." | "The older parts show their time." | "Try again" | yes   |
| No connection | `off`   | "Offline."                     | "Last updated {time}."             | none        | yes   |
| Back          | `check` | "Back online."                 | none                               | none        | none  |
| Fresh         | `check` | "Up to date."                  | none                               | none        | none  |

- The icon is 18 px, stroke 2.4, `ink`, 5 from the top beside two parts (read). No disc and no coloured ring: the ring is the glass's 1 px `edge`. That is how it differs from a save's toast, which has a `flag` or `over` disc and a ring of that colour (9.59).
- The surface is 9.59's "A toast that stays": `g3` over solid `base`. It is near glass in full: it has the light edge of section 4, in both themes, and so does the small sign. In the dark its 1 px ring is `rule` in place of `edge`; in the light theme the ring stays `edge` (owner, 2026-12-25, O771: "C: light edge and stronger ring (Recommended)"). Read from the file's pixels over the Clients rows in the dark, at the middle of the edge against the row behind: 1.93:1 at the top and 1.75:1 at the bottom, where `edge` gave 1.55:1 and 1.42:1. It still does not reach 3:1, because the fill itself is 1.12:1 against the rows; no existing token gives more. The light theme, read the same way: 1.01:1 at the top and 1.35:1 at the bottom, the fill 1.16:1 against the rows; there the shadow carries the outline, and the ruling leaves it as it is.
- `{time}` is when the content on screen was fetched: "10:42" for today, "yesterday 18:10", and before that the day and the date, "Mon 21 Dec" (read; the file shows these three). Whether the hours are written in 12 or 24 is the app's own time format: proposed default.
- Where a screen has several reads, the toast and the small sign show the oldest time among the old reads (without a connection, among all reads on screen); each old part shows its own: proposed default.
- Where the screen shows no fetched content (New client: read; an error note or loading blocks: proposed default), "Offline." has no second line. No status toast is raised for a first load that fails: that is 9.61's error note.
- The words are the same on every screen (owner, 2026-12-25, O772: ""Last updated 10:42." everywhere"). The check-in's and Tools' own offline sentences, drawn for the offline row (the check-in's three were O591), are replaced by them and go.
- "Try again" repeats every old read of the screen at once. While it repeats it reads "Trying…", is `aria-disabled`, loses its underline and turns `ink-2`, as in 9.61. When it fails again the button reads "Try again" again and the words do not change: proposed default, as 9.61's toast that stays (open point 59). It is not offered without a connection: there is nothing to press.
- "Back" and "Fresh" are the one-line toast of 9.59 (`min-height: 48px`, padding `10px 20px 10px 16px`) with the `check`. "Fresh" leaves after 4 s, 9.59's time for a toast without a button. "Back online." shows while the reads go again and becomes "Up to date." when they have worked; if one fails, the toast goes to "Old screen" instead.
- Measured at 390x844 and 1440x900, the same in light and dark: old screen 218.3 × 92; with "yesterday 18:10" 280.4 × 92; with "Mon 21 Dec" 255.5 × 92; old parts 299.7 × 92; no connection 218.3 × 58, and 150.2 × 52 without its second line. "Try again" 82.4 × 44, Close 44 × 44, both inside the toast. "Back" and "Fresh": not measured.

#### Closing it, and the small sign

- Close, Escape with the focus in it, and 9.59's sideways drag close it (read).
- Closed is closed for this trouble. It does not come back on another screen or after a time. It comes back by itself only for a new trouble: a refresh that fails after one that worked, or the connection dropping again.
- While the content is still old, a small sign stays at the toast's place, so an old number never looks fresh: a button 28 high, radius 14, padding `5px 12px 5px 8px`, gap 6, the toast-that-stays surface with its light edge, the 1 px ring (`edge`; `rule` in the dark) and `shadow-near`, a 14 px icon (stroke 2.2, `ink-2`; `clock`, or `off` without a connection) and the time in 500 13/18 `ink`; where there is no time (New client offline), the word "Offline". Its target is 44 high (8 above and below). Measured: 72.5 × 28 with "10:42", 80.8 × 28 with "Offline".
- A press on the sign opens the toast again.
- The sign leaves at once when the content is fresh. A coach who closed the toast gets no "Back online." and no "Up to date.", on screen or read aloud (read).
- Motion: the sign's opacity over 240 ms (read). Reduced motion: 120 ms: proposed default, the file sets none of its own.

#### Place, and next to the other toasts

- It is in the toasts' stack, in the toasts' place: 9.59's "Place" and "Place on a phone, above a screen's own buttons".
- It is the top card and does not count toward the two toasts (9.59). A save's toast is below it, nearest the bottom.
- While a failed or warning toast shows, the status toast is folded to its small sign, so there are never three cards by themselves (read). When that toast leaves, the status toast opens again unless the coach had closed it.
- Measured at 390x844: on Today the toast ends 8 above "Skip" and "Review check-in"; with a save's toast, the sign (72.5 × 28) stands 8 above the save's toast (268.9 × 86). On Clients and the Plan page the toast ends 28 above the dock. In 150 runs (Today, Clients, Plan page and New client at 390, 1440, 360, 720 and 195 wide, light and dark, open, closed, with a save's toast, fresh) nothing of the stack lay over a button of the screen or of the dock.
- On Today on a phone the toast lies over the lower right of the client card until it is closed (measured: 218.3 × 92 at 155.7, 606). That is accepted with the design.
- A press on the sign while a save's toast shows opens the status toast above the save's toast, and that toast stays (owner, 2026-12-25, O773: "Opens above the failed save (Recommended)"; read). Two cards then show by the coach's own press. When the status toast is closed again, or the save's toast leaves, the folding rule above holds again.

#### One for the whole app

- There is one status toast, never one per screen or part. No connection wins over a failed refresh.
- Going to another screen keeps it, or its sign, as it was: open stays open, closed stays closed. Its time becomes the new screen's. If the new screen has nothing old and there is a connection, it leaves without "Up to date.": proposed default.
- An old part shows its own time after its title, 8 after it: a 12 px `clock` (stroke 2.2) and the time, 500 12/16 `ink-2`, gap 4, with no button; opacity over 240 ms (read). It is not a control and takes no press. A part with no title row shows its time at its top right: proposed default.
- Without a connection no part shows its own time: the toast or the sign says it once (read).
- Sign-out removes the toast and the sign with everything else: proposed default, not asked.
- Several tabs: each tab has its own, from its own reads; closing it in one tab does not close it in another (owner, 2026-12-25, O774: "Each tab has its own (Recommended)").

#### While there is no connection

What a screen switches off does not change with this section: Inbox's "Mark all read", mark buttons and swipe (Inbox 5.2), Account's unit choices (Account, state 7), the check-in's "Get verdict" alert (check-in 5.12). Nothing on any page moves when the toast comes or goes: there is no offline row any more.

#### Motion

- In and out: the toast's own (9.59): from 16 px lower on the layout spring (492 ms), opacity over 240 ms; out the same way in 180 ms. A change of state swaps the toast in place (read: no cross-fade in the file).
- The stack's move when a toast or the sign comes or goes: 9.59's, by the height plus 8 on the layout spring.
- Reduced motion: 9.59's, opacity fades of 120 ms, no slide and no drag travel.
- No haptics and no sound of its own. It is a plain toast, so 9.59's Sounds switch applies to it as to every toast; it never vibrates.

#### Keyboard and reading aloud

| Part               | Name                                                                                                   | Role and state                                                        | Target  |
| ------------------ | ------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------- | ------- |
| The toast          | its two lines                                                                                          | no role; its words go to 9.59's hidden polite region, once per change | n/a     |
| "Try again"        | "Try again"                                                                                            | button; `aria-disabled` and "Trying…" while it repeats                | 44      |
| Close              | "Close"                                                                                                | button                                                                | 44      |
| The small sign     | "Last updated {time}. Show details"; without a connection "Offline. Last updated {time}. Show details" | button                                                                | 44 high |
| The time on a part | "Last updated {time}" (proposed default; the file has the bare time)                                   | none; the clock is hidden from reading                                | n/a     |

- It never takes the focus when it comes or changes (read; tried in the file).
- In the Tab order it is in the toasts' region, before a save's toast; inside it, Close comes before "Try again" (read: the file's order).
- Escape with the focus in it closes it and the focus goes to the small sign (tried). Enter or Space on the sign opens the toast and the focus goes to its first button (tried).
- When it leaves by itself while it has the focus, the focus goes as 9.59 says. If it folds to the sign while it holds the focus, the focus goes to the sign; if it becomes "Back online." or "Up to date.", the focus goes back to where it came from: proposed default.
- Text at 200% (drawn as the browser's zoom on a 390 wide phone, 195 wide): the words wrap, measured 163 × 148 for an old screen, 163 × 94 for no connection and 163 × 186 for old parts; still 8 above Today's buttons and no sideways scroll. The screens themselves are not drawn under 360.
- Contrast: 9.59's "A toast that stays". The sign uses the same fill and `ink`.

#### Data and platform

- The time is when that read last worked in this app session. It is not kept across a reload: after a reload, with nothing fetched, the screen is a first load (9.61): proposed default (open point 65).
- Which reads count, and the app's own repeats before anything shows: 9.61, "Data and platform".
- React Native: not drawn. The toast is 9.59's on native (`@tamagui/toast`, swipe down); the sign is a pressable view at the stack's place.
- Not to copy from the file: its fixed time "10:42"; the shortened times of its Play buttons; Clients on a computer with the older narrow rail; the save's toast drawn without the page colour under its glass; the page colour under "Back" and "Fresh", which keep the glass alone (9.59).

**Acceptance.** A screen follows this section when a refresh that still fails after the app's own repeats, and a lost connection of 4 s or more, are said by this one toast, its small sign and an old part's time, and by nothing else; when closing it leaves the small sign for as long as the content is old; when no old number is on screen without the toast, the sign or its own time beside it; and when nothing on the page moves as it comes and goes.

**Truth check.** The read values were compared with the file's script and CSS on 2026-12-25. The measured boxes are from the file in headless Chromium at 390x844, 1440x900, 360x780, 720x450 and 195x422, light and dark, with 0 script errors and no sideways scroll. Close, Escape, the sign and "Try again" were tried in the file with the keyboard. Not checked: a real phone, Safari and Firefox, a screen reader, the drag with a finger, the motion frame by frame, the words' contrast read from pixels (it is computed from the tokens; only the edge in the dark was read from pixels).

## 10. Motion system

Two spring families: the **control spring** for controls and layout, and the **card spring** for the card stack. One slow-motion factor `k` multiplies every duration (1 normally; the prototype's 5x control sets 5). Reduced motion follows section 10.6.

### 10.1 Springs

The prototype samples a damped spring (mass 1) into a CSS `linear()` curve of 41 points so it settles once. Its function:

```
w0 = sqrt(stiffness); z = damping / (2 w0); wd = w0 sqrt(1 - z²)
f(t) = 1 - e^(-z w0 t) (cos(wd t) + z w0 / wd sin(wd t))
end = last t (steps of .004 s, up to 1.5 s) where |1 - f(t)| > .002, plus .004
```

Where `linear()` is not supported the fallback curve is `cubic-bezier(.3,1.3,.55,1)`.

| Spring  | Stiffness | Damping | Settles in (computed) | Overshoot (computed) | Used for                                                                                | React Native                                   |
| ------- | --------- | ------- | --------------------- | -------------------- | --------------------------------------------------------------------------------------- | ---------------------------------------------- |
| Control | 380       | 32      | 416 ms                | 1.1%                 | Thumbs (run over 390 ms), press release (420 ms), rail cursor, token icons, rising text | `withSpring({stiffness: 380, damping: 32})`    |
| Layout  | 260       | 28      | 492 ms                | 0.4%                 | Tokens moving to new places, token and dock entrances, the ring's flight to the hero    | `withSpring({stiffness: 260, damping: 28})`    |
| Turn    | 240       | 24      | 512 ms                | 2.1%                 | The card turning over (phone)                                                           | `withSpring(1, {stiffness: 240, damping: 24})` |

The control spring's curve is applied by CSS over fixed durations: 390 ms for thumbs, cursor and rising text, 420 ms for the press release. React Native's physical `withSpring({stiffness: 380, damping: 32})` settles in 416 ms (computed), so it does not match those clips frame for frame; whether native uses the physical spring or `withTiming` with the sampled curve over 390 and 420 ms is not specified in the prototype (open point 31). The script runs the layout and turn springs at their own settle times. The v5 notes give the layout spring as "about 440 ms"; the file's function computes 492 ms, and the file wins.

**Card spring:** `cubic-bezier(.3,1.4,.5,1)` over 440 ms, one small overshoot: peak 1.053 (5.3%) at 244 ms (computed). Used for the stack's depth steps, snap back after a drag, the stage light's return, the empty note's scale and the done stamp. The designers' notes give React Native `withSpring({stiffness: 220, damping: 18})`; computed with the file's own spring function, that spring overshoots 9.1% and settles in 668 ms, so it is a different motion. The file's motion is the curve: on React Native `withTiming(target, {duration: 440, easing: Easing.bezier(.3, 1.4, .5, 1)})` reproduces it exactly.

### 10.2 Durations and easings

| Token          | Value                           | Used for                                                 |
| -------------- | ------------------------------- | -------------------------------------------------------- |
| `t-press`      | 80 ms                           | Press in, done stamp opacity                             |
| `t-fade`       | 140 ms                          | Label colour in segmented controls                       |
| `t-move`       | 240 ms                          | Opacity and colour changes, the scrim, most fades        |
| `t-ui`         | 390 ms                          | Thumbs, cursor, rising text, stroke width                |
| `t-rel`        | 420 ms                          | Press release                                            |
| `t-card`       | 440 ms                          | The card spring                                          |
| `sp-ui`        | the control spring's `linear()` | Control motion                                           |
| `sp-card`      | `cubic-bezier(.3,1.4,.5,1)`     | Card motion                                              |
| `out` (CSS)    | `cubic-bezier(.16,1,.3,1)`      | Ring arc, stroke width, chart wipe, done check, sheet in |
| `OUT` (script) | `cubic-bezier(.22,1,.36,1)`     | Script animations by default (220 ms), count roll in     |
| `IN` (script)  | `cubic-bezier(.5,0,.9,.4)`      | Count roll out; the same curve closes the sheet          |

The CSS `out` and the script's `OUT` are two different curves in the file; keep each where the file uses it.

**The default curve.** A CSS transition that names no timing function runs on `ease`, `cubic-bezier(.25,.1,.25,1)`. That is the curve of every opacity, colour, background and shadow transition in this doc that gives a duration and no curve (`t-move`, `t-fade` and the 500 ms light crossfades say `linear` where they are linear). React Native: `Easing.bezier(.25, .1, .25, 1)`. The script's own animations default to `OUT` (220 ms) unless they say otherwise.

### 10.3 Press

Section 9.2. Scale .96, in 80 ms `ease-out`, back over 420 ms on the control spring. It answers on pointer down, well inside 100 ms. React Native: `Pressable` plus `withSpring`.

### 10.4 Counts that roll

A changed number rolls: the old figure leaves by 80% of its height while fading out (200 ms, `IN`), the new one arrives from 80% on the other side while fading in (260 ms, `OUT`). A falling count rolls down, a rising one rolls up. The first value, and any value set before the screen is ready, appears without a roll. The roll box is `display: inline-block; overflow: hidden; vertical-align: bottom`. The new figure is in the flow and sets the box; the old one is absolutely placed over it at its top left. So the travel is clipped to the figure's own line box, the box takes the new figure's width at once when the roll starts (no width animation: 9 → 10 widens at the first frame), and a wider old figure is clipped to the new width while it leaves. React Native: two stacked `Animated.Text`.

### 10.5 Moves between places

Elements that change place animate from where they were (first, last, invert, play) on the layout spring. New arrivals fade and scale in from .5 over 300 ms (`OUT`). The Today doc lists each moment.

### 10.6 Reduced motion

On when the system asks for it (`prefers-reduced-motion: reduce`). Fades and cuts only, nothing left hidden:

- Only opacity, background colour, colour and visibility transition, over 120 ms, with no delay. All CSS animations are off (the sky's pools stop).
- Script animations keep only their opacity keyframes, over 120 ms `linear`, no delay; an animation with no opacity is skipped.
- A press dims to opacity .8 and does not scale.
- Chart wipes are off; charts show at once.
- Scrolling to a control is instant, not smooth.
- Screen-specific rules (the card turn becomes a 120 ms crossfade, the done moment an immediate update) are in the Today doc.

React Native: `useReducedMotion()`.

### 10.7 Haptics

The prototype cannot express haptics. **Ruled (O200):** five moments, nothing else. The done moment (the stamp lands): the system "success" pattern. The ring settling as the hero on a cleared day: one light tap. A wrong password or code (with the shake): the system "error" pattern. A form succeeding (the check draws in the button): "success". The scrubber: one selection tick each time the bubble's word changes (proposed default, O200; no approved file draws it). None for the turn, skip, a filter change or opening a client. Haptics follow the phone's own setting; nothing on the web except the web toast (ADR-0030 amendment). Open check: whether the app already has Expo's haptics module was not verified; if not, adding it is a dependency for the owner to approve.

### 10.8 Form motion

Introduced by auth. Each moment's look is in section 9; this is the list.

| Moment                  | Values                                                                                                                                   | React Native                                                           |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| Field focus             | Fill `well` → `field` 240 ms; ring cuts in; label colour 140 ms `linear` (9.11)                                                          | `interpolateColor` on a shared value from `onFocus` / `onBlur`         |
| Error line arrives      | Fade in and drop from −4 px, 240 ms `OUT`; the panel resizes (9.10)                                                                      | `entering` fade plus `translateY`; layout spring for the panel         |
| Panel resize            | Height and top edge from the old box to the new, layout spring 492 ms (9.10)                                                             | `withSpring({stiffness: 260, damping: 28})` on height and `translateY` |
| Panel content exchange  | Old out 100 ms `linear` sliding 16 px; new in from 100 ms on the layout spring from 16 px; height on the layout spring throughout (9.10) | Keyed children with `exiting` / `entering`, animated height            |
| Reveal                  | Slash `stroke-dashoffset` 0 ↔ 22, 240 ms `cubic-bezier(.16,1,.3,1)` (9.12)                                                               | `useAnimatedProps` on the path                                         |
| Code digit arrives      | Scale .5 → 1 and fade in on the control spring (416 ms); 28 ms apart when several land at once (9.13)                                    | `withSpring({stiffness: 380, damping: 32})` per cell, `withDelay`      |
| Caret in the empty cell | Blinks every 1.1 s, `steps(1)` (9.13)                                                                                                    | `withRepeat` of an opacity step                                        |
| Primary waits           | Label roll; arrow out 140 ms; label 14 px on the control spring curve over 390 ms; band every 1100 ms `cubic-bezier(.4,0,.2,1)` (9.14)   | `withRepeat(withTiming)` on a `LinearGradient`                         |
| Primary succeeds        | Label out 140 ms; check draws 240 ms `cubic-bezier(.16,1,.3,1)` after 140 ms (9.14)                                                      | `withDelay` and `strokeDashoffset`                                     |
| Wrong answer            | Shake 0, −6, 5, −3, 2, 0 px over 360 ms `cubic-bezier(.3,.7,.4,1)` (9.15)                                                                | `withSequence` on `translateX`                                         |

Reduced motion (section 10.6): no shake, no slide, no band, no panel resize; colour and opacity changes keep their 120 ms fade, and nothing is left hidden.

### 10.9 List motion

Introduced by Clients. Each part's look is in 9.16 to 9.20; this is the list, at `k = 1`.

| Moment                                  | Values and order                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | React Native                                                                                                       |
| --------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Rows arrive (first entrance)            | The first 16 rows in list order, 28 ms apart: from opacity 0, `translate: 0 8px`, `scale: .96` to rest, on the layout spring (492 ms). Later rows appear without it. The end-of-list line fades in over 240 ms, starting `min(16, rows) × 28 + 120` ms in                                                                                                                                                                                                                                                                                                                                                   | `entering` with `withDelay(i × 28, withSpring({stiffness: 260, damping: 28}))` on the first 16 items               |
| Re-flow (search, chip or order changes) | In order, so nothing crosses a row that is still fading: (1) rows that leave fade out over 90 ms `ease-out` while scaling to .96 over 140 ms `out`, and are removed at 160 ms; (2) 70 ms in, rows that stay slide to their new place over 240 ms on `out` (`cubic-bezier(.16,1,.3,1)`); (3) new rows fade in from opacity 0 and `scale: .96` over 260 ms `OUT`, also 70 ms in. The end-of-list line holds at opacity 0 for 60% of 420 ms, then fades in (`linear`). If the list was scrolled past its title, it first returns to the top with the plate still pinned. Only rows in the page move (about 20) | `LinearTransition` (240 ms), `FadeOut.duration(90)`, `FadeIn.delay(70).duration(260)` on the recycled list's items |
| Empty note arrives                      | The empty note (9.7) after a re-flow empties the list: opacity over 240 ms, scale .96 → 1 over 440 ms on the card spring                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | `entering` fade plus scale                                                                                         |
| Waiting row lands                       | Opacity .3 → 1 over 240 ms `OUT`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | `withTiming`                                                                                                       |
| Row press                               | Scale .98, in 80 ms `ease-out`, back over 420 ms on the control spring curve; under a finger after a 70 ms wait; any scroll cancels                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | `Pressable` with `unstable_pressDelay={70}`, or a Gesture Handler tap                                              |
| Lens                                    | `transform` 390 ms on the control spring curve; a jump of more than one viewport cuts; opacity 240 ms (9.16)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | `withSpring({stiffness: 380, damping: 32})`, no animation on a far jump                                            |
| Search plate pins                       | Glass `g1` → `g3` as a cut; shadow over 240 ms (9.17); only where a column scrolls under it (Clients under 1024, O290)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Mount the `BlurView` on pin                                                                                        |
| Clear button                            | Opacity 240 ms; scale .6 → 1 over 390 ms on the control spring curve (9.17)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | `withSpring` on scale                                                                                              |
| Key cap                                 | Opacity 140 ms (9.17)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | `withTiming`                                                                                                       |
| Scrubber                                | Shows on scroll (opacity 240 ms), hides 1400 ms after; thumb width and colour 140 ms; bubble opacity 140 ms, scale .8 → 1 over 390 ms on the control spring curve (9.19)                                                                                                                                                                                                                                                                                                                                                                                                                                    | Gesture Handler `Pan`, `scrollToOffset({animated: false})`                                                         |
| Counts and the sort label               | The roll (10.4): old out 200 ms `IN`, new in 260 ms `OUT`, 80% of the height; a falling count rolls down, a rising one or a new word rolls up                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Two stacked `Animated.Text`                                                                                        |
| Weigh-in chart                          | Draw-in 520 ms on `out` after 120 ms (9.18)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | `strokeDashoffset`                                                                                                 |
| Open and back                           | The open-client move, layout spring 492 ms (9.20)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | `withSpring({stiffness: 260, damping: 28})` on the box                                                             |

Reduced motion (section 10.6): no entrance; rows that leave go at once; rows that stay jump; new rows fade in over 120 ms; counts and labels crossfade over 120 ms; no chart draw-in; the lens and the scrubber cut; open fades in over 120 ms and back is a cut (9.20).

### 10.10 Keyframe timing (how a curve meets the keyframes)

Two kinds of animation in the files, and the curve means a different thing in each:

- **CSS `@keyframes` animations** apply their timing function to each segment between keyframes. The token pop (9.4), the ring's bump and bloom and the hero's (9.5), the sky's drift, the skeleton's breath, the caret's blink and the waiting band are of this kind. A segment's duration is its share of the whole: the pop, 1.16 at 35% of 420 ms, runs 147 ms up and 273 ms down, each on the full control spring curve. React Native: `withSequence` of one `withTiming` per segment, each with the curve.
- **Web Animations** (`element.animate(keyframes, {easing})`, the script's `anim()`) apply the curve once to the whole animation, with straight lines between keyframes inside it. The nudge, the turn, the card's dip, the shake, the panel resize, the ring's flight, every entrance and the open-client move are of this kind. React Native: one progress value driven by the curve, mapped through the keyframes with `interpolate`.

### 10.11 Page motion (client page)

**Since O402:** the moments below that name Journey (the chart tween between Overview and Journey, the plot's height change) describe v3. The figure is Overview's alone now; Progress's moments are the client page doc 7.11.

Introduced by the client page. Each part's look is in 9.18 and 9.21 to 9.26; the order of each moment on the page is in the client page doc, section 7. At `k = 1`. "Rise" is the script's `rise()`: opacity 0 and `translateY(12px)` (8 where stated) to rest on the layout spring (492 ms, its `linear()` curve), as a Web Animation filled backwards (10.10).

| Moment                      | Values                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | React Native                                                                                      |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Steps deal in               | Each plate from `translateY(46%) scale(.94)`, opacity 0, to its depth: `transform` on the card spring (440 ms `cubic-bezier(.3,1.4,.5,1)`), opacity 240 ms; the back plate first, released at `80 + (n - 1 - d) × 70` ms after the moment starts                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | `withDelay` per plate, `withTiming(440, Easing.bezier(.3, 1.4, .5, 1))`                           |
| Calm line arrives           | Rise from 12 px, 80 ms in (on a page's entrance); rise from 8 px at once after the last step is done                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | `entering` fade plus `translateY`, layout spring                                                  |
| Step done                   | 0 ms: the stamp to opacity 1 over 80 ms and from `scale(.3)` to 1 over 300 ms on the card spring curve; its check draws (`stroke-dashoffset` 30 → 0) over 240 ms on `out` after 60 ms; the sweep jumps to opacity .9 and crosses (`translateX(-110%)` → `290%`) over 520 ms `cubic-bezier(.4,0,.2,1)`; the plate's contents fade to .25 over 240 ms. 260 ms: the plate flies to the state icon in the pinned bar: `translate` to the icon's centre (the plate's top centre lands on it), `scale(.1) rotate(8deg)`, opacity 0, over 360 ms `cubic-bezier(.55,-.15,.75,.3)`, above the other plates (z-index 30). 480 ms: the new state is drawn (the words roll, the icon pops 1.16 at 35% over 420 ms, the light behind the glass crossfades over 500 ms `linear`), the next plate steps forward on the card spring, the stack's height moves on the layout spring (492 ms), the figure rolls and the chart tweens. 700 ms: the old plate is removed | `withSequence`/`withDelay` per layer; the plate's flight one progress value through `interpolate` |
| Stack height                | When the stack's height changes, from the old to the new height on the layout spring (492 ms), clipped while it moves                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | animated `height` with `withSpring({stiffness: 260, damping: 28})`                                |
| Pinned bar pins             | Fill `bar` over 240 ms, blur as a cut, the row's shadow over 240 ms, state and peek crossfade 240 ms (9.22)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | `withTiming(240)` on opacity; `BlurView` mounted on pin                                           |
| Section change              | (1) the section's own blocks leave: opacity 1 → 0 and `translateX(-dir × 12px)` over 90 ms `cubic-bezier(.5,0,.9,.4)` (`dir` 1 moving right through the sections, −1 left); (2) at 90 ms the new content is placed; a region that appears or goes (the steps, the figure) folds: height, opacity, top margin and top padding from 0 or to 0 on the layout spring (492 ms), clipped; the chart tweens where it stays; the new blocks arrive from `translateX(dir × 24px)` and opacity 0 on the control spring (416 ms, its `linear()` curve, run at its settle time, not 390); if the page was scrolled past the name it is set back so the name's bottom is 44 under the top, keeping the bar pinned. The thumb slides (9.1)                                                                                                                                                                                                                         | keyed children with `exiting`/`entering`; `LinearTransition.springify()` for the folds            |
| Chart tween                 | Every drawn value (32 line points, the end dot, the goal line's height and opacity, both paths, the three marks, the goal dot, the Journey layers' opacity) moves from old to new on the layout spring over 492 ms (sampled per frame from the spring function, 10.1); the caption rolls (10.4); the time labels fade in over 240 ms after 120 ms (`OUT`); the plot's height moves over 492 ms on the layout curve                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | a derived Skia `Path` from interpolated points, or `useAnimatedProps` on SVG paths                |
| Range change                | The chart tween; the range thumb slides (9.1); the caption rolls                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | as above                                                                                          |
| Menu                        | Phone: the sheet's in and out (9.6). Desktop: from `scale(.94)` at its top right corner and opacity 0, in 400 ms `out` (transform) and 240 ms (opacity); out 180 ms `cubic-bezier(.5,0,.9,.4)`; then hidden                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | `withTiming` on scale and opacity                                                                 |
| A different client in place | Desktop with a page open: the content fades toward 0 over 240 ms (default `ease`); at 120 ms the new client's page is placed and enters as on open (steps deal, rises); at the same time the glass dips to `scale(.985)` at 30% and back over 416 ms `ease-out` (one Web Animation)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | `withSequence` on scale; opacity `withTiming`                                                     |

Reduced motion (10.6): no deal, rise, fold, slide, dip, flight or chart tween; the chart is drawn at once; a done step goes and the new state shows at once; colour and opacity changes keep their 120 ms fade, and nothing is left hidden.

### 10.12 Inbox motion

Introduced by the Inbox. Each part's look is in 9.3, 9.28 and 9.29; the order of each moment is in the Inbox doc, section 7. At `k = 1`.

| Moment                          | Values                                                                                                                                                                                                                                             | React Native                                                                  |
| ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Rows arrive                     | 10.9's first entrance (28 ms apart, the first 16, layout spring), also on arriving from another dock item                                                                                                                                          | as 10.9                                                                       |
| Re-flow                         | 10.9's, with new rows waiting 150 ms (9.28); the tray's height 240 ms on `out` after 70 ms; an emptied tray fades over 160 ms `ease-out`                                                                                                           | `LinearTransition`, `FadeOut.duration(90)`, `FadeIn.delay(150).duration(260)` |
| Mark read                       | colour and weight 240 ms (default `ease`); the dot opacity and scale to .4 over 240 ms; each row delayed `min(i, 15) × 28` ms for "mark all"; counts roll; under "Needs action" the rows leave by the re-flow `240 + min(n - 1, 15) × 28` ms after | `withDelay` per row, `withTiming(240)`                                        |
| Mark button, hovered or focused | seat fill and edge 240 ms; dot and check opacity 240 ms, scale over 390 ms on the control spring curve                                                                                                                                             | `withTiming`, `withSpring({stiffness: 380, damping: 32})`                     |
| Swipe                           | follows the finger; seat by formula; armed pop 1.16 at 35% over 420 ms (control curve, per segment); return 440 ms card spring (9.28)                                                                                                              | `Pan`, `withTiming(440, Easing.bezier(.3, 1.4, .5, 1))`                       |
| Dock count                      | roll (10.4); in and out opacity 240 ms, scale .4 → 1 over 390 ms (control curve); pop on a rise 1.16 at 35% over 420 ms (9.3)                                                                                                                      | two stacked `Animated.Text`; `withSequence`                                   |
| Status toast                    | the toast's own way in and out (9.59); nothing folds and nothing on the page moves (9.62)                                                                                                                                                          |
| 404 deal                        | each card from `translateY(46%) scale(.94)`, opacity 0, on the card spring (440 ms), opacity on the same curve (one Web Animation), at 80, 150 and 220 ms; the words rise 12 px on the layout spring at 300, 340, 380 ms (Inbox doc 7.9)           | `withDelay` per part                                                          |

Reduced motion (10.6): no entrance, slide, fold, pop or deal; rows that leave go at once; colours fade over 120 ms with no stagger; the swipe's return is a cut; the 404 fades in as one block over 120 ms.

### 10.13 Account motion

Introduced by Account. The photo button's look is in 9.30 and the position step in 9.31; the order of each moment is in the Account doc, section 7. At `k = 1`.

| Moment          | Values                                                                                                                                                                                                                     | React Native                                              |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| Upload starts   | the ring's opacity over 240 ms; the photo at .5; the badge's opacity over 240 ms and scale to .4 over 390 ms on the control spring curve                                                                                   | `withTiming`, `withSpring({stiffness: 380, damping: 32})` |
| Upload progress | the arc over 620 ms `cubic-bezier(.16,1,.3,1)` at each change                                                                                                                                                              | an animated `strokeDashoffset`                            |
| Upload done     | the arc closes; 420 ms later the photo to full strength (240 ms), the ring out (240 ms), the badge back; the button pops, 1.16 at 35% over 420 ms on the control spring curve, per segment (10.10: 147 ms up, 273 ms down) | `withSequence` of two `withTiming` steps                  |
| Upload failed   | the old photo or the initials back at once; the error line opens its own room on the layout spring (492 ms), with its opacity                                                                                              | an animated height                                        |
| Remove          | the photo's opacity to 0 over 240 ms, then the initials (a cut)                                                                                                                                                            | `withTiming(240)`                                         |
| Position step   | the sheet's (9.6); the photo follows the pointer with no easing                                                                                                                                                            | Gesture Handler `Pan`                                     |

Reduced motion (10.6): no pop; the arc cuts; fades over 120 ms; an error line appears at its full height and fades in over 120 ms.

### 10.14 Tools motion

Introduced by Tools. The parts are in 9.34 to 9.42; the order of each moment is in the Tools doc, section 7. At `k = 1`.

| Moment                  | Values                                                                                                                                                                                                                | React Native                                                   |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| Entrance                | the deck's blocks rise 12 px on the layout spring (492 ms), 40 ms apart; the dock or sidebar 120 ms after, on the first load only                                                                                     | `withDelay(i × 40, withSpring({stiffness: 260, damping: 28}))` |
| Changing calculator     | the plate's thumb (control spring); both panes to their new height on the layout spring; the new wells rise 12 px, 28 ms apart; the hero from 6 px below and the fold fade in over 240 ms `cubic-bezier(.22,1,.36,1)` | an animated height; `withDelay(i × 28, …)`                     |
| A number changes        | 10.4's roll; a cut while a slider is dragged; the results pane to its new height on the layout spring when a line wraps or leaves                                                                                     | two stacked `Animated.Text`                                    |
| A choice moves a slider | the knob's `left` and the filled part's ends over 390 ms on the control spring curve                                                                                                                                  | `withSpring({stiffness: 380, damping: 32})`                    |
| A slider held           | the knob to 1.14 over 420 ms on the control spring curve                                                                                                                                                              | `withSpring` on `scale`                                        |
| Custom pace             | the pace thumb's opacity to 0 over 240 ms                                                                                                                                                                             | `withTiming(240)`                                              |
| A warning or error line | its height from 0 with its opacity on the layout spring (492 ms); the hero's icon pops once, 1.16 at 35% over 420 ms on the control spring curve                                                                      | an animated height; `withSequence`                             |
| The working opens       | the fold's rows `0fr` to `1fr` on the layout spring, opacity 240 ms; the arrow turns 180° on the control spring (390 ms)                                                                                              | an animated height; `withSpring` rotation                      |
| Pinned                  | the `bar` fill and the shadow over 240 ms                                                                                                                                                                             | `withTiming(240)`                                              |
| BMI changes             | the marker's `left` over 390 ms on the control spring curve; the category rolls                                                                                                                                       | `withSpring`                                                   |
| Macro preset            | the bar's parts' `flex-grow` on the layout spring                                                                                                                                                                     | animated widths                                                |
| A step opens or closes  | 9.40: the body on the layout spring, opacity 240 ms; the chevron on the control spring                                                                                                                                | an animated height                                             |
| The guides panel        | the sheet's (9.6)                                                                                                                                                                                                     | the sheet's                                                    |

Reduced motion (10.6): no rise, glide, grow, pop, fold or turn; fades over 120 ms; numbers cut; inside the guides panel every transition is off and the accordion's bodies and chevrons fade over 120 ms, so the panel fades as one when it closes.

### 10.15 Check-in motion

Introduced by the check-in. The parts are in 9.43 to 9.51; the order of each moment is in the check-in doc, section 7. At `k = 1`.

| Moment                     | Values                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | React Native                                                   |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| Entrance                   | the deck's blocks rise 12 px on the layout spring (492 ms), 40 ms apart; the sidebar, or on the phone's finished page the dock, 120 ms after, on the first load only                                                                                                                                                                                                                                                                                                                                                                | `withDelay(i × 40, withSpring({stiffness: 260, damping: 28}))` |
| Adherence chosen           | the knob's `left` and the fill's width over 390 ms on the control spring curve; the stop's dot fades over 140 ms `linear`; the knob's first arrival from `scale(.5)` over 420 ms; the word rolls (10.4)                                                                                                                                                                                                                                                                                                                             | `withSpring({stiffness: 380, damping: 32})`                    |
| A problem                  | 9.11's error line (240 ms from −4 px); the well's edge over 240 ms; the pane resizes on the layout spring (9.10)                                                                                                                                                                                                                                                                                                                                                                                                                    | as 10.8                                                        |
| Get verdict                | 9.14's wait and check; 520 ms after the answer the form panel's content exchange (old out 100 ms `linear` 16 px, new in on the layout spring after 100 ms, height on the layout spring); the bar out (180 ms, 9.44) and the phone dock back (layout spring, opacity 240 ms); the state icon pops (1.16 at 35% over 420 ms, control spring curve, per segment); the trend's new segment (420 ms `OUT` after 200 ms) and dot (card spring after 480 ms); the Inbox count bumps to 1.3 at 35% over 420 ms (check-in doc, open point 2) | keyed children, `withDelay`, `withSequence`                    |
| Apply                      | the same wait and check; 520 ms after the answer the plate's new contents, the pane on the layout spring, the plate's opacity .4 → 1 over 240 ms (`OUT`)                                                                                                                                                                                                                                                                                                                                                                            | `withTiming(240)`; an animated height                          |
| Edit, earlier, later, next | the content exchange, its direction following the move; to the form, the bar in from 16 px below on the layout spring and the phone dock out (180 ms `cubic-bezier(.5,0,.9,.4)`)                                                                                                                                                                                                                                                                                                                                                    | keyed children                                                 |
| A save that failed         | the label rolls to "Try again"; the alert well in from −4 px over 240 ms (`OUT`) with the pane's resize; it scrolls clear of the bar 300 ms in                                                                                                                                                                                                                                                                                                                                                                                      | `entering` fade plus `translateY`                              |
| A section opens            | 9.40; it scrolls clear of the bar 260 ms in                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | as 9.40                                                        |
| Copy                       | the label rolls to "Copied" and back after 1,600 ms                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | two stacked `Animated.Text`                                    |
| Sheets                     | the sheet's (9.6)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | the sheet's                                                    |

Reduced motion (10.6): no rise, glide, grow, pop, draw, roll, slide or fold; the content exchange is a cut with a 120 ms fade; the waiting button sits at .8 with no band; scrolling into view is instant; inside the sheet every transition is off.

### 10.16 Plan motion

Introduced by the Plan screen. The parts are in 9.52 to 9.56; the order of each moment is in the Plan doc, section 7. At `k = 1`.

| Moment          | Values                                                                                                                                                                                                                                                                                       |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Arrival         | each top-level block from opacity 0 and `translateY(14px)` over 440 ms `cubic-bezier(.16,1,.3,1)`, `n × 45` ms apart, filled backwards                                                                                                                                                       |
| Light behind    | the state's light, opacity over 500 ms `linear`                                                                                                                                                                                                                                              |
| Bar pins        | at `scrollTop` over 56: `bar` fill and the shadow over 240 ms, blur as a cut, no crossfade                                                                                                                                                                                                   |
| Count           | from the shown value to the new over 150 ms, `1 − (1 − x)³`                                                                                                                                                                                                                                  |
| Changed option  | scale 1 → 1.06 at 35% → 1 over 420 ms, the curve `cubic-bezier(.3,1.3,.55,1)` on each keyframe segment (10.10); the letter disc turns `lens` at once                                                                                                                                         |
| Publish         | the stamp (72 px) to opacity 1 over 240 ms and from `scale(.3)` over 300 ms on the card spring curve, its check drawn over 240 ms `out` after 60 ms; the sweep at opacity .9 across from `translateX(-110%)` to `290%` over 520 ms `cubic-bezier(.4,0,.2,1)`; the content to .35 over 240 ms |
| Dialog          | 9.54                                                                                                                                                                                                                                                                                         |
| Stage line      | 9.56                                                                                                                                                                                                                                                                                         |
| Sheets and menu | 9.6, 9.25                                                                                                                                                                                                                                                                                    |

Reduced motion (10.6): no arrival, bump, roll, scale or sweep; colour and opacity changes take 120 ms; checks are drawn at once; counts jump.

## 11. Breakpoints and safe areas

| Width           | Layout                                                                                                                                                                                       |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| < 360 px        | Phone; the search plate's chips drop to 12 px text, `0 3px` padding, gap 4 (Clients); the section control in a pane drops to 12 px, `0 3px` (9.23)                                           |
| < 375 px        | Phone; the "this week" words beside the header ring are hidden                                                                                                                               |
| < 400 px        | Phone; the week group's gap drops to 6 and its left padding to 4; the header gap to 8                                                                                                        |
| < 1024 px       | Phone layout, centred, max width 520 (so 768 to 1023 shows the phone layout at 520)                                                                                                          |
| 1024 to 1279 px | Compact desktop: three columns 272 / flexible / 256, ring 88, panes start 196 px down                                                                                                        |
| ≥ 1280 px       | Desktop: three columns 372 / flexible / 356, ring 120, panes start 136 px down; inside the client page's pane, a main column and a 336 px side column of wells, gap 24 (client page doc 3.2) |

**Width, not input.** Layout follows the width only. Input changes little, and only where a file says so: hover looks follow `(hover: hover)` (the Clients row's hover is width-bound, 9.2); auth focuses Email on load only under `(hover: hover) and (pointer: fine)`; drag and throw use pointer events, so touch and mouse behave alike; the card turn is off at 1024 px and up whatever the input; a Clients row's press waits 70 ms only under a finger (`pointerType == 'touch'`). So an iPad in landscape or a touch laptop gets the desktop layout and its rules. Whether touch at desktop width should behave otherwise is not specified in the prototype (open point 32).

Design sizes: 390x844 (phone) and 1440x1000 (desktop). 1024 to 1279 was checked at 1100x760 by the designers. **Landscape, 320 px and zoom (ruled, O200: "No separate landscape design. Meets the accessibility re-flow rule.").** The iPhone and Android apps are locked to portrait; tablets rotate (proposed default, O200; no approved file draws it). The web on a short sideways phone shows the phone layout, the page scrolls up and down, and the card keeps a minimum height of 360 px (proposed default, O200; no approved file draws it). At 320 px the under-360 rules apply, 16 px gutters kept, and the phone token row shows the next four, then "+N" (proposed default, O200; no approved file draws it). At 200% zoom the page re-flows as if half as wide (a 1440 window shows the phone layout); no fixed height clips text; nothing scrolls sideways (WCAG 1.4.10).

Safe areas: the viewport is `viewport-fit=cover`. `safe-t = env(safe-area-inset-top, 0px)`, `safe-b = env(safe-area-inset-bottom, 0px)`. The phone screen is padded by `safe-t` at the top and `safe-b + 84px` at the bottom. The dock sits `safe-b + 12px` up; the sheet `safe-b + 8px`.

**The desktop shell (O281).** From 1024 px the desktop rows of the table above give way to the sidebar shell of section 9.33 as each screen is re-laid: the content starts at x 248, and Today's own width bands are in the Today doc (2.5). The rows stay until the build pull request moves the built shell.

Nothing scrolls sideways: the root clips overflow. Overscroll is off on the body. Scroll bars are thin and in `edge-lo`.

## 12. Accessibility

- **Touch targets:** 44 px or more everywhere. A control drawn smaller keeps a 44 px target through a transparent overhang (the phone filter tabs are 34 px tall with a 6 px overhang above and below; the turn glyph's seat is 28 px inside a 44 px button). Action buttons on the phone Today row are 46 px.
- **Focus:** `2px solid focus`, drawn inside the glass where its contrast is controlled (offset −3 px). On the web rings show on `:focus-visible` (the keyboard), except the field well, the search well and the active code cell, which show on any focus. How a ring is drawn on native (no `outline` there) and when it shows (a hardware keyboard only, or every focus) are not specified in the prototype (open point 24). On a lens button it is drawn in `on-lens` at −4 px. Segmented buttons and desktop rail rows −2 px; the turn button −6 px and round; inputs and choice options +1 px; the field well and the active code cell −2 px, shown on any focus, not only keyboard focus (9.11, 9.13).
- **Names:** every control has a name; icon-only controls carry `aria-label`. Key shortcuts are exposed with `aria-keyshortcuts` and `title`, never drawn as key caps, with one exception: the search plate's "/" key cap on desktop (9.17).
- **Live region:** a polite live region announces the result of each move (the Today and Clients docs list the phrases).
- **Long lists:** each row is a real button inside a `role="list"` named "Clients, N shown"; rows carry `aria-posinset` and `aria-setsize` because only rows near the viewport exist (9.16). Waiting rows are hidden from assistive technology.
- **Status is never colour alone:** each kind has an icon and words; done is a check on a filled token; the current client has a ring (phone) or the thumb and bold name (desktop), plus `aria-current`.
- **Decoration is hidden:** the sky, the stage light, icons beside text, and the stack's back cards (`aria-hidden`) are hidden from assistive technology.
- **Modal:** the sheet makes the screen behind `inert` and returns focus on close.
- **Reduced motion:** section 10.6.
- **Contrast:** the designers computed every text and control pair against the worst backdrop their model of the sky can make (pools at full strength, status light on top, glass with and without sheen; blur ignored). Their figures, at the approved base values (x1.00), not re-measured for v6; the figures for the values that ship (O265) are in the table after the form parts:

| Pair                                                           | Light   | Dark    | Needs |
| -------------------------------------------------------------- | ------- | ------- | ----- |
| Title, date, week text on the sky under the vignette           | 10.33   | 8.23    | 4.5   |
| Ink on far glass                                               | 12.24   | 8.41    | 4.5   |
| Secondary ink on far glass                                     | 6.87    | 6.14    | 4.5   |
| Ink on the sliding thumb                                       | 15.71   | 5.82    | 4.5   |
| Ink on the desktop token disc                                  | 14.73   | 6.89    | 4.5   |
| Ink on the token disc of the current row                       | 16.41   | 4.93    | 4.5   |
| Ink on the peek strip two back                                 | 11.45   | 6.49    | 4.5   |
| Secondary ink on the peek strip two back (the lowest)          | 6.42    | 4.73    | 4.5   |
| Ink on the top card                                            | 12.65   | 7.38    | 4.5   |
| Secondary ink on the top card                                  | 7.10    | 5.39    | 4.5   |
| Red flag label, icon, chart end marker                         | 5.33    | 5.32    | 4.5   |
| Overdue label, icon, chart end marker                          | 5.88    | 5.90    | 4.5   |
| Draft label, icon, chart end marker                            | 5.85    | 5.88    | 4.5   |
| Chart line on the top card                                     | 12.65   | 7.38    | 3     |
| Text on the lens                                               | 15.71   | 17.51   | 4.5   |
| Lens against far glass (ring arc, phone cursor, primary edge)  | 12.24   | 8.41    | 3     |
| Lens against the top card (done stamp)                         | 12.65   | 7.38    | 3     |
| Ink on a drag stamp                                            | 15.97   | 14.75   | 4.5   |
| Ink on the sheet                                               | 14.38   | 9.78    | 4.5   |
| Secondary ink on the sheet                                     | 8.07    | 7.13    | 4.5   |
| Ink in a field, on Cancel                                      | 15.78   | 7.93    | 4.5   |
| Unselected choice (placeholder: O256)                          | 8.85    | 5.78    | 4.5   |
| Ink on the choice thumb                                        | 16.68   | 5.54    | 4.5   |
| Ink in a well, desktop pane (estimated)                        | 11.2    | 11.3    | 4.5   |
| Secondary ink in a well, desktop pane (estimated)              | 6.3     | 8.2     | 4.5   |
| Ink in a well, card back (estimated)                           | 11.5    | 10.3    | 4.5   |
| Secondary ink in a well, card back (estimated)                 | 6.5     | 7.5     | 4.5   |
| Ink on the plan chip (estimated)                               | 15.4    | 6.9     | 4.5   |
| "Today is clear." on open sky under the round veil (estimated) | 7.3     | 6.5     | 4.5   |
| Muted done token, secondary ink on far glass (estimated)       | 6.87    | 6.14    | 3     |
| Turn glyph on its seat on the top card (estimated)             | about 7 | about 5 | 3     |

The form parts (9.10 to 9.14), from the auth designer's computed figures (round 1, same method; round 2 changed no colour except adding the asterisk):

| Pair                                                                 | Light                      | Dark                      | Needs                                                            |
| -------------------------------------------------------------------- | -------------------------- | ------------------------- | ---------------------------------------------------------------- |
| Ink on the form panel                                                | 12.24                      | 7.76                      | 4.5                                                              |
| Secondary ink on the form panel                                      | 6.87                       | 5.66                      | 4.5                                                              |
| Error sentence and icon on the form panel                            | 5.15                       | 5.59                      | 4.5                                                              |
| Ink in a well (typed value, code digits)                             | 11.15                      | 10.66                     | 4.5                                                              |
| Secondary ink in a well (label, reveal icon; placeholder: O256)      | 6.25                       | 7.78                      | 4.5                                                              |
| Ink in a focused field (value, label, caret)                         | 14.73                      | 6.40                      | 4.5                                                              |
| Secondary ink in a focused field (placeholder before O256)           | 8.26                       | 4.67                      | 4.5                                                              |
| Focus ring against the form panel                                    | 12.24                      | 7.76                      | 3                                                                |
| Label on the primary, also under the waiting band                    | 6.50                       | 11.34                     | 4.5                                                              |
| Error edge against its well (not relied on: the sentence carries it) | 2.64                       | 3.99                      | none                                                             |
| The required asterisk (`flag`) in a well, resting and focused        | about 5.9 (estimate, O200) | above 10 (estimate, O200) | 3 (as a symbol beside text); the build must measure at least 4.5 |

Rows marked "estimated" were derived from the computed rows, not run afresh. **The asterisk (ruled, O200):** `flag` stays as it is. The two figures are the design agent's arithmetic on flat fills, not measured. Open check: the build samples real pixels in both themes, resting and focused, and must show at least 4.5:1; the colour changes only if a measured value falls under that. Not covered: text while a card is dragged or mid-turn, the ring's figure during its bloom, disabled controls (exempt), decorative 1 px rules, and v6's 13 px phone tab text and 15 px phone button text (same colours as the rows above). A measured pass on each platform is part of building.

**The placeholder (O613, O620, O632, 2026-12-24; replaces O256's 60% in light).** It is `ink-2` at 88% in light and 60% in dark. Measured on real pixels of the built app, 390 and 1440: in light it reaches 4.5 on every field measured, resting and focused (the lowest was 2.68 at 60%). The lowest is Systolic on the vitals form, 390 at 20:00, at rest: 4.63, and 4.41 at 86%, which is why O632 went to 88%. Dark stays at 60% by the owner's choice of 2026-12-24, which leaves sign-in below 4.5 in dark: 4.14 at 390 and 3.61 at 1440 at rest, 3.20 and 2.63 in the empty focused field at midday. The check-in notes (5.02) and the search window (4.61) pass in dark.

**Recomputed for O265 (glass x0.50, blur x0.25, saturation x1.00).** Method: the designers' own, which the base figures above reproduce to within 0.1: the worst backdrop is the darkest pool (the 20:00 cool pool, mixed with white by `lm`, at `pool-a`) over `base` in light, with the glass without its sheen; and the 13:00 cool pool at .8 under the draft light at .55, with the sheen, in dark. The tint is laid over that, then thumb, field or well over the glass. Blur is ignored, so a real pixel can differ. Contrast is WCAG relative luminance. "Before" is the same model at x1.00. A figure marked **fails** is under its need (4.5, or 3 for large text and control edges). Not changed: the pairs that sit on the sky or on a flat fill (title, date and week text, the lens and its text, the drag stamp, "Today is clear."), because no tinted glass is under them. The figures are the model's; no pixels were measured. **Top glass (O549, 2026-12-24):** `g3` is no longer tuned, so the two rows on the sheet, which hold for every surface of 4's "Near" row, are back at the figures as drawn, and the drag stamp (a flat `g3` fill) is as its row above says. Measured on real pixels in the built app (2026-12-24; the calendar, the question dialog, the food sheet and the client page's menu, 390 and 1440, both themes, visible text only, a full dark slab under them, a light one in dark): the lowest text is 5.96 light (the question dialog) and 6.67 dark (the menu). The menu's lowest text was 2.05 light and 1.86 dark at half strength.

| Pair                                           | Light before | Light after    | Dark before | Dark after     | Needs |
| ---------------------------------------------- | ------------ | -------------- | ----------- | -------------- | ----- |
| Ink on far glass                               | 12.24        | 9.54           | 8.41        | 4.00 **fails** | 4.5   |
| Secondary ink on far glass                     | 6.87         | 5.35           | 6.14        | 2.92 **fails** | 4.5   |
| Ink on the sliding thumb                       | 15.71        | 12.01          | 5.89        | 3.58 **fails** | 4.5   |
| Ink on the desktop token disc                  | 14.73        | 11.31          | 6.94        | 3.77 **fails** | 4.5   |
| Ink on the token disc of the current row       | 16.41        | 13.27          | 5.00        | 3.39 **fails** | 4.5   |
| Ink on the peek strip two back                 | 11.45        | 9.21           | 6.51        | 3.57 **fails** | 4.5   |
| Secondary ink on the peek strip two back       | 6.42         | 5.16           | 4.75        | 2.61 **fails** | 4.5   |
| Ink on the top card                            | 12.65        | 9.72           | 7.39        | 3.78 **fails** | 4.5   |
| Secondary ink on the top card                  | 7.10         | 5.45           | 5.40        | 2.76 **fails** | 4.5   |
| Red flag label on the top card                 | 5.33         | 4.09 **fails** | 5.33        | 2.72 **fails** | 4.5   |
| Overdue label on the top card                  | 5.88         | 4.51           | 5.91        | 3.02 **fails** | 4.5   |
| Draft label on the top card                    | 5.85         | 4.49 **fails** | 5.89        | 3.01 **fails** | 4.5   |
| Lens against far glass                         | 12.24        | 9.54           | 8.41        | 4.00           | 3     |
| Lens against the top card                      | 12.65        | 9.72           | 7.39        | 3.78           | 3     |
| Ink on the sheet                               | 14.38        | 14.38          | 9.75        | 9.75           | 4.5   |
| Secondary ink on the sheet                     | 8.07         | 8.07           | 7.12        | 7.12           | 4.5   |
| Ink in a field, on Cancel                      | 15.78        | 12.02          | 7.96        | 4.02 **fails** | 4.5   |
| Unselected choice (before O256)                | 8.85         | 6.74           | 5.81        | 2.93 **fails** | 4.5   |
| Ink on the choice thumb                        | 16.68        | 13.75          | 5.59        | 3.59 **fails** | 4.5   |
| Ink in a well, desktop pane                    | 11.15        | 8.73           | 11.31       | 6.42           | 4.5   |
| Secondary ink in a well, desktop pane          | 6.25         | 4.90           | 8.25        | 4.68           | 4.5   |
| Ink in a well, card back                       | 11.52        | 8.88           | 10.31       | 6.12           | 4.5   |
| Secondary ink in a well, card back             | 6.46         | 4.98           | 7.53        | 4.47 **fails** | 4.5   |
| Ink on the plan chip (thumb on far)            | 15.71        | 12.01          | 5.89        | 3.58 **fails** | 4.5   |
| Muted done token, secondary on far             | 6.87         | 5.35           | 6.14        | 2.92 **fails** | 3     |
| Turn glyph (ink-2) on its seat on the top card | 8.38         | 6.42           | 4.50        | 2.61 **fails** | 3     |
| Ink on the form panel (mid glass)              | 12.65        | 9.72           | 7.39        | 3.78 **fails** | 4.5   |
| Secondary ink on the form panel                | 7.10         | 5.45           | 5.40        | 2.76 **fails** | 4.5   |
| Error sentence on the form panel (flag)        | 5.33         | 4.09 **fails** | 5.33        | 2.72 **fails** | 4.5   |
| Ink in a well on the form panel                | 11.52        | 8.88           | 10.31       | 6.12           | 4.5   |
| Secondary ink in a well on the form panel      | 6.46         | 4.98           | 7.53        | 4.47 **fails** | 4.5   |
| Ink in a focused field on the form panel       | 14.94        | 11.45          | 6.17        | 3.57 **fails** | 4.5   |
| Secondary ink in a focused field               | 8.38         | 6.42           | 4.50        | 2.61 **fails** | 4.5   |
| Focus ring against the form panel              | 12.65        | 9.72           | 7.39        | 3.78           | 3     |
| Asterisk (flag) in a well, the build target    | 4.85         | 3.74 **fails** | 7.43        | 4.41 **fails** | 4.5   |

## Open points

Values the prototype does not give. Each needs the owner's word or a designer's prototype before it is built. Points 1 to 17 were ruled by the owner on 2026-12-05 (O200) and are kept here, numbered, only so references to them still resolve.

1. Haptics: ruled (O200), section 10.7.
2. The solid glass fallback: ruled (O200), section 4.
3. The desktop and hero ring digit rule: ruled (O200), section 9.5.
4. Landscape, 320 px, 200% zoom: ruled (O200), section 11.
5. Right-to-left and Urdu: ruled (O200), section 5. Open check: whether the app has Urdu text today.
6. System text size: ruled (O200), section 5.
7. A tenant's brand colour: ruled (O200), section 2.
8. One field look: ruled (O200), sections 9.6 and 9.11.
9. The asterisk's contrast: ruled (O200), section 12. Open check: the measured figures.
10. Haptics on a wrong answer and a form's success: ruled (O200), section 10.7.
11. Haptics on opening a client and on the scrubber: ruled (O200), section 10.7.
12. The list tray and lens: ruled (O200), Clients' version is shared, section 9.16.
13. The weigh-in chart: ruled (O200), Today's values on both, section 9.18.
14. The no-data chart on Today's card: ruled (O200), section 9.18.
15. The chart with 2 to 7 weigh-ins: ruled (O200), section 9.18.
16. Tabular figures: ruled (O200), none anywhere, section 5.
17. Skeleton bar radius: ruled (O200), 8 everywhere, section 9.16.
18. Tuning the glass (4.1): the mechanism is built as one set of three multipliers (4.2), the same in both themes, not per theme, and with no in-app control; an in-app tuner panel is a possible follow-up, not built.
19. Blur on native: ruled (O409, iOS only): the values native Today ships (build log 1, PR 1 item 11): the system chrome material (mid) and sheet material (near) at intensity 100 under the Glass Deck tint, and the saturation (1.6, 1.7) is lost. Android's values are not ruled yet: O409 left Android out and O863 brings it back with the Capacitor app; on Android only the sky would blur, and that is not a ruling.
20. Fonts on native: the files to bundle (variable or static cuts) and the `fontFamily` and `fontWeight` mapping for 400, 500, 600 and 650 on iOS and Android (section 5).
21. Native text: the line-height rules that reproduce the measured boxes, and the stand-ins for `ch` max widths, `text-wrap: pretty` and `balance` and `overflow-wrap: anywhere` (section 5).
22. The sky on native: when the pools are re-placed and re-coloured while the app stays open, and whether a change animates (section 3).
23. Shadows, the light edge and the grain on native: ruled (O409): the recipes native Today ships (build log 1, PR 1 items 9 and 10): React Native `boxShadow` layers for the two-layer tinted shadows, the plain edge, the thumb highlight and the well's inset; the grain a tiled PNG rendered from the doc's SVG filter. Whether Android keeps the tint is not ruled yet (Android is back in with O863).
24. Focus rings on native: how they are drawn and when they show (section 12).
25. Disabled and read-only looks for the segmented control, field well, text area, choice and code cells (section 9.2). The multi-line field well is ruled (O200, section 9.6).
26. The soft keyboard: the dock and Clients' list are ruled (O409, 9.3): the dock goes away, the list's bottom padding is the keyboard's height plus 8. The sheet and auth's phone layout are still open (sections 9.6; auth doc).
27. The phone sheet: whether a drag down dismisses it (threshold, speed, motion), and whether the designers' "or a native sheet" stays (section 9.6).
28. The empty note: its title colour (`ink` on Today, `ink-sky` on Clients) and its wrapping rules (set on Clients, not on Today) (section 9.7).
29. Skeleton to content: one shared handover, or each screen its own (section 9.8). Today and auth are ruled (O200: placeholders only after 150 ms, held at least 400 ms on auth and not held on Today (owner, 2026-12-12), then a 240 ms fade under the entrance; Today doc 4.1, auth doc 7.1); Clients keeps its file's handover until ruled.
30. The chart on native: the area's and the dot's draw-in, and the no-data line's dash and gap in px (section 9.18).
31. The control spring on native: ruled (O409): the physical spring native Today ships (`withSpring({stiffness: 380, damping: 32, mass: 1})`, 416 ms), not the sampled curve (section 10.1; build log 1, PR A item 2).
32. Touch at desktop width: whether touch input should change any desktop rule (section 11).
33. Clients' list row text on the tray: the Clients file sets the name and trailing figure in `ink-sky` though they sit on far glass, where text is `ink` elsewhere (section 5, 9.16). The file does this; keep or change is the owner's call.
34. The weigh-in chart's caption on the client page: the client page file draws it 13/20 weight 400 (the Clients value) after O200 ruled Today's 12/16 500 for the shared chart, and draws the Clients area and baseline (9.18, "On the client page"). Which stands is the owner's call; until then O200's values are the build.
35. The rich text field's look: the client page file (approved after O200) draws a bordered `field` box with the label outside (9.26); O200 ruled the field well (9.11) as the one field look. Keep the file's box for rich text, or move it into the well, is the owner's call. The file is the approved look for this field until he rules.
36. Two symbols with two shapes: `left` (auth's arrow, the client page's chevron) and `plus` (Clients' 14-unit cross, the client page's 13-unit cross) (9.27). Which shape each name keeps in the build, or whether both stay as two names.
37. The rich text editor on iPhone and Android: it may need a new package, which needs the owner's word when the page is built; the web can use `contenteditable` (9.26).
38. The five-item dock in a short window: the desktop column is 368 px tall; a window shorter than that (plus room above and below) was not tested, and what the dock does then is not specified in the prototype (9.3).
39. Today, Clients and the client page with five dock items: only the dock itself was measured, on the Inbox file; those screens' own layouts were not re-opened (9.3).
40. The offline pill on Today and Clients: closed 2026-12-25 (O769). No screen has an offline row any more; the status toast says it (9.62).
41. The photo button on iPhone and Android: the photo library and camera pickers, a refused permission, HEIC photos, and whether picking and cropping need new packages (9.30, 9.31; Account doc, open point 4).
42. The upload ring: whether it follows the upload's real progress or fixed steps (the Account file fills it in three timed steps) (9.30; Account doc, open point 1).
43. The sidebar's brand: the drawing shows the word "GymOS"; whether it shows the coach's gym name (`Me.orgName`, shown by the shipped F6 sidebar, F7.11) or a tenant's brand instead is not specified in the prototype (9.33).
44. The sidebar in a very short window: under 384 px tall Account can no longer sit at the foot below Tools, and at 360 px the sidebar's content is 12 px taller than its box; scroll, hide the brand or tighten is not specified in the prototype (9.33; this replaces open point 38 for desktop).
45. Screens under 640 px tall in the sidebar shell: not checked by the designer (9.33; Today doc 2.5).
46. The page header on a screen with no date line: keep the 76 px block or close up to the title's 52 px (9.33).
47. Each screen's largest column widths under the wide-window rule (O283): set when the screen is re-laid for the sidebar (9.33).
48. The help button's look: Tools draws a 44 px far-glass button with a 20 px icon (9.41); the client page's round header button is a 28 px seat with a 16 px icon (9.21). Which one a help button takes in the build (Tools doc, open point 9).
49. The sheet's width from 1024 to 1279: Tools' guides panel is 372 wide there (measured at 1100x760); 9.6 gives 300 (Tools doc, open point 5).
50. Two shapes for `x` and for `target`: Tools' close button draws `x` as `M6.500 6.500l11 11M17.500 6.500l-11 11`, section 8's `x` (Clients) is `M6 6l12 12M18 6L6 18`; Tools' `target` has an inner circle of radius 4.5 and a plain dot, the client page's (9.27) radius 4 and a dot stroked at 2.6 (section 8). Which shape each name keeps, as with open point 36.
51. Two macro bars: the client page's (9.27: `ink` mixed at 85%, 45% and 20%, clipped, `role="img"` with its shares in words) and Tools' (9.39: `lens` at 1, .55 and .28, rounded parts at least 4 wide, hidden from assistive technology beside figures that say the same). Whether the build keeps one recipe or both is not specified.
52. The Goal part in client intake (9.42): the shipped intake's goal step already uses the same `GoalFields` and `PaceField`; how the part sits in the intake design (its place in the steps, the pane around it) is that screen's choice when it is drawn.
53. The Goal part's Maintain sentence: "Maintain keeps calories at TDEE. Move the slider to set your own." is the Tools file's; the shipped pace control has no Maintain sentence (`lib/pace-control.ts`). Keep it (a new sentence) or show the shipped helper.
54. Four icon names with new shapes on the check-in: `warn` (a triangle, where section 8's is auth's circle), `flag`, `scale` and `note` (a three-line note, where Today's is a speech bubble); the paths are in the check-in doc, open point 17. Which shape each name keeps, or whether the new shapes take new names, as open points 36 and 50.
55. The action bar on a real phone (9.44): the `--kb` keyboard rule was only simulated, and the bar's place was checked only in Chromium; Safari and an embedded web view are the build's check (check-in doc 4.2).
56. The sheet's width on desktop: ruled (O581), 372 (300 from 1024 to 1279), section 9.6. The Plan file draws 400.
57. Two arrivals: the Plan file's blocks rise 14 px over 440 ms on the `out` curve, 45 ms apart (10.16); the client page's rise 12 px on the layout spring (10.11).
58. A failure line in a dialog, read aloud (9.61): ruled 2026-12-25 (O722): the line is the dialog's description and `role="alert"`.
59. The toast that stays, when "Try again" fails again (9.61): ruled 2026-12-25 (O722): the button reads "Try again" again and the words do not change.
60. The mark on a narrow part (9.61): no longer applies. Ruled 2026-12-24 (steps down by width), then the mark itself was replaced by the status toast on 2026-12-25 (O769, 9.62).
61. A saved or plain toast with a button (9.59's 6 s): whether any is left once failures stay (9.61), and whether it keeps its timer.
62. The status toast's edge in the dark (9.62): ruled 2026-12-25 (O771): near glass in full, and the ring is `rule` in the dark. It still does not reach 3:1 (9.62, "The toast").
63. A screen's own offline sentence (9.62): ruled 2026-12-25 (O772): the fixed words everywhere; the check-in's and Tools' own offline sentences go.
64. The status toast at sign-out, with several tabs, and a press on the small sign while a save's toast shows (9.62): ruled 2026-12-25 (O773, O774): the press opens it above the save's toast; each tab has its own. Sign-out clearing everything is a proposed default, not asked.
65. The status toast's time after a reload (9.62): whether the time of the last update is kept across a reload is not specified. Proposed default: it is not kept.
