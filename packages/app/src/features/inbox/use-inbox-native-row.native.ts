import { useEffect, useState } from 'react';
import {
  Easing,
  interpolateColor,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { GD_BEZIER, GD_MS, useGdRow, type GdColors } from '@gymos/ui';
import type { InboxNotice } from './inbox-copy';
import { useInboxNativeSwipe } from './use-inbox-native-swipe.native';

const never = ReduceMotion.Never;

/**
 * One notice row's behaviour (design.md 7.2, 7.4, 7.7): the press to .98, the swipe, and the read move. Marked
 * read, the name cuts to the read weight as the move starts (O459) and every colour and the dot change over 240
 * ms after the row's `delay`; under reduced motion over 120 ms with no wait.
 */
export const useInboxNativeRow = ({
  n,
  c,
  reduced,
  delay,
  offline,
  onSwipeMark,
  onSwiped,
}: {
  n: InboxNotice;
  c: GdColors;
  reduced: boolean;
  delay: number;
  offline: boolean;
  onSwipeMark: (n: InboxNotice) => void;
  onSwiped: () => void;
}) => {
  const press = useGdRow('phone', false, false);
  const swipe = useInboxNativeSwipe({
    enabled: n.unread && !offline,
    reduced,
    onMark: () => onSwipeMark(n),
    onStart: onSwiped,
  });

  // One progress value for every colour and the dot (7.4).
  const read = useSharedValue(n.unread ? 0 : 1);
  const [weightRead, setWeightRead] = useState(!n.unread);
  useEffect(() => {
    const wait = reduced ? 0 : delay;
    read.value = withDelay(
      wait,
      withTiming(n.unread ? 0 : 1, {
        duration: reduced ? GD_MS.reduced : 240,
        easing: reduced ? Easing.linear : Easing.bezier(...GD_BEZIER.ease),
        reduceMotion: never,
      }),
      never,
    );
    // The weight is in the font face, so it cannot fade: it cuts as the row's move starts (O459).
    const timer = setTimeout(() => setWeightRead(!n.unread), wait);
    return () => clearTimeout(timer);
  }, [n.unread, delay, reduced, read]);

  const strong = n.family !== 'draft';
  const kind = n.family === 'flag' ? c.flag : c.over;
  const name = useAnimatedStyle(() => ({
    color: interpolateColor(read.value, [0, 1], [c.inkSky, c.ink2]),
  }));
  const status = useAnimatedStyle(() => ({
    color: interpolateColor(read.value, [0, 1], [strong ? kind : c.ink2, c.ink2]),
  }));
  const action = useAnimatedStyle(() => ({
    color: interpolateColor(read.value, [0, 1], [c.ink, c.ink2]),
  }));
  const dot = useAnimatedStyle(() => ({
    opacity: 1 - read.value,
    transform: [{ scale: 1 - 0.6 * read.value }],
  }));
  const iconOut = useAnimatedStyle(() => ({ opacity: 1 - read.value }));
  const iconIn = useAnimatedStyle(() => ({ opacity: read.value }));
  const move = useAnimatedStyle(() => ({ transform: [{ translateX: -swipe.pull.value }] }));
  return {
    press,
    swipe,
    weightRead,
    styles: { name, status, action, dot, move, iconOut, iconIn },
    /** The colours the icons start from (they end on `ink-2`). */
    icons: { status: strong ? kind : c.ink2, action: c.ink },
  };
};
