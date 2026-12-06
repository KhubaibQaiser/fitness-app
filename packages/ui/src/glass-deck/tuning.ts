import type { PerMode } from './mode';

/**
 * The glass tuning set (shared design.md section 4.1, owner ruling O196): every tint, and the blur and
 * saturation of mid and near glass, in one place. No glass surface hard-codes an alpha, a blur or a
 * saturation: change a value here and the whole product retunes on web, iPhone and Android.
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

export const GLASS_TINTS: PerMode<GlassTints> = {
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

/** Blur and saturation of the two blurred depths. Far glass has none. Same in both themes. */
export const GLASS_BLUR = {
  mid: { px: 22, saturation: 1.6 },
  near: { px: 40, saturation: 1.7 },
} as const satisfies Record<'mid' | 'near', GlassBlur>;

/**
 * The solid fallback fills (ruled, O200; proposed defaults, no approved file draws them): the glass tint
 * laid flat on the page colour. Used when blur is unavailable, Reduce Transparency, high contrast or
 * "Solid bars" is on.
 */
export const GLASS_SOLID: PerMode<{ readonly midNear: string; readonly far: string }> = {
  light: { midNear: '#f9fbfb', far: '#f4f7f7' },
  dark: { midNear: '#061c21', far: '#061b20' },
};
