import { useEffect, useRef } from 'react';
import {
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useReducedMotion } from '../../motion/use-reduced-motion';
import { GD_BEZIER } from '../gd-motion';
import { GD_RING_MOTION } from '../gd-ring-maths';
import { withGdSegments } from '../gd-sequence.native';

/**
 * Native ring motion (9.5): the arc offset over 620 ms and the stroke width over 390 ms on `out`; a bump and a
 * bloom, each as timed segments on `out` (10.10). Reduced motion cuts all of them (10.6: CSS animations are off).
 */
export const useGdRingMotion = (offset: number, stroke: number, bump: number, hero: boolean) => {
  const reduced = useReducedMotion();
  const arcOffset = useSharedValue(offset);
  const arcStroke = useSharedValue(stroke);
  const scale = useSharedValue(1);
  const bloom = useSharedValue(0);
  const played = useRef(bump);

  useEffect(
    function syncRingArc() {
      if (reduced) {
        arcOffset.value = offset;
        arcStroke.value = stroke;
        return;
      }
      const out = Easing.bezier(...GD_BEZIER.out);
      arcOffset.value = withTiming(offset, { duration: GD_RING_MOTION.arcMs, easing: out });
      arcStroke.value = withTiming(stroke, { duration: GD_RING_MOTION.strokeMs, easing: out });
    },
    [offset, stroke, reduced, arcOffset, arcStroke],
  );

  useEffect(
    function playRingBump() {
      if (bump === played.current) return;
      played.current = bump;
      if (reduced) return;
      const m = hero ? GD_RING_MOTION.heroBump : GD_RING_MOTION.bump;
      const b = hero ? GD_RING_MOTION.heroBloom : GD_RING_MOTION.bloom;
      scale.value = withGdSegments([1, m.scale, 1], m.offsets, m.ms, GD_BEZIER.out);
      bloom.value = withGdSegments([0, b.peak, 0], b.offsets, b.ms, GD_BEZIER.out);
    },
    [bump, reduced, hero, scale, bloom],
  );

  return {
    arcProps: useAnimatedProps(() => ({
      strokeDashoffset: arcOffset.value,
      strokeWidth: arcStroke.value,
    })),
    ringStyle: useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] })),
    bloomStyle: useAnimatedStyle(() => ({ opacity: bloom.value })),
  };
};
