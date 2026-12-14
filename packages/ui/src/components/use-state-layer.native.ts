import { useTheme } from 'tamagui';
import { DANGER_DARKEN, darken, STATE_LAYER_ALPHA, withAlpha } from './state-layer-colours';
import type { StateLayer } from './use-state-layer';

/** Phones: the layers as real colours of this theme (native has no hydration and no CSS variables). */
export const useStateLayer = (): StateLayer => {
  const theme = useTheme();
  const fg = String(theme.fgPrimary?.val);
  const danger = String(theme.statusDangerSolid?.val);
  return {
    hover: withAlpha(fg, STATE_LAYER_ALPHA.hover),
    press: withAlpha(fg, STATE_LAYER_ALPHA.press),
    dangerHover: darken(danger, DANGER_DARKEN.hover),
    dangerPress: darken(danger, DANGER_DARKEN.press),
  };
};
