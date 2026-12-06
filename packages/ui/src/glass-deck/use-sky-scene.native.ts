import { useWindowDimensions } from 'react-native';
import { GLASS_DECK_COLORS } from './colors';
import { GLASS_DECK_STRENGTH } from './kind-lights';
import { poolColors, poolPlaces, poolRadiusPx } from './sky-maths';
import { useGlassDeckMode } from './use-glass-deck-mode';
import { useSkyHour } from './use-sky-hour';

/** Everything the native sky draws from: the mode's colours and strengths, the window, and the pools' place, colour and size. */
export const useSkyScene = () => {
  const mode = useGlassDeckMode();
  const hour = useSkyHour();
  const { width, height } = useWindowDimensions();
  return {
    width,
    height,
    colors: GLASS_DECK_COLORS[mode],
    strength: GLASS_DECK_STRENGTH[mode],
    places: poolPlaces(hour, width, height),
    pools: poolColors(hour, mode),
    radius: poolRadiusPx(width, height),
    vmax: Math.max(width, height) / 100,
  };
};
