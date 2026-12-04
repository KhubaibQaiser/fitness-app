# GymOS design system reference: Floodlight

The colour system the app builds on. Read it before any UI work. The decision is [ADR-0019](adr/0019-floodlight-tokens-and-glass.md); the research behind it is [`revamp/reference/tokens.md`](revamp/reference/tokens.md) (Option 2, Floodlight); the approved token sheet is [`revamp/mocks/F1/token-sheet.html`](revamp/mocks/F1/token-sheet.html). Where this page and the sheet differ from `tokens.md`, the sheet's approved changes (rulings O52, O55) win.

---

## 1. Where the values live

| File                                             | What it is                                                                                           |
| ------------------------------------------------ | ---------------------------------------------------------------------------------------------------- |
| `docs/revamp/reference/tokens.floodlight.json`   | The source: primitives, semantic keys per mode, glass, component tokens. Edit values here only.      |
| `packages/ui/scripts/generate-tokens.mjs`        | The generator. It applies the approved changes on top of the JSON and writes the module below.       |
| `packages/ui/src/tokens/floodlight.generated.ts` | The generated module. Never edit it by hand.                                                         |
| `packages/ui/src/tokens/legacy-aliases.ts`       | Today's theme names pointed at Floodlight keys, until screens move to the new names (Q5 deletes it). |
| `packages/ui/src/tamagui.config.ts`              | Builds the Tamagui themes from the module.                                                           |
| `packages/ui/src/breakpoints.ts`                 | The width ranges.                                                                                    |

After editing the JSON, run `pnpm --filter @gymos/ui tokens:generate` and commit both files. A test in `packages/ui` fails when the module is out of date with the JSON. No hex is typed by hand outside the generated module.

The generator applies these approved changes on top of the JSON, as the approved sheet does:

- `accent.volt.*` is dropped (rule D1). The milestone highlight uses `accent.aqua.*`.
- `status.warning.solid` is `amber.500` in both modes (rule D1).
- `component.tabBar.itemSelected` uses `action.washText` on the `action.wash` pill, because the brand text on the wash is under 4.5:1.

## 2. Three layers

| Layer     | What it holds                                                                         | Where in code                                                           |
| --------- | ------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Primitive | Raw values with no meaning: 13 neutral steps, 11 steps per hue, space, radius, motion | `primitiveColors` (Tamagui `tokens.color`, `$neutral700`), `primitives` |
| Semantic  | Meaning, per mode. Components read only these.                                        | `themes.light`, `themes.dark` (`$bgCanvas`)                             |
| Component | Per-component decisions that point at semantic keys                                   | `componentTokens` (`button.primary.bg` is `$actionBg`)                  |

Semantic paths flatten to camel case: `bg.canvas` is `$bgCanvas`, `status.danger.washText` is `$statusDangerWashText`. No semantic name holds a colour word, so a theme can remap it. `@gymos/ui` exports the module as `floodlight`.

## 3. Themes

- `light` and `dark` hold every semantic key. Dark is the reference design; both pass the contrast test.
- `light_glass` and `dark_glass` override only `chromeBg`, `chromeBorder` and `sheetBg`. In the solid themes those keys equal `bgSurface`, `borderSubtle` and `bgRaised`. Chrome reads `$chromeBg`; wrapping it in `<Theme name="glass">` turns glass on. The blur is the component's job (F3), driven by `floodlight.glass`.
- The client and coach role themes are gone (rulings T9: coach-only product).
- The action keys (`action.*`) are the tenant brand slot. Today the tenant's colour (`infra/tenants/pilot.json`) fills `actionBg` and the rest come from the JSON; F1b derives every action key from the tenant colour at runtime.

## 4. Semantic keys (light | dark)

