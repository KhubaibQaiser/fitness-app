import { useEffect, useRef, useState } from 'react';
import {
  Easing,
  interpolate,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import {
  GD_BEZIER,
  GD_DOCK_BADGE,
  GD_MS,
  gdDockBadgeRose,
  GLASS_DECK_COLORS,
  useGlassDeckMode,
  useReducedMotion,
} from '@gymos/ui';

const never = ReduceMotion.Never;

/**
 * Native: the Inbox count's motion (9.3). It arrives and leaves by opacity over 240 ms and scale .4 to 1 over 390
 * ms on the control curve (one progress value on `GD_BEZIER.controlFallback`, shared 10.10); when the number rises
 * it pops to 1.16 at 35% of 420 ms, as a `withSequence` of two segments, 147 and 273 ms, each on the same curve.
 * Reduced motion: a 120 ms fade, no scale, no pop. Every animation sets `ReduceMotion.Never`: the screen picks
 * the reduced motion itself
 * (https://docs.swmansion.com/react-native-reanimated/docs/guides/accessibility). `shown` keeps the last words
 * while the badge leaves; it is null until the first count, which is then drawn still (the figure rolls only from
 * one count to the next). Web: `use-gd-dock-badge.ts`.
 */
export const useGdDockBadge = (badge: string | null) => {
  const mode = useGlassDeckMode();
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(badge);
  if (badge !== null && badge !== shown) setShown(badge);
  const on = badge !== null;
  const opacity = useSharedValue(on ? 1 : 0);
  const grow = useSharedValue(on ? 1 : 0);
  const pop = useSharedValue(1);
  const before = useRef(badge);
  useEffect(() => {
    const rose = gdDockBadgeRose(before.current, badge);
    before.current = badge;
    const curve = Easing.bezier(...GD_BEZIER.controlFallback);
    opacity.value = withTiming(on ? 1 : 0, {
      duration: reduced ? GD_MS.reduced : GD_MS.move,
      easing: reduced ? Easing.linear : Easing.bezier(...GD_BEZIER.ease),
      reduceMotion: never,
    });
    grow.value = reduced
      ? 1
      : withTiming(on ? 1 : 0, { duration: GD_MS.ui, easing: curve, reduceMotion: never });
    if (!rose || reduced) return;
    const { scale, at, ms } = GD_DOCK_BADGE.pop;
    pop.value = withSequence(
      never,
      withTiming(scale, { duration: ms * at, easing: curve, reduceMotion: never }),
      withTiming(1, { duration: ms * (1 - at), easing: curve, reduceMotion: never }),
    );
  }, [badge, on, reduced, opacity, grow, pop]);
  const style = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [
      { scale: interpolate(grow.value, [0, 1], [GD_DOCK_BADGE.scaleFrom, 1]) * pop.value },
    ],
  }));
  return { shown, style, c: GLASS_DECK_COLORS[mode] };
};
