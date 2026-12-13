import { GLASS_DECK_COLORS } from './colors';
import { KIND_LIGHT_PCM } from './kind-lights';
import { GLASS_DECK_MODES } from './mode';
import { GLASS_LENS_FILL, GLASS_TINTS } from './tuning';
import type { GdColors } from './use-gd-colors';
import { useGlassDeckMode } from './use-glass-deck-mode';

const BY_MODE = Object.fromEntries(
  GLASS_DECK_MODES.map((m) => [
    m,
    {
      ...GLASS_DECK_COLORS[m],
      field: GLASS_TINTS[m].field,
      lensFill: GLASS_LENS_FILL[m],
      pcmClear: KIND_LIGHT_PCM[m].clear,
    },
  ]),
) as Record<'light' | 'dark', GdColors>;

/** Native: the hex colours of the app's own mode (native has no hydration and no CSS variables). */
export const useGdColors = (): GdColors => BY_MODE[useGlassDeckMode()];
