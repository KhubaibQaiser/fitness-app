import { TABLET_RANGE_MIN_PX } from '../breakpoints';
import { glass } from '../tokens/floodlight.generated';
import { glassBlurPx, glassPaint, type GlassLook, type GlassTier } from './rules';

/** The web glass surface's class and attributes; `GlassSurface` (web) sets them. The mode is the `<html>` theme class. */
export const GLASS_CLASS = 'gymos-glass';
export const GLASS_STYLE_HREF = 'gymos-glass';

/** Theme keys the web rules read, as Tamagui CSS variables (so they follow the nearest theme). */
export type GlassCssKey =
  | 'glassChrome'
  | 'glassSheet'
  | 'glassFallback'
  | 'glassBorder'
  | 'scrim'
  | 'borderSubtle'
  | 'borderControlStrong'
  | 'bgSurface'
  | 'focusRing';

const MODES = ['light', 'dark'] as const;
const TIERS: GlassTier[] = ['chrome', 'sheet', 'scrim'];

// Tiled SVG turbulence (tokens.md §9.2): hides banding in the blur. Copied from the approved sheet.
const NOISE =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='120' height='120' filter='url(%23n)'/%3E%3C/svg%3E\")";

const S = `.${GLASS_CLASS}`;
const at = (tier: GlassTier) => `${S}[data-glass-tier="${tier}"]`;

const backdrop = (value: string) => `-webkit-backdrop-filter:${value};backdrop-filter:${value};`;

/** One look's paint for every tier, as declarations scoped to `prefix`. */
const paint = (v: (key: GlassCssKey) => string, look: GlassLook, prefix = '') =>
  TIERS.map((tier) => {
    const { fill, edge } = glassPaint(tier, look);
    const sel = `${prefix}${at(tier)}`;
    if (look === 'glass') {
      const ring = edge === null ? '' : `inset 0 0 0 1px ${v(edge)},`;
      const shadow =
        tier === 'scrim'
          ? 'box-shadow:none;'
          : `box-shadow:${ring}var(--gymos-glass-highlight),var(--gymos-glass-shadow);`;
      return `${sel}{background-color:${v(fill)};${shadow}}`;
    }
    const ring = edge === null ? 'none' : `0 0 0 1px ${v(edge)}`;
    return `${sel}{background-color:${v(fill)};${backdrop('none')}box-shadow:${ring};}${sel}::after{display:none;}`;
  }).join('');

/**
 * The web glass rules (F3 requirement 1): `backdrop-filter` with its `-webkit-` twin, the noise texture,
 * the per-mode tokens, and the fallbacks. `@supports not`, `prefers-reduced-transparency` and
 * `prefers-contrast: more` are CSS, so they hold before hydration; the "Solid bars" preference and the
 * layer budget arrive as `data-glass-look`. Later rules win, so high contrast beats every other fallback.
 */
export const glassWebCss = (v: (key: GlassCssKey) => string): string => {
  const modes = MODES.map((mode) => {
    const t = glass[mode];
    // Light is the default. Dark is the same rules under the `<html>` theme class, later in the sheet, so it wins
    // (ADR-0028 Decision 5.3: no attribute written from JavaScript while drawing). `:where()` adds no specificity,
    // so the fallbacks below still beat both, as they did when these keyed on an attribute.
    const sel = `${mode === 'dark' ? ':where(html.t_dark) ' : ''}${S}`;
    const blur = (tier: GlassTier, width: number) =>
      backdrop(`blur(${glassBlurPx(tier, width, mode)}px) saturate(${t.saturate})`);
    return (
      `${sel}{--gymos-glass-highlight:${t.highlight};--gymos-glass-shadow:${t.shadow};--gymos-glass-noise:${t.noiseOpacity};${blur('chrome', 0)}}` +
      `${sel}[data-glass-tier="sheet"]{${blur('sheet', 0)}}` +
      `@media (min-width:${TABLET_RANGE_MIN_PX}px){${sel}[data-glass-tier="sheet"]{${blur('sheet', TABLET_RANGE_MIN_PX)}}}`
    );
  }).join('');

  return (
    `${S}::after{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;opacity:var(--gymos-glass-noise);background-image:${NOISE};}` +
    modes +
    paint(v, 'glass') +
    // Every fallback below has the same specificity, so the last match wins: contrast comes last.
    paint(v, 'solid', '[data-glass-look="solid"]') +
    `@supports not ((backdrop-filter:blur(1px)) or (-webkit-backdrop-filter:blur(1px))){${paint(v, 'solid', ':root ')}}` +
    `@media (prefers-reduced-transparency:reduce){${paint(v, 'solid', ':root ')}}` +
    paint(v, 'contrast', '[data-glass-look="contrast"]') +
    `@media (prefers-contrast:more){${paint(v, 'contrast', ':root ')}}` +
    // Focus on glass: the ring with a 2 px surface halo inside it, so it reads over any backdrop.
    // `:root` outranks the app's global `html[data-theme] *:focus-visible` colour.
    `:root ${S} :focus-visible{outline:2px solid ${v('focusRing')};outline-offset:2px;box-shadow:0 0 0 2px ${v('bgSurface')};}`
  );
};
