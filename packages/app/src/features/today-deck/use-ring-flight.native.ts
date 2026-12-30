import { useEffectEvent, useLayoutEffect, useRef, type ComponentRef } from 'react';
import type { View } from 'react-native';
import {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { GD_BEZIER, GD_SPRINGS, gdSpringCurve } from '@gymos/ui';
import { flightFrom, type Box } from './today-native-frames';
import type { RingAt } from './use-deck-state';

/**
 * Native: the week ring moves between the header and the stage (design.md 5.8, O224) as one flight. Each
 * place the ring is drawn reports its box (`onLayout`); when the ring has just moved, the new one starts
 * over the old box and springs home on the layout spring, its text hidden for the first 70%. The new box is
 * measured when the move commits and on layout; until it is known the ring is hidden, so it never shows a
 * frame in its final place first. `onLanded` runs when
 * it lands, at once when there is no flight.
 */
export const useRingFlight = (ring: RingAt, reduced: boolean, onLanded: () => void) => {
  const ref = useRef<ComponentRef<typeof View>>(null);
  const last = useRef<Box | null>(null);
  const pending = useRef(false);
  const played = useRef(-1);
  const landed = useRef(onLanded);
  useLayoutEffect(
    function syncRingLandingCallback() {
      landed.current = onLanded;
    },
    [onLanded],
  );
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const scale = useSharedValue(1);
  const shown = useSharedValue(1);
  const text = useSharedValue(1);

  const land = () => landed.current();

  const onLayout = () => {
    ref.current?.measureInWindow((x, y, width, height) => {
      const now = { x, y, width, height };
      const from = last.current;
      last.current = now;
      if (!pending.current) return;
      pending.current = false;
      if (from === null || from.width === 0 || width === 0) {
        shown.value = 1;
        land();
        return;
      }
      const f = flightFrom(from, now);
      tx.value = f.dx;
      ty.value = f.dy;
      scale.value = f.scale;
      text.value = 0;
      shown.value = 1;
      const spring = { ...GD_SPRINGS.layout };
      tx.value = withSpring(0, spring);
      ty.value = withSpring(0, spring);
      scale.value = withSpring(1, spring, (done) => {
        'worklet';
        if (done === true) scheduleOnRN(land);
      });
      text.value = withTiming(1, {
        duration: gdSpringCurve('layout').durationMs,
        easing: Easing.bezier(...GD_BEZIER.scriptOut),
      });
    });
  };

  const measureFlight = useEffectEvent(onLayout);
  useLayoutEffect(
    function syncNativeRingFlight() {
      if (played.current === ring.n) return;
      played.current = ring.n;
      if (!ring.fly || reduced || last.current === null) {
        pending.current = false;
        landed.current();
        return;
      }
      pending.current = true;
      shown.set(0);
      // Measured now as well as on layout: a ring that stays in the same view gets no new `onLayout`, and
      // would stay hidden (the web measures every commit the same way).
      measureFlight();
    },
    [ring.n, ring.fly, reduced, shown],
  );

  return {
    ref,
    onLayout,
    ringStyle: useAnimatedStyle(() => ({
      opacity: shown.value,
      transform: [{ translateX: tx.value }, { translateY: ty.value }, { scale: scale.value }],
    })),
    // Hidden for the first 70% of the flight, then in (today.html RING_TEXT keyframes).
    textStyle: useAnimatedStyle(() => ({
      opacity: interpolate(text.value, [0, 0.7, 1], [0, 0, 1]),
    })),
  };
};
