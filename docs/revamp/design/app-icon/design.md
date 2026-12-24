# App icon and splash: Glass Deck design

**The prototype wins.** [`prototype.html`](prototype.html) in this folder is the approved design, a byte-for-byte copy. Where this text and the file disagree, the file wins, with one exception the owner ruled: **the splash's sky** is the app's own sky for the hour, not the file's two fixed pools (O646, section 4.1).

**Which part of the file is the design.** The file draws two options. The approved one is the second, headed "A2. Teal mat". The first, "A1. Clear glass mat", was not chosen: build none of it. The page's own header, the "Replay splash motion" and "Dark page" buttons, the phone frames, the "Today's icon" row and the note at the bottom only exist to judge the file. The "Today's icon" row looks for a picture named `icon-1024.png` beside the file; it is the old icon (`apps/mobile/assets/icon.png`) and is not part of the design.

- **State:** approved 2026-12-24 (O623). His words are in section 10.
- **Shared parts:** the sky, its two light pools, the ink colours, the wordmark's type and the motion curves are Glass Deck's, in [`../shared/design.md`](../shared/design.md). This doc states only what the icon and splash add.
- **How values were found.** "Read" means read from the file's JavaScript and CSS. "Measured" would mean read from a browser's layout: nothing here is measured, because the icon is one drawing in a 512 by 512 box and every position is in the file. "Proposed default" marks a value the file does not give. "Not specified" marks a gap, listed under [Open points](#11-open-points).
- **What exists in code today, and must keep working:** the four icon files (`apps/web/app/icon.png`, `apps/web/app/apple-icon.png`, `apps/web/public/icon-192.png`, `apps/web/public/icon-512.png`), the manifest (`apps/web/app/manifest.ts`), and the splash (`apps/web/components/brand-splash.tsx` and the `.brand-splash` rules in `apps/web/app/globals.css`: ADR-0028 W4b, ruling O360). The splash's rule for when it shows and when it ends does not change. Only what it draws changes. In practice the splash is a cover for a rare wait, an app page opened signed in with no stored brand, not something a normal first sign-in shows; the owner kept it so (O675, "Only on a real wait (Recommended)").
- **Web only.** The phone app's icon and splash (`apps/mobile`) are not part of this design.

## 1. Purpose

The icon says what the product is for, in the owner's words: "It's not just dumbbells like weightlifting. [...] It's about overall fitness and well-being. So and also like the tracking and everything." So it shows four things together: a yoga mat, a water bottle, dumbbells, and a phone that tracks. They are made of the app's own material, lit glass on the teal sky, so the icon and the app read as one thing.

## 2. What is not done yet (read this before building)

- **No image files exist.** The file draws the icon live as SVG. The PNG files at each size, the SVG source and the iPhone launch pictures are not exported.
- **Not checked:** the splash motion frame by frame; any contrast number; a real phone's home screen; Safari and Firefox; how Chrome on Android draws its own launch screen from these files.
- **Known flaw, accepted as drawn:** in Android's circle crop the rolled mat's end and the bottle's cap fall outside the safe zone (section 3.3).
- **A reading risk the owner was told:** the rolled mat's spiral end can be read as a rolled towel by someone who does not know the scene.

## 3. Layout

### 3.1 The icon, 512 by 512 (read)

One square, full bleed, no rounded corners in the file (the system rounds it). Every part is placed by a transform inside the 512 box. Positions are the centre each part is moved to.

| Part            | Centre x | Centre y | Turn                | Scale | Own size before scale                                     |
| --------------- | -------- | -------- | ------------------- | ----- | --------------------------------------------------------- |
| Sky             | 0        | 0        | none                | 1     | 512 × 512, fills the box                                  |
| Open mat        | 256      | 256      | −41° about 256, 256 | 1     | 436 × 204, radius 26, at x 38, y 152 before the turn      |
| Rolled mat      | 116      | 222      | 30°                 | .96   | 108 × 233 (the roll 108 × 208, plus the end's lower half) |
| Bottle          | 326      | 146      | 20°                 | .88   | 68 × 216 (the cap's loop included)                        |
| Dumbbell, upper | 226      | 334      | −32°                | .86   | 192 × 80                                                  |
| Dumbbell, lower | 248      | 424      | −22°                | .86   | 192 × 80                                                  |
| Phone           | 408      | 362      | 18°                 | .92   | 100 × 172, radius 22                                      |

Draw order, back to front: sky, open mat, rolled mat, bottle, upper dumbbell, lower dumbbell, phone. No part touches another (checked by eye at three times size, not by calculation).

### 3.2 The small icon, for 48 px and below (read)

Four objects cannot be read at tab size, so the small icon is a different drawing in the same 512 box. It keeps two ideas, training and tracking, not dumbbells alone.

| Part       | Value                                                                                                                                |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Sky        | as 3.1                                                                                                                               |
| Ring track | circle, centre 256, 256, radius 150, stroke 54, the `track` colour                                                                   |
| Ring arc   | the same circle, stroke 54, round ends, the `ring` colour, starting at the top and running clockwise for 660 of its 943 length (70%) |
| Dumbbell   | the dumbbell of 4.4 at centre 256, 256, turned −32°, scale 2.05, over the ring                                                       |

The file uses this one drawing at 48, 32 and 16.

### 3.3 Sizes and crops

| Use                | Size       | Drawing | Note                                                                                                                                       |
| ------------------ | ---------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Manifest, large    | 512        | 3.1     | also the source for the others                                                                                                             |
| Manifest           | 192        | 3.1     |                                                                                                                                            |
| iPhone home screen | 180        | 3.1     | the system rounds the corners                                                                                                              |
| Android, cropped   | 192, 512   | 3.1     | the safe zone is a circle of radius 40% of the size, centred. The rolled mat's end and the bottle's cap fall outside it. Accepted as drawn |
| Browser tab        | 48, 32, 16 | 3.2     |                                                                                                                                            |

Whether the Android entry is one file marked for cropping or a second drawing with more room round it is not specified (open point 1).

### 3.4 The splash, designed at 390 by 844 (read)

The whole screen is the sky (section 4.1) in the app's current theme. One centred column, moved up 24 px from the centre:

| Part      | Size      | Gap below | Type                                                                                     |
| --------- | --------- | --------- | ---------------------------------------------------------------------------------------- |
| The scene | 230 × 230 | 8         | the drawing of 3.1 without its sky, on the screen's own sky; it may draw outside its box |
| "GymOS"   | one line  | 0         | display 650 28/32, −.02em, 10 above it                                                   |
| "Coach"   | one line  | n/a       | ui 500 15/20, 78% strength, 4 px pulled up toward the wordmark                           |

There is no breakpoint: the column is the same at every width, centred. Nothing scrolls. No safe-area inset is added (O646).

## 4. Parts

All colours are read from the file. "Dark" is the Coach icon and the dark theme's splash. "Light" is the light theme's splash, and the tile drawn for a later Client app. A pair of colours is a top-to-bottom gradient over the part's own height.

### 4.1 The sky

|           | Dark                                                                  | Light                  |
| --------- | --------------------------------------------------------------------- | ---------------------- |
| Floor     | `#0a2329` (Glass Deck `base`)                                         | `#e4eceb` (`base`)     |
| Warm pool | `#ffb347`, centre 110, 80, radius 360, strength .3 at the centre to 0 | the same, strength .6  |
| Cool pool | `#35c9b5`, centre 440, 470, radius 360, strength .45 to 0             | the same, strength .55 |

On the splash the sky is the app's own (shared design.md section 3): its two pools at the hour's place and colour, its vignette and its grain, not these icon values. The file draws two fixed pools there instead; the owner chose the app's sky (O646, "A: the app's sky"), so the screen behind has the same sky when the splash goes. As built, the place and colour are those of the half hour nearest the clock.

### 4.2 The open mat

A rounded rectangle 436 × 204, radius 26, turned −41°. Under it, the same shape moved 4 right and 7 down in the `rim` colour, for its thickness. On it: ribs, 23 lines across its width from x 62 to x 436 in steps of 17, each from y 164 to y 344, 2 px; and a border line 10 inside its edge (416 × 184, radius 18), 2 px.

|                      | Dark                    | Light                   |
| -------------------- | ----------------------- | ----------------------- |
| Fill                 | `rgba(53,201,181,.26)`  | `rgba(23,164,147,.26)`  |
| Edge, 2 px           | `rgba(160,240,228,.5)`  | `rgba(255,255,255,.95)` |
| Ribs and border line | `rgba(190,250,240,.16)` | `rgba(8,80,72,.16)`     |
| Rim                  | `rgba(0,14,17,.45)`     | `rgba(16,48,56,.22)`    |

### 4.3 The rolled mat

In its own box, centre 0, 0, the roll standing upright:

- **Roll:** `M-54 -104 A54 24 0 0 1 54 -104 V104 A54 25 0 0 1 -54 104 Z`, the gradient fill, a 2 px `edge` line.
- **Light along it:** a line from −38, −112 to −38, 92, white at 30%, 12 px, round ends.
- **The loose edge:** a line from 30, −116 to 30, 96, the `deep` colour at 55%, 3 px.
- **Two straps:** `M-55 -58 Q0 -44 55 -58 V-44 Q0 -30 -55 -44 Z` and the same 92 lower, the `strap` colour. A buckle on each: 18 × 12, radius 3, at x −9, y −50 and y 42, the `edge` colour.
- **The end:** an ellipse at 0, 104, radii 54 and 25, the gradient fill, a 3 px `deep` line. On it the spiral of the rolled layers: 3.2 turns from radius 5 to radius 50, flattened to 46% in height, a 4.5 px `deep` line with round ends. The file builds it from 131 points (`SPIRAL` in the file's script).

|       | Dark                    | Light                  |
| ----- | ----------------------- | ---------------------- |
| Fill  | `#ffe1a6` to `#f0a437`  | `#ffd68a` to `#e8962a` |
| Deep  | `#b9741b`               | `#b06c14`              |
| Strap | `#0a2329`               | `#0c1f23`              |
| Edge  | `rgba(255,255,255,.55)` | `rgba(255,255,255,.9)` |

### 4.4 The dumbbell

In its own box: a bar 128 × 18, radius 6, at −64, −9. Two heads 46 × 80, radius 14, at x −96 and x 50, y −40, the gradient fill and a 2 px `edge` line. Two collars 12 × 56, radius 5, at x −54 and x 42, y −28, the gradient fill.

|                   | Dark                    | Light                  |
| ----------------- | ----------------------- | ---------------------- |
| Heads and collars | `#ffffff` to `#cfe3e0`  | `#ffffff` to `#dfeceb` |
| Bar               | `rgba(255,255,255,.55)` | `rgba(12,31,35,.38)`   |

### 4.5 The bottle

In its own box: the body `M-34 94 Q-34 104 -24 104 H24 Q34 104 34 94 V-18 Q34 -44 17 -54 V-72 H-17 V-54 Q-34 -44 -34 -18 Z`, the gradient fill, a 2 px `edge` line. A light line from −22, −22 to −22, 78, white at 40%, 10 px, round ends. The cap 42 × 28, radius 8, at −21, −98. The cap's loop `M-13 -96 a13 16 0 0 1 26 0`, 8 px, round ends.

|              | Dark                   | Light                  |
| ------------ | ---------------------- | ---------------------- |
| Body         | `#ffffff` to `#cfe3e0` | `#ffffff` to `#dfeceb` |
| Cap and loop | `#35c9b5`              | `#0f8f80`              |

### 4.6 The phone

In its own box: the body 100 × 172, radius 22, at −50, −86, the gradient fill, a 2 px `edge` line. The screen 82 × 152, radius 14, at −41, −76. On the screen the week ring: a circle at 0, −30, radius 23, stroke 11, first the track, then the arc with round ends, starting at the top, 104 of its 145 length (72%). Under it five bars, each 8 wide, radius 2.5, standing on y 56: at x −30, −17, −4, 9, 22 with heights 16, 28, 20, 36, 46, alternating the two bar colours, the first warm.

|            | Dark                    | Light                   |
| ---------- | ----------------------- | ----------------------- |
| Body       | `#13343b` to `#061417`  | `#1c3d44` to `#0c1f23`  |
| Screen     | `#04181c`               | `#061a1e`               |
| Ring arc   | `#3fd98a`               | `#3fd98a`               |
| Ring track | `rgba(255,255,255,.16)` | `rgba(255,255,255,.16)` |
| Bars       | `#ffb347`, `#35c9b5`    | the same                |

### 4.7 The light and the shadow

Every object (not the open mat, not the sky) is lit and casts a shadow. The file does it with one SVG filter per object: a highlight from the upper left (the object's outline blurred by 4, a light from 235° round and 58° up, surface height 6, strength .7, sharpness 26, added over the object at 45%), and a shadow (the outline blurred by 10, moved 6 right and 14 down, at 50%).

|               | Dark      | Light     |
| ------------- | --------- | --------- |
| Shadow colour | `#00161a` | `#103038` |

A builder exporting image files copies the look, not the filter: the exported PNG is the record. How the filter looks in Safari and Firefox was not checked.

### 4.8 Type on the splash

"GymOS": the display face (Schibsted Grotesk) 650, 28/32, −.02em. "Coach": the ui face (Onest) 500, 15/20, at 78% strength. Colour: white on the dark sky, `#0c1f23` (`ink`) on the light sky. Fonts and weights on native: n/a, web only.

## 5. States and copy

The icon has no states.

The splash has two looks, one per theme, and these words: "GymOS" and "Coach". Loading, empty, error, offline and long text do not apply: the splash is itself the waiting state, and the rule that ends it is unchanged (O360). If the fonts have not loaded, the words show in a fallback font until they do (O646).

## 6. Motion

One moment, on the splash only, which shows on a real wait and not on a normal first sign-in (O675, "Only on a real wait (Recommended)"). Read from the file.

| Step | What moves                 | From                              | To        | Duration | Curve                        | Starts at                                                                |
| ---- | -------------------------- | --------------------------------- | --------- | -------- | ---------------------------- | ------------------------------------------------------------------------ |
| 1    | The open mat               | opacity 0                         | opacity 1 | 420 ms   | linear                       | 0                                                                        |
| 2    | Each object, in draw order | opacity 0, 34 px higher, scale .9 | its place | 560 ms   | `cubic-bezier(.3,1.3,.55,1)` | 120 ms, then 120 ms later for each next object (120, 240, 360, 480, 600) |
| 3    | "GymOS"                    | opacity 0, 8 px lower             | its place | 420 ms   | `cubic-bezier(.16,1,.3,1)`   | 760 ms                                                                   |
| 4    | "Coach"                    | opacity 0, 8 px lower             | its place | 420 ms   | the same                     | 860 ms                                                                   |

- It plays once and holds. It does not loop.
- **Interrupted:** if the splash ends before the motion does, the splash goes at once; it never waits for the motion (O646).
- **Reduced motion:** nothing moves; everything is in place at once.
- **Haptics and sound:** none.
- **Page-to-page:** no hand-off motion is drawn. The splash's sky is the app's sky for the hour, but the two can differ as it ends: on a screen that draws its own shade over the sky (Clients, Inbox), or when the 2 second cap ends it before the app's code has run.
- **Installed web app:** Android draws its launch screen itself from the icon, the name and one colour, and iPhone shows a still picture. Neither can play this motion. The still is the settled frame.

## 7. Behaviour

No gestures, no keys, no focus: the splash takes no input. Right-to-left: the column is centred and does not mirror; the icon does not mirror. System text size: the two words are fixed sizes in the file; they stay fixed (O646).

| Part                    | Name        | Role                                             | Note                                       |
| ----------------------- | ----------- | ------------------------------------------------ | ------------------------------------------ |
| Icon files              | n/a         | n/a                                              | the system names the app from the manifest |
| The scene on the splash | none        | hidden from assistive technology (`aria-hidden`) | decoration                                 |
| "GymOS", "Coach"        | their words | text                                             | nothing is announced (O646)                |

Contrast: not measured. The two words are white on `#0a2329` and `#0c1f23` on `#e4eceb`, over the sky's light pools.

## 8. Data and platform

- **No data.** Nothing here reads the server. The splash's start and end are the brand read's (O360), unchanged.
- **Files that change when built:** the four icon files; a new small icon for tab sizes; `apps/web/app/manifest.ts` (`background_color` becomes the sky's floor, and an icon entry for Android's crop; which floor, light or dark, for the one `background_color` value is not specified, open point 7); `apps/web/app/globals.css` (the splash).
- **Tenant brand:** the icon and splash are GymOS's own and do not take a tenant's brand colour. The file draws no tenant variant.
- **A later Client app:** the owner's rule is "Same mark, own tile (Recommended)". The file draws the light-sky tile as that app's icon. It is recorded here and built with that app, not now.
- **Native:** not part of this design.
- **Prototype defects not to copy:** option A1; the page's own controls and frames; the "Today's icon" row.

## 9. What was left out, and why

- **A painted version.** The owner was asked whether to make painted versions with an image tool and skipped the question, so none was made.
- **The four frosted and ordered options, and the earlier rounds.** Twenty-two other marks were drawn and turned down on the way. They are not in this folder.
- **The phone app.** Web first.

## 10. His words, and the rulings this design records

- The idea: "I'm okay with the items that are in the icon, like the dumbbell, the bottle, gym, yoga mat, and mobile phone, because that's the core idea. It's not just dumbbells like weightlifting. [...] It's about overall fitness and well-being. So and also like the tracking and everything."
- The material: "the coloring itself is not going with the glass deck design of the app", said of an earlier round in blue and cream. This design uses Glass Deck's sky and glass.
- The layout: "Option A is better, but the yoga mat is not looking like a yoga mat, the rolled one and the open one that is below where on top of which every items are placed. [...] and the one of the dumbbell is on top of the bottle [...] these three issues need to be fixed, but rest of it, direction looks good." All three are fixed in this file: the roll has a spiral end, two straps and a loose edge; the surface is an open mat with both ends in view; no part touches another.
- The approval: "A2, teal mat".
- The splash moves: "Moves once (Recommended)".
- The family: "Same mark, own tile (Recommended)".

The ruling is O623 in [`../../rulings.md`](../../rulings.md).

## 11. Open points

1. **The Android entry:** one file marked for cropping, or a second drawing with more room round the objects. Not specified.
2. **Safe areas on the splash.** Answered (O646): none added, the column is centred.
3. **The splash before its fonts load.** Answered (O646): the two words may show in a fallback font for a moment, as other text does.
4. **A splash that ends before its motion.** Answered (O646): it goes at once and the motion is cut; the page is never held.
5. **System text size on the splash's two words.** Answered (O646): fixed sizes, as the file draws them.
6. **What a screen reader hears during the splash.** Answered (O646): the scene is hidden, the two words are plain text, nothing is announced.
7. **The manifest's one `background_color`:** the light floor or the dark. Not specified.
8. **The small icon on a light browser tab.** The file draws only the dark-sky small icon. Whether a light one is wanted is not specified.

## 12. Acceptance

The built icon and splash match the file's second option at every size in 3.3 (the splash's sky excepted, section 4.1), shown beside it in light and dark, and the owner approves those screenshots. The splash plays section 6 once, and shows the settled frame under reduced motion.

## 13. Truth check

On 2026-12-24 the writer compared every value in sections 3, 4 and 6 with the file's script and CSS as they were read: the five placements, the open mat's size, turn and colours, every path, the two paint sets for the teal option, the filter's numbers, the four motion rows. Not compared against a rendered picture pixel by pixel.
