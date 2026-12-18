import { resolveGlassLook, type GlassLook, type GlassSignals } from '../glass/rules';
import { GLASS_DECK_COLORS } from './colors';
import type { GlassDeckMode } from './mode';
import { GLASS_DECK_SHADOWS, type ShadowLayer } from './shadows';
import { GLASS_BLUR, GLASS_SOLID, GLASS_TINTS, type GlassBlur, type GlassTints } from './tuning';

/**
 * One glass surface per depth (shared design.md section 4), as data. The renderers (web CSS, native
 * layers) read this and hold no glass value of their own, so retuning `tuning.ts` retunes every surface.
 */
export type GlassDepth = 'far' | 'mid' | 'near';

/** The tints a depth may wear: its own, or the dock's `g1`, the card two back's `gd2`, a turning card's `g2f`. */
export type GlassTintKey = Extract<keyof GlassTints, 'g1' | 'gd2' | 'g2' | 'g2f' | 'g3'>;

const OWN_TINT: Readonly<Record<GlassDepth, GlassTintKey>> = { far: 'g1', mid: 'g2', near: 'g3' };

/**
 * The light edge: a 1 px ring, bright where light enters (top left), faint where it leaves. Stops are
 * [offset 0 to 1, colour token or `transparent`]; the web and native renderers both read this.
 */
export const GLASS_LIGHT_EDGE = {
  angleDeg: 140,
  stops: [
    [0, 'edgeHi'],
    [0.34, 'transparent'],
    [0.66, 'transparent'],
    [1, 'edgeLo'],
  ],
} as const;

export type LightEdge = {
  angleDeg: 140;
  /** Gradient stops as [offset 0 to 1, colour]. */
  stops: readonly (readonly [number, string])[];
};

/** Where the sheen gradient reaches transparent, of the surface's height. */
export const GLASS_SHEEN_STOP = 0.42;

export type GlassSpec = {
  depth: GlassDepth;
  look: GlassLook;
  /** The fill under the sheen: the tint, or the opaque solid fallback. */
  fill: string;
  /** The top sheen, a 180 degree gradient from this colour to transparent at `sheenStop`. */
  sheen: string;
  sheenStop: typeof GLASS_SHEEN_STOP;
  /** The 1 px inner edge on every surface (`ink-2` in high contrast). */
  edge: string;
  shadow: readonly ShadowLayer[];
  /** Live blur; null on far glass and on every fallback. */
  blur: GlassBlur | null;
  /** Mid and near only. Not drawn in high contrast, where the plain edge must read as an outline. */
  lightEdge: LightEdge | null;
};

/** The platform's accessibility rule, unchanged (`glass/rules.ts`): high contrast, then solid, then glass. */
export const glassDeckLook = (signals: Omit<GlassSignals, 'underOverlay'>): GlassLook =>
  resolveGlassLook({ ...signals, underOverlay: false });

export const glassDeckSpec = (
  depth: GlassDepth,
  mode: GlassDeckMode,
  look: GlassLook,
  tint?: GlassTintKey,
): GlassSpec => {
  const c = GLASS_DECK_COLORS[mode];
  const glass = look === 'glass';
  const solid = GLASS_SOLID[mode];
  const blurred = depth !== 'far';
  return {
    depth,
    look,
    fill: glass ? GLASS_TINTS[mode][tint ?? OWN_TINT[depth]] : blurred ? solid.midNear : solid.far,
    sheen: c.sheen,
    sheenStop: GLASS_SHEEN_STOP,
    edge: look === 'contrast' ? c.ink2 : c.edge,
    // A turning card has no outer shadow: the lift is a separate layer under the slab (today.html `.shd i`).
    shadow: tint === 'g2f' ? [] : GLASS_DECK_SHADOWS[mode][blurred ? 'shadowNear' : 'shadow'],
    // A turning card wears frozen glass (`g2f`): its live blur is swapped out (section 4).
    blur: glass && blurred && tint !== 'g2f' ? GLASS_BLUR[depth] : null,
    lightEdge:
      blurred && look !== 'contrast'
        ? {
            angleDeg: GLASS_LIGHT_EDGE.angleDeg,
            stops: GLASS_LIGHT_EDGE.stops.map(([at, key]) => [
              at,
              key === 'transparent' ? key : c[key],
            ]),
          }
        : null,
  };
};

/** Thumb recipe: every sliding thumb, the desktop rail cursor. */
export const thumbRecipe = (mode: GlassDeckMode) => ({
  fill: GLASS_TINTS[mode].thumb,
  /** `inset 0 1px 0`. */
  topHighlight: GLASS_DECK_COLORS[mode].edgeLo,
  /** `inset 0 0 0 1px`. */
  ring: GLASS_DECK_COLORS[mode].edge,
});

/** Inset field recipe: inputs, choice, Cancel use the `rule` ring; the desktop token disc the `edge` ring. */
export const insetFieldRecipe = (mode: GlassDeckMode, ring: 'rule' | 'edge' = 'rule') => ({
  fill: GLASS_TINTS[mode].field,
  ring: GLASS_DECK_COLORS[mode][ring],
});

/** Recessed well: a level down, inside a glass surface. Padding is `12px 16px` on the phone card's back. */
export const wellRecipe = (mode: GlassDeckMode) => {
  const c = GLASS_DECK_COLORS[mode];
  return {
    radius: 16,
    padding: 16,
    paddingPhoneCardBack: { vertical: 12, horizontal: 16 },
    fill: c.well,
    /** `inset 0 2px 4px -1px`. */
    topShadow: { x: 0, y: 2, blur: 4, spread: -1, color: c.wellSh },
    /** `inset 0 -1px 0`. */
    bottomLight: c.wellLo,
    /** `0 1px 0`, outside. */
    lip: c.wellLip,
  };
};

/** Raised chip: a level up, the one thing above a well. */
export const raisedChipRecipe = (mode: GlassDeckMode) => {
  const c = GLASS_DECK_COLORS[mode];
  return {
    height: 24,
    paddingStart: 8,
    paddingEnd: 10,
    radius: 12,
    fill: GLASS_TINTS[mode].thumb,
    topHighlight: c.edgeLo,
    ring: c.edge,
    /** `0 1px 2px`. */
    drop: { x: 0, y: 1, blur: 2, spread: 0, color: c.wellSh },
  };
};
