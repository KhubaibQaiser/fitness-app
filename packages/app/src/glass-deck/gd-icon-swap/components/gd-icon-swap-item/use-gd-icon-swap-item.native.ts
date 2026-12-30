import { useEffect, useRef } from 'react';
import { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { GD_BEZIER, GD_ICON_SWAP, GD_ICON_SWAP_POSE, GD_MS, useReducedMotion } from '@gymos/ui';

/**
 * Native: one icon of a swap, the same change as the web's on Reanimated, 240 ms on the `out` curve.
 * Reduced motion: opacity only, over 120 ms linear, no turn or scale.
 */
export const useGdIconSwapItem = (active: boolean) => {
  const reduced = useReducedMotion();
  const rest = active ? GD_ICON_SWAP_POSE.arriving.to : GD_ICON_SWAP_POSE.leaving.to;
  const opacity = useSharedValue(rest.opacity);
  const rotate = useSharedValue(rest.rotate);
  const scale = useSharedValue(rest.scale);
  const was = useRef(active);
  useEffect(
    function animateNativeIconSwap() {
      if (was.current === active) return;
      was.current = active;
      const { from, to } = GD_ICON_SWAP_POSE[active ? 'arriving' : 'leaving'];
      const timing = reduced
        ? { duration: GD_MS.reduced, easing: Easing.linear }
        : { duration: GD_ICON_SWAP.ms, easing: Easing.bezier(...GD_BEZIER.out) };
      opacity.value = from.opacity;
      opacity.value = withTiming(to.opacity, timing);
      if (reduced) {
        rotate.value = GD_ICON_SWAP_POSE.arriving.to.rotate;
        scale.value = GD_ICON_SWAP_POSE.arriving.to.scale;
        return;
      }
      rotate.value = from.rotate;
      scale.value = from.scale;
      rotate.value = withTiming(to.rotate, timing);
      scale.value = withTiming(to.scale, timing);
    },
    [active, reduced, opacity, rotate, scale],
  );
  const style = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ rotate: `${rotate.value}deg` }, { scale: scale.value }],
  }));
  return { style };
};
