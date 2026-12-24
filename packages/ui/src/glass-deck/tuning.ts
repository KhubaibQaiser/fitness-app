import type { PerMode } from './mode';

/**
 * The three owner multipliers (ruling O265, recorded in pull request 379), the maths of the prototypes'
 * glass tuner: `opacity` scales the alpha of the tints in `TUNED_TINTS`, `blur` the blur radius of mid and
 * near glass, `saturation` the part of their saturation above 1. Change a number here and every glass
 * surface on web, iPhone and Android follows; 1, 1, 1 gives the approved values drawn in the prototypes.
 */
export type GlassTuning = {
  readonly opacity: number;
  readonly blur: number;
  readonly saturation: number;
};

export const GD_GLASS_TUNING: GlassTuning = { opacity: 0.5, blur: 0.25, saturation: 1 };

/**
 * The glass tuning set (shared design.md section 4.1, owner ruling O196): every tint, and the blur and
 * saturation of mid and near glass, in one place. No glass surface hard-codes an alpha, a blur or a
 * saturation: the `*_BASE` values below are the approved ones, and the exports every surface reads are
 * those times `GD_GLASS_TUNING`.
 */
export type GlassTints = {
  /** Far glass tint. */
  g1: string;
  /** The second card behind (far glass, one step deeper). */
  gd2: string;
  /** Mid glass tint. */
  g2: string;
  /** Frozen mid glass (a turning card, no live blur). */
  g2f: string;
  /** Near glass tint (and the no-blur fallback). */
  g3: string;
  /** Sliding thumbs, raised chips. */
  thumb: string;
  /** Inset fields. */
  field: string;
  /** The base laid over the sky behind a full-height list. */
  veil: string;
  /** The pinned bar once content passes beneath. */
  bar: string;
};

/** The approved tints, as the prototypes draw them (1x). */
export const GLASS_TINTS_BASE: PerMode<GlassTints> = {
  light: {
    g1: 'rgba(255,255,255,.58)',
    gd2: 'rgba(255,255,255,.5)',
    g2: 'rgba(255,255,255,.62)',
    g2f: 'rgba(255,255,255,.7)',
    g3: 'rgba(255,255,255,.78)',
    thumb: 'rgba(255,255,255,.75)',
    field: 'rgba(255,255,255,.55)',
    veil: 'rgba(228,236,235,.62)',
    bar: 'rgba(243,247,246,.86)',
  },
  dark: {
    g1: 'rgba(4,24,28,.72)',
    gd2: 'rgba(4,24,28,.6)',
    g2: 'rgba(4,24,28,.66)',
    g2f: 'rgba(6,28,33,.8)',
    g3: 'rgba(5,26,31,.8)',
    thumb: 'rgba(255,255,255,.13)',
    field: 'rgba(255,255,255,.07)',
    veil: 'rgba(10,35,41,.62)',
    bar: 'rgba(8,32,38,.88)',
  },
};

export type GlassBlur = { readonly px: number; readonly saturation: number };

/** The approved blur and saturation of the two blurred depths (1x). Far glass has none. Same in both themes. */
export const GLASS_BLUR_BASE = {
  mid: { px: 22, saturation: 1.6 },
  near: { px: 40, saturation: 1.7 },
} as const satisfies Record<'mid' | 'near', GlassBlur>;

/** The tints the tuner scales (its list `T`); `g3`, `veil` and `bar` are not tuned (O265, O549). */
const TUNED_TINTS = ['g1', 'gd2', 'g2', 'g2f', 'thumb', 'field'] as const;

const RGBA = /^rgba\((\d+),(\d+),(\d+),([\d.]+)\)$/;

const scaleAlpha = (css: string, k: number): string => {
  const m = RGBA.exec(css);
  if (m === null) throw new Error(`scaleAlpha: not an rgba(r,g,b,a) tint: ${css}`);
  return `rgba(${m[1]},${m[2]},${m[3]},${Math.min(1, Number((Number(m[4]) * k).toFixed(3)))})`;
};

/** Every tuned tint with its alpha times `opacity` (3 places, at most 1). */
export const tuneGlassTints = (
  base: PerMode<GlassTints>,
  { opacity }: GlassTuning,
): PerMode<GlassTints> => {
  const one = (t: GlassTints): GlassTints => {
    const out = { ...t };
    for (const key of TUNED_TINTS) out[key] = scaleAlpha(t[key], opacity);
    return out;
  };
  return { light: one(base.light), dark: one(base.dark) };
};

/** Blur radius times `blur`; saturation is 1 plus the part above 1 times `saturation`. */
export const tuneGlassBlur = (
  base: typeof GLASS_BLUR_BASE,
  { blur, saturation }: GlassTuning,
): Record<'mid' | 'near', GlassBlur> => {
  const one = (b: GlassBlur): GlassBlur => ({
    px: b.px * blur,
    saturation: Number((1 + (b.saturation - 1) * saturation).toFixed(3)),
  });
  return { mid: one(base.mid), near: one(base.near) };
};

/** The tints every surface reads: the approved ones times the owner's opacity. */
export const GLASS_TINTS: PerMode<GlassTints> = tuneGlassTints(GLASS_TINTS_BASE, GD_GLASS_TUNING);

/**
 * The list's focus lens (shared design.md 9.16; owner, 2026-12-10: "focused/selected row highlight bg needs
 * to be slightly more noticable"): the approved `thumb` at this share of its alpha, not at the owner's
 * `opacity`, whose half was too faint under a row. Every other thumb keeps `GLASS_TINTS.thumb`.
 */
export const GD_LENS_OPACITY = 0.8;
export const GLASS_LENS_FILL: PerMode<string> = {
  light: scaleAlpha(GLASS_TINTS_BASE.light.thumb, GD_LENS_OPACITY),
  dark: scaleAlpha(GLASS_TINTS_BASE.dark.thumb, GD_LENS_OPACITY),
};

/** The blur and saturation every surface reads: the approved ones times the owner's blur and saturation. */
export const GLASS_BLUR = tuneGlassBlur(GLASS_BLUR_BASE, GD_GLASS_TUNING);

/**
 * iOS: the system material has no radius, only a 0 to 100 intensity (expo-blur), so the blur multiplier is
 * taken of full strength. Saturation has no native control on either platform and is not applied there.
 */
export const GLASS_IOS_BLUR_INTENSITY = Math.min(100, 100 * GD_GLASS_TUNING.blur);

/**
 * The solid fallback fills (ruled, O200; proposed defaults, no approved file draws them): the glass tint
 * laid flat on the page colour. Used when blur is unavailable, Reduce Transparency, high contrast or
 * "Solid bars" is on.
 */
export const GLASS_SOLID: PerMode<{ readonly midNear: string; readonly far: string }> = {
  light: { midNear: '#f9fbfb', far: '#f4f7f7' },
  dark: { midNear: '#061c21', far: '#061b20' },
};
