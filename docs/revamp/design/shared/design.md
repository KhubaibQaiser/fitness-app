# Glass Deck: shared parts

Every part that more than one screen uses, with the values needed to rebuild it pixel for pixel, motion included. Today is the first screen in this language ([`../today/design.md`](../today/design.md)); later screens reuse what is here and add their own parts to this file when the owner approves them. Auth ([`../auth/design.md`](../auth/design.md)) added the form parts in sections 9.10 to 9.15 and their motion in section 10.8.

**Source of truth.** The locked prototype, [`../today/prototype.html`](../today/prototype.html), wins wherever this text and the file disagree. For the form parts (9.10 to 9.15, 10.8) the source is the approved auth prototype, [`../auth/prototype.html`](../auth/prototype.html), which copies the Today tokens unchanged. Every value below is read from its CSS or JavaScript, or from the designers' notes where the file agrees. "Computed" means worked out from the file's own CSS or script (for example the settle time of a spring the script samples). "Measured" means read from the file's layout in a browser at the stated size. Nothing is estimated from a screenshot. Where the file gives no value, the text says "not specified in the prototype" and the point is listed under [Open points](#open-points).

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

### 2.1 Ink, status and surfaces

| Token     | Role                                                                     | Light                   | Dark                    |
| --------- | ------------------------------------------------------------------------ | ----------------------- | ----------------------- |
| `base`    | Sky floor, page background                                               | `#e4eceb`               | `#0a2329`               |
| `vig`     | Vignette at the top of the sky, the hero's veil                          | `rgba(228,236,235,.5)`  | `rgba(10,35,41,.62)`    |
| `ink`     | Primary text and lines                                                   | `#0c1f23`               | `#f4f8f7`               |
| `ink-2`   | Secondary text, inactive labels, captions                                | `#34494c`               | `#cad8d7`               |
| `ink-sky` | Text set straight on the sky (title, date, week text)                    | `#0c1f23`               | `#ffffff`               |
| `flag`    | Red flag text, icon, chart end marker                                    | `#a12f18`               | `#ffc7ba`               |
| `over`    | Overdue text, icon, chart end marker                                     | `#774600`               | `#ffd99f`               |
| `draft`   | Draft text, icon, chart end marker                                       | `#0a5c55`               | `#a3ecdf`               |
| `lens`    | Primary button, done token, badge, done stamp, ring arc, phone cursor    | `#0c1f23`               | `#f4f8f7`               |
| `on-lens` | Text and icons on the lens                                               | `#f2f7f6`               | `#061417`               |
| `focus`   | Focus ring                                                               | `#0c1f23`               | `#f4f8f7`               |
| `rule`    | 1 px rules, field edges, chart baseline                                  | `rgba(12,31,35,.13)`    | `rgba(255,255,255,.16)` |
| `arc`     | Week ring track                                                          | `rgba(12,31,35,.18)`    | `rgba(255,255,255,.14)` |
| `thumb`   | Sliding thumb, plan chip                                                 | `rgba(255,255,255,.75)` | `rgba(255,255,255,.13)` |
| `field`   | Inset fields, token disc (desktop), skeleton bars, Cancel, the turn seat | `rgba(255,255,255,.55)` | `rgba(255,255,255,.07)` |
| `hover`   | Hover fill (declared; no rule in the file uses it)                       | `rgba(255,255,255,.3)`  | `rgba(255,255,255,.05)` |
| `scrim`   | Behind the sheet                                                         | `rgba(20,44,50,.28)`    | `rgba(2,10,12,.5)`      |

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

### 2.4 Light colours (the colour behind the glass)

Each kind has a light colour `pc`. It is never used as text. It is mixed with white before use: `pcm = color-mix(in srgb, pc lm, white)`, where `lm` is `65%` in light (so 35% white) and `100%` in dark (unmixed). React Native has no `color-mix`: use pre-mixed constants.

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
4. **Grain.** An SVG noise tile, 160 by 160 px, at `grain-a` opacity: `feTurbulence type=fractalNoise baseFrequency=.9 numOctaves=2 stitchTiles=stitch`, then `feColorMatrix values="0 0 0 0 .5 0 0 0 0 .5 0 0 0 0 .5 0 0 0 .9 0"` (mid grey, alpha .9). The exact data URL is in the prototype. React Native: a tiled PNG.

