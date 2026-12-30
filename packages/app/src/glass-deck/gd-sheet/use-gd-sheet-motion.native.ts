import { useEffect } from 'react';
import { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { GD_BEZIER, GD_MS, GD_SHEET, gdSheetMotion } from '@gymos/ui';

/**
 * Native sheet motion (9.6): in, the sheet rises from 56 px below over 400 ms on `out` while it fades in over 240 ms;
 * out, 180 ms on the closing curve; the scrim fades over 240 ms. Reduced motion: opacity only, 120 ms.
 */
export const useGdSheetMotion = (shown: boolean, reduced: boolean) => {
  const rise = useSharedValue<number>(shown ? 0 : GD_SHEET.phone.waitsY);
  const fade = useSharedValue(shown ? 1 : 0);
  const scrim = useSharedValue(shown ? 1 : 0);
  useEffect(
    function animateNativeSheetVisibility() {
      const m = gdSheetMotion(shown, reduced);
      const bezier = Easing.bezier(...m.bezier);
      fade.value = withTiming(shown ? 1 : 0, {
        duration: m.opacityMs,
        easing: reduced ? Easing.linear : Easing.bezier(...GD_BEZIER.ease),
      });
      scrim.value = withTiming(shown ? 1 : 0, {
        duration: reduced ? GD_MS.reduced : GD_SHEET.scrim.ms,
        easing: Easing.bezier(...GD_BEZIER.ease),
      });
      const to = shown ? 0 : GD_SHEET.phone.waitsY;
      rise.value = m.moves ? withTiming(to, { duration: m.transformMs, easing: bezier }) : to;
    },
    [shown, reduced, rise, fade, scrim],
  );
  return {
    sheetStyle: useAnimatedStyle(() => ({
      opacity: fade.value,
      transform: [{ translateY: rise.value }],
    })),
    scrimStyle: useAnimatedStyle(() => ({ opacity: scrim.value })),
  };
};
