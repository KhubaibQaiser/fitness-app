import { useEffect, useState } from 'react';
import {
  Easing,
  LinearTransition,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
  type EntryAnimationsValues,
} from 'react-native-reanimated';
import { GD_BEZIER, GD_MS, GD_SPRINGS } from '@gymos/ui';
import { riseDelay, TOKEN_MOTION, tokenEntrance, type TokenEntrance } from './today-token-moves';
import { ringBox, useTokenRow } from './use-token-row';

const LAYOUT = GD_SPRINGS.layout;

/** Entrance (5.1 item 4): from 8 px down, 70% and clear, to rest on the layout spring after `delay`. */
const rise = (delay: number) => (_: EntryAnimationsValues) => {
  'worklet';
  return {
    initialValues: { opacity: 0, transform: [{ translateY: 8 }, { scale: 0.7 }] },
    animations: {
      opacity: withDelay(delay, withSpring(1, LAYOUT)),
      transform: [
        { translateY: withDelay(delay, withSpring(0, LAYOUT)) },
        { scale: withDelay(delay, withSpring(1, LAYOUT)) },
      ],
    },
  };
};

/** A token that appears on a filter change grows in from .5 over 300 ms `OUT` (5.3 step 2). */
const appear = (_: EntryAnimationsValues) => {
  'worklet';
  const timing = { duration: TOKEN_MOTION.appearMs, easing: Easing.bezier(...GD_BEZIER.scriptOut) };
  return {
    initialValues: { opacity: 0, transform: [{ scale: 0.5 }] },
    animations: { opacity: withTiming(1, timing), transform: [{ scale: withTiming(1, timing) }] },
  };
};

/**
 * Native token row motion (design.md 3.4, 5.1, 5.3): tokens mounted with a new entrance rise in, 28 ms
 * apart in markup order ("+N" last); tokens mounted later (a filter change) grow in; kept tokens slide to
 * their new place on the layout spring. The current-client ring jumps to place on first layout, then
 * slides on the control spring and fades over 240 ms. Reduced motion: nothing moves.
 */
export const useTodayTokens = (
  index: number,
  entrance: number,
  order: readonly string[],
  visible: readonly string[],
  reduced: boolean,
) => {
  const row = useTokenRow(index, reduced);
  const [lastEntrance, setLastEntrance] = useState<TokenEntrance>({ wave: 0, rising: new Set() });
  const deal = tokenEntrance(lastEntrance, entrance, visible);
  if (deal !== lastEntrance) setLastEntrance(deal);

  const x = useSharedValue(ringBox(Math.max(0, index)).x);
  const on = useSharedValue(index < 0 ? 0 : 1);
  useEffect(
    function animateCurrentTokenRing() {
      const to = ringBox(Math.max(0, index)).x;
      const shown = index < 0 ? 0 : 1;
      if (!row.settled || reduced) {
        x.value = to;
        on.value = shown;
        return;
      }
      x.value = withSpring(to, GD_SPRINGS.control);
      on.value = withTiming(shown, {
        duration: GD_MS.move,
        easing: Easing.bezier(...GD_BEZIER.ease),
      });
    },
    [index, row.settled, reduced, x, on],
  );

  return {
    row,
    ringStyle: useAnimatedStyle(() => ({
      opacity: on.value,
      transform: [{ translateX: x.value }],
    })),
    /** A token's entering and layout animations; none under reduced motion. */
    motion: (id: string) =>
      reduced
        ? {}
        : {
            entering: deal.rising.has(id) ? rise(riseDelay(order, id)) : appear,
            layout: LinearTransition.springify()
              .mass(1)
              .damping(LAYOUT.damping)
              .stiffness(LAYOUT.stiffness),
          },
  };
};
