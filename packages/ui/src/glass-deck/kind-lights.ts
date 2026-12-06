import type { PerMode } from './mode';

/** The four kinds that light the sky and the stage behind a card (shared design.md section 2.4). */
export type LightKind = 'flag' | 'over' | 'draft' | 'clear';

/** A kind's light `pc`. Never used as text. */
export const KIND_LIGHT_PC: Readonly<Record<LightKind, string>> = {
  flag: '#ff6a4d',
  over: '#ffb347',
  draft: '#35c9b5',
  clear: '#3fd98a',
};

/** Share of the light kept when it is mixed with white: .65 in light (35% white), 1 in dark. */
export const LIGHT_MIX: PerMode<number> = { light: 0.65, dark: 1 };

/**
 * `pcm`, pre-mixed per theme (React Native has no `color-mix`). `kind-lights.test.ts` recomputes every
 * entry from `KIND_LIGHT_PC` and `LIGHT_MIX`, so the two cannot drift.
 */
export const KIND_LIGHT_PCM: PerMode<Readonly<Record<LightKind, string>>> = {
  light: {
    flag: 'rgb(255,158,139)',
    over: 'rgb(255,206,135)',
    draft: 'rgb(124,220,207)',
    clear: 'rgb(130,230,179)',
  },
  dark: {
    flag: 'rgb(255,106,77)',
    over: 'rgb(255,179,71)',
    draft: 'rgb(53,201,181)',
    clear: 'rgb(63,217,138)',
  },
};

/** The strength tokens (shared design.md section 2.4). */
export type GlassDeckStrength = {
  /** Opacity of the two sky pools. */
  poolA: number;
  /** Opacity of the stage light behind a card. */
  needA: number;
  /** Opacity of the grain. */
  grainA: number;
};

export const GLASS_DECK_STRENGTH: PerMode<GlassDeckStrength> = {
  light: { poolA: 0.8, needA: 0.55, grainA: 0.035 },
  dark: { poolA: 0.5, needA: 0.34, grainA: 0.06 },
};