**Where the light stands.** `hour` is the device clock in hours (minutes as a fraction), clamped to 5 to 22. `u = (hour - 5) / 17`. With the screen `w` by `h`, the sun pool rides a quadratic curve across the top: `p0 = (-.12w, .46h)`, `p1 = (.5w, .02h)`, `p2 = (1.12w, .46h)`, `point = (1-u)² p0 + 2u(1-u) p1 + u² p2`. The cool pool stands at `(w - x, .92h)`, where `x` is the sun's x. Both positions add 48 px to make up for the overhang. They are recomputed on load and on every resize; the prototype does not move them on a timer.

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
| Near, `g3` | `g3` | `blur(40px) saturate(1.7)` | `shadow-near` | yes        | The sheet                                                                                                                                                                                        |

**The light edge** (mid and near only, and the sides of a turning card): a 1 px ring drawn inside the surface's radius, `linear-gradient(140deg, edge-hi, transparent 34%, transparent 66%, edge-lo)`, masked so only the 1 px border shows. It is bright where light enters (top left) and faint where it leaves (bottom right). React Native: a 1 px `LinearGradient` ring.

**No blur available.** When the browser supports no `backdrop-filter`, mid and near glass take the near tint `g3` (solid, no blur). On Android below 12 every blurred surface is a solid tinted surface, the rule the app's blur surface already follows (ADR-0019 item 6, kept by ADR-0022). Reduce Transparency, high contrast and the "Solid bars" Account setting also switch to the solid fallback (ADR-0019 item 6, kept). How the solid fallback looks beyond "the `g3` tint" is not specified in the prototype.

**Thumb recipe** (every sliding thumb, the desktop rail cursor): `background: thumb; box-shadow: inset 0 1px 0 edge-lo, inset 0 0 0 1px edge`.

**Inset field recipe** (inputs, Cancel, the desktop token disc, skeleton bars): `background: field; box-shadow: inset 0 0 0 1px rule` for inputs, choice and Cancel; `inset 0 0 0 1px edge` for the token disc.