| Key                       | Tamagui                  | Light              | Dark               |
| ------------------------- | ------------------------ | ------------------ | ------------------ |
| `bg.canvas`               | `$bgCanvas`              | neutral.50         | neutral.950        |
| `bg.surface`              | `$bgSurface`             | neutral.0          | neutral.900        |
| `bg.raised`               | `$bgRaised`              | neutral.0          | neutral.850        |
| `bg.sunken`               | `$bgSunken`              | neutral.100        | neutral.950        |
| `bg.hover`                | `$bgHover`               | neutral.100        | neutral.850        |
| `bg.field`                | `$bgField`               | neutral.0          | neutral.950        |
| `bg.inverse`              | `$bgInverse`             | neutral.900        | neutral.50         |
| `fg.primary`              | `$fgPrimary`             | neutral.900        | neutral.50         |
| `fg.secondary`            | `$fgSecondary`           | neutral.700        | neutral.400        |
| `fg.faint`                | `$fgFaint`               | neutral.600        | neutral.500        |
| `fg.disabled`             | `$fgDisabled`            | neutral.400        | neutral.700        |
| `fg.inverse`              | `$fgInverse`             | neutral.50         | neutral.900        |
| `border.subtle`           | `$borderSubtle`          | neutral.200        | neutral.800        |
| `border.control`          | `$borderControl`         | neutral.500        | neutral.600        |
| `border.controlStrong`    | `$borderControlStrong`   | neutral.700        | neutral.400        |
| `action.bg`               | `$actionBg`              | ultra.700          | ultra.700          |
| `action.bgHover`          | `$actionBgHover`         | ultra.800          | ultra.800          |
| `action.bgPressed`        | `$actionBgPressed`       | ultra.900          | ultra.900          |
| `action.fg`               | `$actionFg`              | white              | white              |
| `action.text`             | `$actionText`            | ultra.700          | ultra.400          |
| `action.wash`             | `$actionWash`            | ultra.100          | ultra.950          |
| `action.washText`         | `$actionWashText`        | ultra.800          | ultra.300          |
| `focus.ring`              | `$focusRing`             | ultra.700          | ultra.400          |
| `scrim`                   | `$scrim`                 | neutral.900 at 0.4 | neutral.950 at 0.6 |
| `status.success.solid`    | `$statusSuccessSolid`    | emerald.700        | emerald.700        |
| `status.success.text`     | `$statusSuccessText`     | emerald.700        | emerald.400        |
| `status.success.wash`     | `$statusSuccessWash`     | emerald.100        | emerald.950        |
| `status.success.washText` | `$statusSuccessWashText` | emerald.800        | emerald.300        |
| `status.success.border`   | `$statusSuccessBorder`   | emerald.600        | emerald.500        |
| `status.warning.solid`    | `$statusWarningSolid`    | amber.500          | amber.500          |
| `status.warning.onSolid`  | `$statusWarningOnSolid`  | neutral.900        | neutral.900        |
| `status.warning.text`     | `$statusWarningText`     | amber.700          | amber.400          |
| `status.warning.wash`     | `$statusWarningWash`     | amber.100          | amber.950          |
| `status.warning.washText` | `$statusWarningWashText` | amber.800          | amber.300          |
| `status.warning.border`   | `$statusWarningBorder`   | amber.600          | amber.500          |
| `status.danger.solid`     | `$statusDangerSolid`     | red.700            | red.700            |
| `status.danger.text`      | `$statusDangerText`      | red.700            | red.400            |
| `status.danger.wash`      | `$statusDangerWash`      | red.100            | red.950            |
| `status.danger.washText`  | `$statusDangerWashText`  | red.800            | red.300            |
| `status.danger.border`    | `$statusDangerBorder`    | red.600            | red.500            |
| `status.info.solid`       | `$statusInfoSolid`       | sky.700            | sky.700            |
| `status.info.text`        | `$statusInfoText`        | sky.700            | sky.400            |
| `status.info.wash`        | `$statusInfoWash`        | sky.100            | sky.950            |
| `status.info.washText`    | `$statusInfoWashText`    | sky.800            | sky.300            |
| `status.info.border`      | `$statusInfoBorder`      | sky.600            | sky.500            |
| `accent.aqua.fill`        | `$accentAquaFill`        | aqua.400           | aqua.400           |
| `accent.aqua.onFill`      | `$accentAquaOnFill`      | neutral.900        | neutral.900        |
| `accent.aqua.strong`      | `$accentAquaStrong`      | aqua.600           | aqua.500           |
| `accent.aqua.text`        | `$accentAquaText`        | aqua.700           | aqua.300           |
| `accent.aqua.wash`        | `$accentAquaWash`        | aqua.100           | aqua.950           |
| `accent.aqua.washText`    | `$accentAquaWashText`    | aqua.800           | aqua.300           |

The `onSolid` keys of success, danger and info are white in both modes. The `viz.*` keys (grid, axis, axis label, trend line, goal band and line, six categorical colours, macros, seven sequential and seven diverging steps) and the `glass.*` keys are in the JSON and the module; `tokens.md` §7 explains the palette.

## 5. Usage rules

