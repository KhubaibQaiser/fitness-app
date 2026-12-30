import { GLASS_DECK_COLORS } from './colors';
import { gdErrorEdge } from './gd-form-logic';
import { GD_LIGHT_SWEEP } from './gd-form-tokens';
import { KIND_LIGHT_PCM } from './kind-lights';
import type { GlassDeckMode, PerMode } from './mode';
import { GLASS_DECK_SHADOWS, shadowsCss } from './shadows';
import { GLASS_LENS_FILL, GLASS_TINTS } from './tuning';
import type { GdColors } from './use-gd-colors';
import { useGlassDeckMode } from './use-glass-deck-mode';

const colorsFor = (mode: GlassDeckMode): GdColors => ({
  ...GLASS_DECK_COLORS[mode],
  field: GLASS_TINTS[mode].field,
  g1: GLASS_TINTS[mode].g1,
  g2f: GLASS_TINTS[mode].g2f,
  g3: GLASS_TINTS[mode].g3,
  lensFill: GLASS_LENS_FILL[mode],
  pcmClear: KIND_LIGHT_PCM[mode].clear,
  ls: GD_LIGHT_SWEEP[mode].ls,
  ls0: GD_LIGHT_SWEEP[mode].ls0,
  errorEdge: gdErrorEdge(GLASS_DECK_COLORS[mode].flag),
  shadow: shadowsCss(GLASS_DECK_SHADOWS[mode].shadow),
  shadowNear: shadowsCss(GLASS_DECK_SHADOWS[mode].shadowNear),
});

const BY_MODE: PerMode<GdColors> = {
  light: colorsFor('light'),
  dark: colorsFor('dark'),
};

/** Native: the hex colours of the app's own mode (native has no hydration and no CSS variables). */
export const useGdColors = (): GdColors => BY_MODE[useGlassDeckMode()];