**Recessed well** (a level down, inside a glass surface): radius 16; padding 16 (12 above and below on the phone card's back, so `12px 16px`); `background: well`; `box-shadow: inset 0 2px 4px -1px well-sh, inset 0 -1px 0 well-lo, 0 1px 0 well-lip`. React Native: a `View` with the fill plus two 1 px `LinearGradient` strips (dark at the top inside, light at the bottom), since Android has no inset shadow; iOS can use an inset `boxShadow` on the new architecture.

**Raised chip** (a level up, the one thing above a well): height 24; padding `0 10px 0 8px`; radius 12; `background: thumb`; `box-shadow: inset 0 1px 0 edge-lo, inset 0 0 0 1px edge, 0 1px 2px well-sh`.

**Blur and motion.** Blur sits on mid and near glass only. While a finger is down only `transform` changes. `will-change: transform` exists only while a card is dragged or turning, never at rest (a standing `will-change` keeps a stale bitmap of the text and smears it). A turning card swaps its live blur for frozen glass (`g2f`); see the card turn in the Today doc.

## 5. Type

Two families, from Google Fonts in the prototype: Onest (weights 400 to 700 loaded) and Schibsted Grotesk (500 to 800 loaded), `display=swap`. Only three weights are used: 400, 500 and 650. The prototype loads them by URL; how the app loads and bundles the fonts on web, iOS and Android is a build concern for the foundation tasks (ADR-0022).

| Stack       | Value                                                                                           |
| ----------- | ----------------------------------------------------------------------------------------------- |
| `f-ui`      | `"Onest", system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif`    |
| `f-display` | `"Schibsted Grotesk", "Onest", system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif` |

Base: `400 16px/24px f-ui`, antialiased, no text-size adjust. Tabular figures are not used (they opened gaps in "12" and "19 Nov"). Letter spacing is 0 unless the table says otherwise. The one exception to the three weights is the required asterisk, at 600 (section 9.11).

| Role                                                   | Face    | Weight            | Size / line height (phone)                  | Desktop ≥ 1280                 | 1024 to 1279       | Tracking           |
| ------------------------------------------------------ | ------- | ----------------- | ------------------------------------------- | ------------------------------ | ------------------ | ------------------ |
| Screen title                                           | display | 650               | 24/28                                       | 32/36                          | 32/36              | -.02em             |
| Date under the title                                   | ui      | 400               | hidden                                      | 14/20                          | 14/20              | 0                  |
| Card name                                              | display | 650               | 32/36 (24/28 on a short card)               | 40/44                          | 32/36              | -.025em            |
| Card figure                                            | display | 650               | 48/48 (40/40 short)                         | 56/56                          | 48/48              | -.03em             |
| Card unit                                              | display | 650               | 20/24                                       | 20/24                          | 20/24              | 0                  |
| Body, reason line                                      | ui      | 400               | 16/24                                       | 16/24                          | 16/24              | 0                  |
| Caption, strip, notes, list rows                       | ui      | 400               | 14/20                                       | 14/20                          | 14/20              | 0                  |
| Kind label in the card strip                           | ui      | 650               | 14/20                                       | 14/20                          | 14/20              | 0                  |
| Name on the card back                                  | display | 650               | 16/20                                       | n/a                            | n/a                | -.01em             |
| Small label (chart, well heading, chip, timeline date) | ui      | 500               | 12/16                                       | 12/16                          | 12/16              | 0                  |
| Segmented control label                                | ui      | 500, 650 when on  | 14 (13 on phone filter tabs), line height 1 | 14                             | 13                 | 0                  |
| Dock label                                             | ui      | 500               | 12, line height 1                           | 12                             | 12                 | 0                  |
| Ring figure (44 px ring)                               | display | 650               | 16/1                                        | 56/1 (120 px ring)             | 40/1 (88 px)       | 0 (−.03em desktop) |
| Week text beside the ring                              | ui      | 400               | 12/16                                       | 14/20, total 650 20/24 display | 14/20, total 20/24 | 0                  |
| Token initials                                         | display | 650               | 14/1 ("+N" token 13)                        | 14/1                           | 14/1               | .02em              |
| Button                                                 | ui      | 500 (primary 650) | 15 on the phone Today row, 16 elsewhere     | 16                             | 16                 | 0                  |
| Empty note title                                       | display | 650               | 22/28                                       | 22/28                          | 22/28              | -.02em             |
| Empty note line                                        | ui      | 400               | 15/22                                       | 15/22                          | 15/22              | 0                  |
| Hero line                                              | display | 650               | 20/28 (its second sentence ui 400 16/28)    | same                           | same               | -.015em            |
| Sheet title                                            | display | 650               | 24/28                                       | 24/28                          | 24/28              | -.02em             |
| Drag stamp                                             | ui      | 650               | 16/20                                       | 16/20                          | 16/20              | 0                  |
| Field label (inside the well)                          | ui      | 500               | 12/16                                       | 12/16                          | 12/16              | 0                  |
| Field value and placeholder                            | ui      | 400               | 16/24                                       | 16/24                          | 16/24              | 0                  |
| Field helper line                                      | ui      | 400               | 12/16                                       | 12/16                          | 12/16              | 0                  |
| Field error line                                       | ui      | 500               | 14/20                                       | 14/20                          | 14/20              | 0                  |
| Code cell digit                                        | display | 650               | 24/28                                       | 24/28                          | 24/28              | 0                  |

Text set on the sky uses `ink-sky`. Text inside glass uses `ink` and `ink-2`.

## 6. Spacing

Scale: 4, 8, 12, 16, 24, 32. Phone gutter 16. Card padding 24 (32 on desktop at 1280 and up, 24 from 1024 to 1279). Between blocks on the card 16; between a label and its content 8; between wells 8. Desktop outer margin 24 (32 on the right), column gap 24 (16 from 1024 to 1279). Touch targets 44 or more.

Exceptions kept from the two source prototypes, all in the file: segmented controls use 4 px padding, 14 px side padding and a 6 px gap; the phone filter tabs 3 px padding and 6 px side padding; the dock 12 px above the safe area and 360 px wide; the stack step 36 px (`peek`) with a 5.5% scale per step; the plan chip `0 10px 0 8px`; drag stamps `8px 12px`; the skeleton's top padding 10.

## 7. Radii by role

| Role                                                                                       | Radius  |
| ------------------------------------------------------------------------------------------ | ------- |
| Large surfaces: card, skeleton, desktop rail tray, detail pane, stand-in panel, form panel | 28      |
| Sheet                                                                                      | 32      |
| Segmented control container / its thumb and buttons                                        | 22 / 18 |
| Phone filter tabs container / thumb and buttons                                            | 17 / 14 |
| Dock / its thumb and buttons, phone                                                        | 26 / 22 |
| Dock / its thumb and buttons, desktop                                                      | 28 / 24 |
| Desktop rail row and its cursor                                                            | 20      |
| Phone token (outer)                                                                        | 22      |
| Wells, buttons, inputs, text areas, `btn2`, the field well                                 | 16      |
| Phone action buttons on Today                                                              | 14      |
| Choice control in the sheet / its thumb and options                                        | 18 / 14 |
| Drag stamps, plan chip, code cells, the reveal button                                      | 12      |
| Skeleton bars                                                                              | 8       |
| Weigh-in move bar                                                                          | 2       |
| Token discs, the ring, the done stamp, the badge, the turn seat, dots                      | round   |

## 8. Icons

Inline SVG symbols on a 24-unit view box, `fill:none; stroke:currentColor; stroke-linecap:round; stroke-linejoin:round`. The stroke grows as the icon shrinks so the drawn weight stays near 1.5 px, the stem weight of Onest 500 at 14 px.

| Size  | Stroke | Used for                                                                                        |
| ----- | ------ | ----------------------------------------------------------------------------------------------- |
| 48 px | 2.4    | The check in the done stamp                                                                     |
| 24 px | 2.4    | The check drawn in a primary button on success (9.14)                                           |
| 24 px | 1.75   | The check in the empty note's disc                                                              |
| 22 px | 1.75   | Dock icons                                                                                      |
| 20 px | 1.75   | Default: buttons, token state icons, the reveal eye (9.12), the notice icon (auth)              |
| 16 px | 2.2    | Kind icon in the card strip, the turn glyph, the field error icon (9.11), auth's links and mail |
| 14 px | 2.2    | Well headings                                                                                   |
| 12 px | 2.75   | Token badge, weigh-in direction glyph                                                           |

Symbols in the file (paths are in the prototype): `flag`, `clock`, `doc`, `check`, `up`, `right`, `today`, `users`, `tools`, `turn`, `scale`, `note`, `ne`, `se`, `flat`, `user`. Auth added `left`, `warn`, `off` (no connection), `lock` and `mail` as symbols, and the reveal eye drawn inline (9.12), all on the same 24 grid and strokes (paths in [`../auth/prototype.html`](../auth/prototype.html)). Icons beside text are hidden from assistive technology.

## 9. Components

### 9.1 Segmented control (tabs, the dock, the sheet's choice)

- Container: `display:flex`, radius 22, padding 4, far glass (the dock is mid glass).
- Buttons: `min-height:44px`, padding `0 14px`, radius 18, gap 6, 14 px weight 500 in `ink-2`, no wrap. The active one (`aria-pressed=true`, `aria-current=page` or a checked radio) is `ink` at 650. A count inside a label stays `ink-2` at 500.
- One sliding thumb per control, absolutely placed: script sets its width, height and `translate()` to the active button's offset box. Radius 18. Thumb recipe (section 4). If nothing is active its opacity is 0.
- Motion: the thumb's `transform`, `width` and `height` move over 390 ms on the control spring curve (section 10.1). Label colour changes over 140 ms `linear`. On first layout and on resize the thumb jumps without a transition, then transitions return on the next frame.
- Hover (pointer devices only): label goes to `ink`.
- Focus ring: offset −2 px.
- React Native: one shared value per control, `withSpring({stiffness: 380, damping: 32})`.

### 9.2 Buttons

| Kind             | Recipe                                                                                                                                                                                                                                                           |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Action (`act`)   | Height 56, radius 16, flex centred, gap 8, weight 500. Disabled: opacity .4, no pointer events                                                                                                                                                                   |
| Primary (`a-go`) | `act` plus `background: lens; color: on-lens`, weight 650, `box-shadow: 0 1px 0 rgba(255,255,255,.3) inset, 0 8px 20px -8px rgba(0,0,0,.45)`. Trailing `right` arrow icon; on hover (pointer devices) it moves 3 px right over 240 ms `cubic-bezier(.16,1,.3,1)` |
| Quiet            | `act` on far glass (Skip, "Open Clients")                                                                                                                                                                                                                        |
| `btn2`           | `min-height:48px`, padding `0 24px`, radius 16, `lens` fill, `on-lens` text, weight 650 (the empty note's "Show all N")                                                                                                                                          |
| Cancel           | `act` on `field` with `inset 0 0 0 1px rule`                                                                                                                                                                                                                     |

**Press, one answer everywhere** (`data-press`): on pointer down the control scales to .96 within 80 ms, `ease-out`; on release it springs back over 420 ms on the control spring curve. Opacity changes take 240 ms. Text cannot be selected on a pressable. The press class is added on `pointerdown` and removed on `pointerup`, `pointercancel` and `dragend`; a disabled control does not press. Reduced motion: no scale; the control dims to opacity .8 while pressed. React Native: `Pressable` plus `withSpring`.

### 9.3 The dock

Floating glass, not a tab bar. Four items: Today (`today` icon), Clients (`users`), Tools (`tools`), Account (`user`). It is a segmented control with its own thumb, on mid glass with one difference: the dock's own rule sets its tint back to far glass `g1`, so it is `g1` tint with mid glass's blur (22, saturate 1.6), light edge and `shadow-near`.

| Value          | Phone (< 1024)                                                          | Desktop (≥ 1024)                                              |
| -------------- | ----------------------------------------------------------------------- | ------------------------------------------------------------- |
| Place          | Centred, `bottom: safe-area + 12px`                                     | Left edge 28 px (16 px from 1024 to 1279), vertically centred |
| Size           | `width: min(360px, 100% - 32px)`; measured 358 by 64 at 390 wide        | Width 84; measured 84 by 296 at 1440x1000                     |
| Direction      | Row                                                                     | Column                                                        |
| Radius / thumb | 26 / 22                                                                 | 28 / 24                                                       |
| Button         | `flex:1 1 0`, column, gap 4, `min-height:56px`, 12 px label, 22 px icon | `min-height:72px`, not flexed, radius 24                      |
| z-index        | 20                                                                      | 20                                                            |

Entrance: from `translate(-50%, 24px)` (phone) or `translate(-24px, -50%)` (desktop) and opacity 0, on the layout spring (section 10.1), 120 ms after the screen's entrance starts. Switching items moves the thumb like any segmented control. The selected item carries `aria-current="page"`. The landmark is named "Main". The phone screen keeps `84px` plus the bottom safe area clear under its content for the dock.

### 9.4 Avatar token

Initials only (client photos are not in the database; ruling O178). Two letters: the first letter of the first word and of the last word of the name, upper case; a one-word name gives its first two letters.

- Phone: a 44 px round disc on far glass, initials 14 px display 650, `.02em`. A 20 px `lens` badge at the top right (−4 px out) carries a 12 px kind icon for a red flag or a draft; an overdue client has none. Done: the disc fills with `lens`, the initials fade and a check (20 px) scales in; the badge scales out to .4 and fades.
- Desktop: a 40 px disc on `field` with a 1 px `edge` ring; no badge.
- State changes: background, colour and shadow over 240 ms; the state icon fades over 240 ms and scales from .4 on the control spring over 390 ms.
- Pop (when a client is done): a scale bump to 1.16 at 35% over 420 ms on the control spring curve.
- Loading: the disc goes to `field` with an `edge` ring; initials, icons and badge hidden.

### 9.5 The week ring

A round far-glass ring holding an SVG circle (`r = 19` in a `0 0 44 44` box, rotated −90° so it starts at the top), a track in `arc` and an arc in `lens` with round caps. The arc uses `pathLength = 100` and `stroke-dasharray: 100`; `stroke-dashoffset = 100 - 100 × done / total`. A full ring sets the dash array to 102 so it closes without a seam. A figure sits centred in the ring; the text beside it reads "of N" plus "this week" (phone) or "check-ins done this week" (desktop).

| Size   | Where                                    | Diameter            | Stroke (in 44 units, drawn px) | Figure                                                                 |
| ------ | ---------------------------------------- | ------------------- | ------------------------------ | ---------------------------------------------------------------------- |
| Small  | Phone header                             | 44                  | 3 (3 px)                       | 16 px display 650                                                      |
| Large  | Desktop ≥ 1280, right column             | 120                 | 3 (computed 8.2 px)            | 56 px, −.03em                                                          |
| Medium | Desktop 1024 to 1279                     | 88                  | 3 (computed 6 px)              | 40 px                                                                  |
| Hero   | The stage when the day is cleared, phone | `min(208px, 26dvh)` | 1.1 (computed 5.2 px at 208)   | `ring × .365` (computed 75.9 px at 208), −.03em, raised by `ring × .1` |
| Hero   | Desktop                                  | `min(224px, 26dvh)` | 1.1 (computed 5.6 px at 224)   | `ring × .464` (computed 103.9 px at 224)                               |

**The digit rule (phone header ring only):** one or two characters at full size; three digits at 13 px with `−.02em`; from 1000 the figure is written as thousands with one decimal ("1.0k", four characters) at 11 px with `−.02em` (ruling O181, "Shrink the digits"). The desktop and hero rings have no digit rule in the prototype (open point).

**Motion.** The arc moves over 620 ms `cubic-bezier(.16,1,.3,1)`. The stroke width changes over 390 ms on the same curve. A bump (when a check-in is done): scale 1.16 at 35% over 460 ms `cubic-bezier(.16,1,.3,1)`, with a bloom: a radial glow of the clear light (`pcm` of `#3fd98a`) 70% beyond the ring fades to .85 at 25% and out over 900 ms. In the hero the bump is gentler: scale 1.04 at 30% over 700 ms, bloom 1400 ms. The figure and the total roll (section 10.4).

The ring is one element: when the day is cleared it is moved into the stage and flown there, never shown twice (Today doc). The ring group is `role="img"` named "D of N check-ins done this week".

### 9.6 The sheet

Near glass, floating, a modal dialog (`aria-modal`, labelled by its title, described by its hint). While it is open the screen behind is `inert`, the scrim covers it, and Escape or a tap on the scrim closes it. Focus moves in 60 ms after opening and returns to the control that opened it on close (or the primary button if that control is gone).

| Value            | Phone                                                                                                                  | Desktop ≥ 1024                                                                         |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| Place            | `left:8px; right:8px; bottom: safe-area + 8px`, max width 504 centred                                                  | Right 24, top 24, bottom 24; width 372 (300 from 1024 to 1279)                         |
| Max height       | `100% - safe-area top - 32px`, scrolls                                                                                 | Full height, column layout, buttons pinned to the bottom (`margin-top:auto`, 24 above) |
| Radius / padding | 32 / 24                                                                                                                | 32 / 32                                                                                |
| Waits at         | `translateY(56px)`, opacity 0, hidden                                                                                  | `translateX(40px)`, opacity 0, hidden                                                  |
| In               | `transform` 400 ms `cubic-bezier(.16,1,.3,1)`, opacity 240 ms                                                          | same                                                                                   |
| Out              | `transform` 180 ms `cubic-bezier(.5,0,.9,.4)`; opacity 180 ms on the default `ease` (no curve of its own); then hidden | same                                                                                   |

Scrim: `scrim` colour, z-index 50 (sheet 51), opacity over 240 ms. The page never scrolls sideways (the root clips), because the desktop sheet waits off the right edge.

Inside: title (24/28 display 650), a hint line (14/20 `ink-2`, its bold part `ink` 500), fields 16 apart. A field label is 14/20 500 `ink-2`, 8 above its input. Inputs and text areas: `min-height:48px`, padding `12px 16px`, radius 16, `field` fill, `inset 0 0 0 1px rule`, caret `ink`, placeholder `ink-2`, focus ring offset 1 px. A choice is a segmented control on `field` with a `rule` edge, radius 18, thumb radius 14, options sharing the width. Two buttons, 8 apart, 24 below the last field: Cancel and the primary, each sharing the width. React Native: Reanimated on a `BlurView`, or a native sheet.

The fields of the check-in form itself belong to the check-in screen (S07), which is not designed yet.

### 9.7 The empty-state note

A filter or list with nothing in it is a quiet, centred note on the sky, not a slab. No celebration.

- Layout: fills its area, padding 24 (32 on desktop), column, centred, centred text.
- A 56 px round far-glass disc holding a 24 px check in `ink`, 16 above the title.
- Title 22/28 display 650, `−.02em`.
- One line, 15/22 in `ink-sky`, 4 below the title.
- One way back: a `btn2`, 20 below the line.
- Motion: opacity over 240 ms and scale from .96 to 1 over 440 ms `cubic-bezier(.3,1.4,.5,1)`.

### 9.8 Skeletons

A skeleton is the real part's own blocks, a slow breath of light instead of a spinner.

- Blocks: `field` fill, radius 8.
- Breath: opacity to .35 and back, 1.3 s `ease-in-out`, alternating, forever.
- The real part's place is held so nothing jumps when data arrives.
- Values, numbers, counts and the ring's figure and arc are hidden while loading; controls that need data sit at opacity .4 with no pointer events.

The Today doc lists the card, rail and pane skeletons block by block.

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

Introduced by auth. A text field is one of the recessed wells (section 4) with its label and its value inside it.

| Part        | Value                                                                                                                                                                                                                                                                                          |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Well        | `display: block`, height 56, radius 16, `background: well`, the well shadow (`inset 0 2px 4px -1px well-sh, inset 0 -1px 0 well-lo, 0 1px 0 well-lip`). Background and shadow transition over 240 ms                                                                                           |
| Label       | Absolutely placed 16 from the left, 8 from the top, above the input; 12/16 weight 500 in `ink-2`; takes no pointer events. Colour transitions over 140 ms `linear`. Measured box: 16 tall at the well's y + 8                                                                                  |
| Input       | Covers the whole well (`inset: 0`, full width and height), so a tap anywhere in the well focuses it. Padding `26px 16px 6px`; no border, no background, no outline of its own; caret `ink`; 16/24 weight 400; long values end in an ellipsis. Measured: the value line sits at y + 26, 24 tall |
| Placeholder | `ink-2` at full opacity                                                                                                                                                                                                                                                                        |
| Autofill    | The browser's autofill fill is held off (text fill `ink`, background colour transition 99999 s), so an autofilled field keeps the well's look. Untested (auth open points)                                                                                                                     |

**Focus** (on `:focus`, so a tap shows it too, not only the keyboard): the well's fill changes from `well` to `field` over 240 ms; a 2 px `focus` ring cuts in, drawn inside at −2 px; the label turns to `ink` over 140 ms.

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

Introduced by auth, for a wrong password or a wrong code: the field's well (or the row of code cells) shakes once, `translateX` 0, −6, 5, −3, 2, 0 px over 360 ms `cubic-bezier(.3,.7,.4,1)`. Never under reduced motion; the edge and the sentence carry the meaning. Whether to keep it is an open point in the auth doc. React Native: `withSequence` of `withTiming` steps on `translateX`, with an error haptic (not specified in the prototype).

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

The control spring's curve is applied by CSS over fixed durations: 390 ms for thumbs, cursor and rising text, 420 ms for the press release. The script runs the layout and turn springs at their own settle times. The v5 notes give the layout spring as "about 440 ms"; the file's function computes 492 ms, and the file wins.

**Card spring:** `cubic-bezier(.3,1.4,.5,1)` over 440 ms, one small overshoot. Used for the stack's depth steps, snap back after a drag, the stage light's return, the empty note's scale and the done stamp. React Native (designers' notes): `withSpring({stiffness: 220, damping: 18})`.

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

### 10.3 Press

Section 9.2. Scale .96, in 80 ms `ease-out`, back over 420 ms on the control spring. It answers on pointer down, well inside 100 ms. React Native: `Pressable` plus `withSpring`.

### 10.4 Counts that roll

A changed number rolls: the old figure leaves by 80% of its height while fading out (200 ms, `IN`), the new one arrives from 80% on the other side while fading in (260 ms, `OUT`). A falling count rolls down, a rising one rolls up. The first value, and any value set before the screen is ready, appears without a roll. React Native: two stacked `Animated.Text`.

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

The prototype cannot express haptics. The designers' notes propose a success haptic on the done moment and on the ring's arrival in the hero, and the auth notes an error haptic on a wrong answer and a success haptic when a form succeeds. Not specified in the prototype (open point).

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

## 11. Breakpoints and safe areas

| Width           | Layout                                                                                |
| --------------- | ------------------------------------------------------------------------------------- |
| < 375 px        | Phone; the "this week" words beside the header ring are hidden                        |
| < 400 px        | Phone; the week group's gap drops to 6 and its left padding to 4; the header gap to 8 |
| < 1024 px       | Phone layout, centred, max width 520 (so 768 to 1023 shows the phone layout at 520)   |
| 1024 to 1279 px | Compact desktop: three columns 272 / flexible / 256, ring 88, panes start 196 px down |
| ≥ 1280 px       | Desktop: three columns 372 / flexible / 356, ring 120, panes start 136 px down        |

Design sizes: 390x844 (phone) and 1440x1000 (desktop). 1024 to 1279 was checked at 1100x760 by the designers. Landscape phones, 320 px wide and 200% zoom are not specified in the prototype (open point).

Safe areas: the viewport is `viewport-fit=cover`. `safe-t = env(safe-area-inset-top, 0px)`, `safe-b = env(safe-area-inset-bottom, 0px)`. The phone screen is padded by `safe-t` at the top and `safe-b + 84px` at the bottom. The dock sits `safe-b + 12px` up; the sheet `safe-b + 8px`.

Nothing scrolls sideways: the root clips overflow. Overscroll is off on the body. Scroll bars are thin and in `edge-lo`.

## 12. Accessibility

- **Touch targets:** 44 px or more everywhere. A control drawn smaller keeps a 44 px target through a transparent overhang (the phone filter tabs are 34 px tall with a 6 px overhang above and below; the turn glyph's seat is 28 px inside a 44 px button). Action buttons on the phone Today row are 46 px.
- **Focus:** `2px solid focus`, drawn inside the glass where its contrast is controlled (offset −3 px). On a lens button it is drawn in `on-lens` at −4 px. Segmented buttons and desktop rail rows −2 px; the turn button −6 px and round; inputs and choice options +1 px; the field well and the active code cell −2 px, shown on any focus, not only keyboard focus (9.11, 9.13).
- **Names:** every control has a name; icon-only controls carry `aria-label`. Key shortcuts are exposed with `aria-keyshortcuts` and `title`, never drawn as key caps.
- **Live region:** a polite live region announces the result of each move (the Today doc lists the phrases).
- **Status is never colour alone:** each kind has an icon and words; done is a check on a filled token; the current client has a ring (phone) or the thumb and bold name (desktop), plus `aria-current`.
- **Decoration is hidden:** the sky, the stage light, icons beside text, and the stack's back cards (`aria-hidden`) are hidden from assistive technology.
- **Modal:** the sheet makes the screen behind `inert` and returns focus on close.
- **Reduced motion:** section 10.6.
- **Contrast:** the designers computed every text and control pair against the worst backdrop their model of the sky can make (pools at full strength, status light on top, glass with and without sheen; blur ignored). Their figures, not re-measured for v6:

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
| Placeholder, unselected choice                                 | 8.85    | 5.78    | 4.5   |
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

| Pair                                                                 | Light        | Dark         | Needs                                   |
| -------------------------------------------------------------------- | ------------ | ------------ | --------------------------------------- |
| Ink on the form panel                                                | 12.24        | 7.76         | 4.5                                     |
| Secondary ink on the form panel                                      | 6.87         | 5.66         | 4.5                                     |
| Error sentence and icon on the form panel                            | 5.15         | 5.59         | 4.5                                     |
| Ink in a well (typed value, code digits)                             | 11.15        | 10.66        | 4.5                                     |
| Secondary ink in a well (label, placeholder, reveal icon)            | 6.25         | 7.78         | 4.5                                     |
| Ink in a focused field (value, label, caret)                         | 14.73        | 6.40         | 4.5                                     |
| Secondary ink in a focused field (placeholder; the lowest text pair) | 8.26         | 4.67         | 4.5                                     |
| Focus ring against the form panel                                    | 12.24        | 7.76         | 3                                       |
| Label on the primary, also under the waiting band                    | 6.50         | 11.34        | 4.5                                     |
| Error edge against its well (not relied on: the sentence carries it) | 2.64         | 3.99         | none                                    |
| The required asterisk (`flag`) in a well, resting and focused        | not computed | not computed | 3 (as a symbol beside text; open point) |

Rows marked "estimated" were derived from the computed rows, not run afresh. Not covered: text while a card is dragged or mid-turn, the ring's figure during its bloom, disabled controls (exempt), decorative 1 px rules, and v6's 13 px phone tab text and 15 px phone button text (same colours as the rows above). A measured pass on each platform is part of building.

## Open points

Values the prototype does not give. Each needs the owner's word or a designer's prototype before it is built.

1. Haptics: which moments buzz and with which pattern (section 10.7).
2. How the solid glass fallback looks (Android below 12, no `backdrop-filter`, Reduce Transparency, high contrast, "Solid bars") beyond taking the `g3` tint (section 4).
3. The week ring's digit rule on the desktop ring and the hero ring (three and four characters) (section 9.5).
4. Landscape phones, 320 px width and 200% zoom (section 11).
5. Right-to-left layout and Urdu type in this language. ADR-0019 item 7's Urdu faces are not superseded; their sizes and pairing with Onest and Schibsted Grotesk are not specified.
6. Dynamic type (system text size) beyond the browser's default.
7. Whether, and where, a tenant's brand colour appears (ADR-0022).
8. Two field looks now exist: the sheet's bordered input (9.6, from Today's stand-in sheet) and the field well with its label inside (9.11, approved with auth). Which one later forms use is not specified; the required-asterisk rule applies to both.
9. The required asterisk's contrast in a well, resting and focused, in both themes, was not computed (section 12).
10. Haptics on a wrong answer and on a form's success (section 10.7).
