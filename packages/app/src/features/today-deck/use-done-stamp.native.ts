import { useEffect } from 'react';
import {
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { GD_BEZIER, GD_MS } from '@gymos/ui';

/** The sweep's band: 55% of the card wide, from −110% to 290% of its own width (5.7). */
const SWEEP = { from: -110, to: 290, ms: 520, curve: [0.4, 0, 0.2, 1] } as const;

/**
 * Native: the done moment's stamp, check and sweep (design.md 5.7). The disc scales .3 to 1 on the card
 * curve over 300 ms while its opacity rises in 80 ms; the check draws over 240 ms `OUT` after 60 ms; the band
 * of light crosses the glass at .9 over 520 ms. Reduced motion: each fades in over 120 ms, nothing moves.
 */
export const useDoneStamp = (on: boolean, reduced: boolean, cardWidth: number) => {
  const s = useSharedValue(0.3);
  const o = useSharedValue(0);
  const dash = useSharedValue(30);
  const sweep = useSharedValue(0);

  useEffect(() => {
    const lin = { duration: GD_MS.reduced, easing: Easing.linear };
    if (!on) {
      s.value = 0.3;
      o.value = 0;
      dash.value = 30;
      sweep.value = 0;
      return;
    }
    if (reduced) {
      s.value = 1;
      dash.value = 0;
      o.value = withTiming(1, lin);
      return;
    }
    s.value = withTiming(1, { duration: 300, easing: Easing.bezier(...GD_BEZIER.card) });
    o.value = withTiming(1, { duration: 80, easing: Easing.linear });
    dash.value = withDelay(
      60,
      withTiming(0, { duration: 240, easing: Easing.bezier(...GD_BEZIER.out) }),
    );
    sweep.value = withTiming(1, { duration: SWEEP.ms, easing: Easing.bezier(...SWEEP.curve) });
  }, [on, reduced, s, o, dash, sweep]);

  const band = cardWidth * 0.55;
  return {
    disc: useAnimatedStyle(() => ({ opacity: o.value, transform: [{ scale: s.value }] })),
    check: useAnimatedProps(() => ({ strokeDashoffset: dash.value })),
    sweep: useAnimatedStyle(() => ({
      opacity: on && !reduced ? 0.9 : 0,
      transform: [
        { translateX: ((SWEEP.from + (SWEEP.to - SWEEP.from) * sweep.value) / 100) * band },
      ],
    })),
  };
};
