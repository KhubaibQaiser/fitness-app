import { useEffect, useRef } from 'react';
import {
  Easing,
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { GD_BEZIER, GD_MS } from '@gymos/ui';
import { STACK } from './today-deck-layout';
import { dealStart, depthPlace, TURN } from './today-native-frames';

export type CardPlace = {
  depth: number;
  /** Leaving the kept four by a fade (a filter or a back step, 5.3). */
  gone: boolean;
  /** Part of the entrance's deal (5.1). */
  deal: boolean;
  /** The card's own height, the deal's 46%. */
  height: number;
  reduced: boolean;
  /** The top card is turning: the cards behind dip 5 px and to 98.5% at the half (5.6). */
  dip: SharedValue<number> | null;
};

/**
 * Native: the card's place in the stack (design.md 3.5, 5.1, 5.3, 5.9). A new card starts one step behind
 * its depth (in the deal, 46% down and 94%) at opacity 0 and moves to its depth on the card curve (440 ms)
 * while its opacity rises over 240 ms; the deal starts the card three back first, 70 ms apart. A card that
 * leaves by a fade goes to 0 where it stands. Reduced motion: no movement, 120 ms fades.
 */
export const useCardPlace = ({ depth, gone, deal, height, reduced, dip }: CardPlace) => {
  const start = deal && !reduced ? dealStart(height) : depthPlace(reduced ? depth : depth + 1);
  const y = useSharedValue(start.y);
  const scale = useSharedValue(start.scale);
  const opacity = useSharedValue(0);
  const first = useRef(true);

  useEffect(() => {
    const to = depthPlace(depth);
    const shown = gone || depth > 2 ? 0 : 1;
    const move = { duration: GD_MS.card, easing: Easing.bezier(...GD_BEZIER.card) };
    const fade = reduced
      ? { duration: GD_MS.reduced, easing: Easing.linear }
      : { duration: GD_MS.move, easing: Easing.bezier(...GD_BEZIER.ease) };
    const wait =
      first.current && deal && !reduced ? (STACK.kept - 1 - depth) * STACK.dealStepMs : 0;
    first.current = false;
    if (reduced) {
      y.value = to.y;
      scale.value = to.scale;
    } else {
      y.value = withDelay(wait, withTiming(to.y, move));
      scale.value = withDelay(wait, withTiming(to.scale, move));
    }
    opacity.value = withDelay(wait, withTiming(shown, fade));
  }, [depth, gone, deal, reduced, y, scale, opacity]);

  return useAnimatedStyle(() => {
    const p = dip === null ? 0 : dip.value;
    const dy = interpolate(p, [0, 0.5, 1], [0, TURN.dipY, 0], Extrapolation.CLAMP);
    const ds = interpolate(p, [0, 0.5, 1], [1, TURN.dipScale, 1], Extrapolation.CLAMP);
    // The card view sets `transformOrigin: '50% 0%'`: it scales from the top centre.
    return {
      opacity: opacity.value,
      transform: [{ translateY: y.value + dy }, { scale: scale.value * ds }],
    };
  });
};
