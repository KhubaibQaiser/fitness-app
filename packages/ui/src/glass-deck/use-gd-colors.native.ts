import { GLASS_DECK_COLORS } from './colors';
import { gdErrorEdge } from './gd-form-logic';
import { GD_LIGHT_SWEEP } from './gd-form-tokens';
import { KIND_LIGHT_PCM } from './kind-lights';
import { GLASS_DECK_MODES } from './mode';
import { GLASS_DECK_SHADOWS, shadowsCss } from './shadows';
import { GLASS_LENS_FILL, GLASS_TINTS } from './tuning';
import type { GdColors } from './use-gd-colors';
import { useGlassDeckMode } from './use-glass-deck-mode';

const BY_MODE = Object.fromEntries(
  GLASS_DECK_MODES.map((m) => [
    m,
    {
      ...GLASS_DECK_COLORS[m],
      field: GLASS_TINTS[m].field,
      g1: GLASS_TINTS[m].g1,
      g2f: GLASS_TINTS[m].g2f,
      g3: GLASS_TINTS[m].g3,
      lensFill: GLASS_LENS_FILL[m],
      pcmClear: KIND_LIGHT_PCM[m].clear,
      ls: GD_LIGHT_SWEEP[m].ls,
      ls0: GD_LIGHT_SWEEP[m].ls0,
      errorEdge: gdErrorEdge(GLASS_DECK_COLORS[m].flag),
      shadow: shadowsCss(GLASS_DECK_SHADOWS[m].shadow),
      shadowNear: shadowsCss(GLASS_DECK_SHADOWS[m].shadowNear),
    },
  ]),
) as Record<'light' | 'dark', GdColors>;

/** Native: the hex colours of the app's own mode (native has no hydration and no CSS variables). */
export const useGdColors = (): GdColors => BY_MODE[useGlassDeckMode()];
