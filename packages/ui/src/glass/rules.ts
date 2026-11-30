import { TABLET_RANGE_MIN_PX } from '../breakpoints';
import { glass } from '../tokens/floodlight.generated';

/**
 * Glass rules for F3 (docs/revamp/20-foundation.md#f3-glass-chrome, ADR-0019 decision 6,
 * tokens.md §9). Native-free: the surfaces in `@gymos/platform` read them.
 */

/** The only surfaces that may be glass. Tables, lists, forms, data cards and chips never are. */
export const GLASS_SURFACES = [
  'topBar',
  'tabBar',
  'stickyHeader',
  'sheet',
  'paletteScrim',
] as const;
export type GlassSurfaceKind = (typeof GLASS_SURFACES)[number];

/** Chrome carries `fg.primary` only; the sheet may carry secondary text, links and inputs. */
export type GlassTier = 'chrome' | 'sheet' | 'scrim';

export const tierOf = (surface: GlassSurfaceKind): GlassTier => {
  switch (surface) {
    case 'topBar':
    case 'tabBar':
    case 'stickyHeader':
      return 'chrome';
    case 'sheet':
      return 'sheet';
    case 'paletteScrim':
      return 'scrim';
    default: {
      const unknown: never = surface;
      throw new Error(`tierOf: unknown glass surface ${String(unknown)}`);
    }
  }
};

/** What is open over the chrome, for the layer budget. */
export type GlassOverlay = 'none' | 'sheet' | 'sideSheet' | 'palette';

/** At most two glass layers per viewport (tokens.md §9.4). */
export const MAX_GLASS_LAYERS = 2;

/**
 * Whether a surface turns solid because an overlay's scrim covers it (O52): under a bottom sheet the
 * tab bar and any top bar go solid while the sticky header stays glass above the scrim; the web side
 * sheet has no scrim, so nothing changes; under the command palette everything but its scrim does.
 */
export const isSolidUnder = (surface: GlassSurfaceKind, overlay: GlassOverlay): boolean => {
  switch (overlay) {
    case 'none':
    case 'sideSheet':
      return false;
    case 'sheet':
      return surface === 'tabBar' || surface === 'topBar';
    case 'palette':
      return surface !== 'paletteScrim';
    default: {
      const unknown: never = overlay;
      throw new Error(`isSolidUnder: unknown overlay ${String(unknown)}`);
    }
  }
};

export type GlassSignals = {
  /** iOS Reduce Transparency, web `prefers-reduced-transparency: reduce`. */
  reduceTransparency: boolean;
  /** Web `prefers-contrast: more`, iOS darker system colours, Android high text contrast. */
  highContrast: boolean;
  /** The stored "Solid bars" preference (S11 builds its toggle). */
  solidBars: boolean;
  /** No `backdrop-filter`, Android below API 31, or no blur target to read from. */
  blurUnavailable: boolean;
  /** Under an open overlay's scrim (`isSolidUnder`). */
  underOverlay: boolean;
};

/** `contrast` is the solid fallback with `border.controlStrong` edges (O55). */
export type GlassLook = 'glass' | 'solid' | 'contrast';

export const resolveGlassLook = (signals: GlassSignals): GlassLook => {
  if (signals.highContrast) return 'contrast';
  const solid =
    signals.reduceTransparency ||
    signals.solidBars ||
    signals.blurUnavailable ||
    signals.underOverlay;
  return solid ? 'solid' : 'glass';
};

/** Theme keys (the Tamagui theme, `tokens/floodlight.generated.ts`) a surface paints with. */
export type GlassPaint = {
  fill: 'glassChrome' | 'glassSheet' | 'glassFallback' | 'scrim';
  edge: 'glassBorder' | 'borderSubtle' | 'borderControlStrong' | null;
};

/**
 * Fill and hairline per tier and look. The fallbacks are never an unblurred tint: they paint the solid
 * `glass.fallback`. The scrim's fallback is the plain scrim, because an opaque scrim would blank the page.
 */
export const glassPaint = (tier: GlassTier, look: GlassLook): GlassPaint => {
  if (tier === 'scrim') return { fill: 'scrim', edge: null };
  if (look === 'glass')
    return { fill: tier === 'chrome' ? 'glassChrome' : 'glassSheet', edge: 'glassBorder' };
  return {
    fill: 'glassFallback',
    edge: look === 'contrast' ? 'borderControlStrong' : 'borderSubtle',
  };
};

/** Blur on phones is at most 20 px (tokens.md §9.4). */
export const PHONE_BLUR_MAX_PX = 20;

/**
 * The blur radius in px. Chrome and the palette scrim use `glass.blur.chrome`; the sheet uses its 32 px
 * token from 744 px of window width and is capped at 20 px below it (O52).
 */
export const glassBlurPx = (
  tier: GlassTier,
  windowWidth: number,
  mode: 'light' | 'dark',
): number => {
  const tokens = glass[mode];
  if (tier !== 'sheet') return tokens.blurChrome;
  return windowWidth >= TABLET_RANGE_MIN_PX
    ? tokens.blurSheet
    : Math.min(tokens.blurSheet, PHONE_BLUR_MAX_PX);
};
