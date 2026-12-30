import { useEffect, useRef } from 'react';
import {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useReducedMotion } from '../../motion/use-reduced-motion';
import { GD_BEZIER, GD_MS, GD_SPRINGS } from '../gd-motion';
import { withGdSegments } from '../gd-sequence.native';
import { GD_TOKEN, gdTokenLook, type GdTokenState } from './gd-avatar-logic';

/**
 * Native token motion (9.4): the state layers fade over 240 ms, the check scales from .4 on the control
 * spring, the badge scales out to .4, and the pop is two timed segments on the control curve's bezier
 * (native has no `linear()`). Reduced motion: 120 ms linear fades, no scale, no pop.
 */
export const useGdTokenMotion = (state: GdTokenState, hasBadge: boolean, pop: number) => {
  const reduced = useReducedMotion();
  const l = gdTokenLook(state);
  const done = useSharedValue(l.showCheck ? 1 : 0);
  const loading = useSharedValue(state === 'loading' ? 1 : 0);
  const todo = useSharedValue(l.showInitials ? 1 : 0);
  const badge = useSharedValue(hasBadge && l.showBadge ? 1 : 0);
  const icon = useSharedValue(l.showCheck ? 1 : GD_TOKEN.iconScale);
  const scale = useSharedValue(1);
  const popped = useRef(pop);

  useEffect(
    function syncTokenState() {
      const fade = reduced
        ? { duration: GD_MS.reduced, easing: Easing.linear }
        : { duration: GD_TOKEN.stateMs, easing: Easing.bezier(...GD_BEZIER.ease) };
      done.value = withTiming(l.showCheck ? 1 : 0, fade);
      loading.value = withTiming(state === 'loading' ? 1 : 0, fade);
      todo.value = withTiming(l.showInitials ? 1 : 0, fade);
      badge.value = withTiming(hasBadge && l.showBadge ? 1 : 0, fade);
      const target = l.showCheck ? 1 : GD_TOKEN.iconScale;
      icon.value = reduced ? target : withSpring(target, GD_SPRINGS.control);
    },
    [
      state,
      hasBadge,
      reduced,
      l.showCheck,
      l.showInitials,
      l.showBadge,
      done,
      loading,
      todo,
      badge,
      icon,
    ],
  );

  useEffect(
    function playTokenPop() {
      if (pop === popped.current) return;
      popped.current = pop;
      if (reduced) return;
      scale.value = withGdSegments(
        [1, GD_TOKEN.popScale, 1],
        GD_TOKEN.popOffsets,
        GD_TOKEN.popMs,
        GD_BEZIER.controlFallback,
      );
    },
    [pop, reduced, scale],
  );

  return {
    wrap: useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] })),
    plate: useAnimatedStyle(() => ({ opacity: 1 - loading.value })),
    field: useAnimatedStyle(() => ({ opacity: loading.value })),
    lens: useAnimatedStyle(() => ({ opacity: done.value })),
    initials: useAnimatedStyle(() => ({ opacity: todo.value })),
    check: useAnimatedStyle(() => ({
      opacity: done.value,
      transform: [{ scale: icon.value }],
    })),
    badge: useAnimatedStyle(() => ({
      opacity: badge.value,
      transform: [{ scale: GD_TOKEN.iconScale + (1 - GD_TOKEN.iconScale) * badge.value }],
    })),
  };
};