- **Pick by role, not by look.** Text on a surface is `fg.*` or a `*.text` key; a filled shape is `*.solid` or `*.fill` with its `on*` label; a pale background is a `*.wash` with its `*.washText`.
- **Rule D1.** No semantic UI key resolves to a volt step: volt appears only under `viz.*`. Warning fills use amber step 500 or darker; on light surfaces the warning solid carries a 1px `status.warning.border`. The light warning wash stays amber.100, because it is a pale wash under an icon and a word, not a fill. A test fails on a violation.
- **Status never by colour alone.** A status chip always has an icon and a word. The severe-allergy chip is always `status.danger.solid` with the octagon icon and the words, never tinted by a brand or by glass.
- **Control borders.** `border.control` (3:1) is the edge of a control on `bg.canvas`, `bg.surface` and `bg.field`. It is under 3:1 on glass in both modes and on `bg.raised` in dark, so controls on raised surfaces and glass use `border.controlStrong`, which is also the edge the high-contrast fallback draws. How a control picks the strong border is decided in F1's code review.
- **Glass where, and where not.** Glass is for chrome that content scrolls under: the top bar, the tab bar, the sticky client header, sheets and the palette scrim (rulings R2). Chrome glass carries only `fg.primary` text and icons. Lists, chips, forms and cards stay solid. Under Reduce Transparency, high contrast or no backdrop filter, glass falls back to `glass.fallback`.
- **Elevation.** Light cards use a 1px `border.subtle` plus a soft shadow (`floodlight.elevation.light`). Dark separates layers by surface step (canvas, surface, raised, each one neutral step lighter) and uses no shadows. iOS uses no card shadows in either mode.
- **Contrast.** Body text and placeholders reach 4.5:1, large text and graphics 3:1, control borders 3:1 on the surface they sit on. `packages/ui/src/tokens/floodlight.test.ts` computes every pair in `tokens.md` §6.3 and §6.4 and the control borders, glass at worst case with the blend rounded to 8-bit channels (rulings O55).

## 6. Width ranges

Picked by window width, so iPad split screen and web at tablet widths get the tablet layout (rulings O8):

| Range   | Width          | Tamagui media | Examples                                                     |
| ------- | -------------- | ------------- | ------------------------------------------------------------ |
| Phone   | below 744 px   | (base styles) | phones in portrait                                           |
| Tablet  | 744 to 1199 px | `$tablet`     | iPad mini portrait (744), 11-inch iPad landscape (1194)      |
| Desktop | 1200 px and up | `$desktop`    | iPad Pro 11-inch (M4) landscape (1210), 13-inch iPads (1366) |

`md` (768 px and up) stays until screens stop using it; Q5 removes it if unused. The constants are `TABLET_RANGE_MIN_PX` and `DESKTOP_RANGE_MIN_PX` in `@gymos/ui`.

## 7. Adding a tenant

A tenant supplies one hex, `branding.colors.primary` in its manifest under `infra/tenants/`. Everything else is derived, keeping the tenant's hue (`tokens.md` §2.4): the action fill and its label, hover and pressed, a text-safe tone and a wash per mode, a 1px border when the fill is under 3:1 on the surface, and a collision check against the status colours. A tenant can never set `bg`, `fg`, `border`, `status`, `accent`, `viz`, `glass` or `scrim`, and chart colours never take the brand. Never branch on a tenant's name in code. Until F1b ships the runtime derivation, the hex only fills `actionBg`.

## 8. Not covered here yet

- **Typography** stays as today (Inter for UI, Roboto Mono for figures) until F2 ships the Floodlight type roles (`tokens.md` §10).
- **Space and radius**: the numeric space tokens are still the frozen v4 scale, not Floodlight's (`floodlight.primitives`, `tokens.md` §11); F5 didn't move them. Revamp screens take spacing in pixels from the mock until the tokens move to the mock's scale in one change after the last screen (rulings O159, issue #268). The same holds where no token gives the mock's value, such as a 10 px radius.
- **Tamagui's own component keys** (`background`, `color1` to `color12` and the palettes Tamagui's built-in components read) still come from the frozen config v4 copy (`packages/ui/src/config-v4-values.ts`) until F5 replaces those components.

## 9. Component inventory (until F5)

**Atoms:** Avatar (sm/md/lg) · Badge (neutral/accent/milestone/alert) · Button (primary/secondary/ghost × sm/md/lg) · IconButton · StatPill · GoalTag · TextInput · Toggle · SegmentedControl · Skeleton.
**Molecules:** Card · GradientRing (single progress ring) · DualRings (adherence + review-promptness, nested) · **WeaveLine, the signature motif**: two coloured threads (coach and client) crossing like a braid, encoding _relationship_ health, not raw progress. Four states: splash (draw-in), loading (pulse), idle/health (brightness ∝ real engagement per side), lost-signal (threads pull apart to parallel, flat). Do not simplify it to a generic progress bar: the crossing and the per-side vividness are the point. · NotificationRow · Modal · Sheet · Toast.
**Navigation:** WebHeader · MobileHeaderIOS · MobileHeaderAndroid · BottomNav (iOS/Android variants) · desktop sidebar.
