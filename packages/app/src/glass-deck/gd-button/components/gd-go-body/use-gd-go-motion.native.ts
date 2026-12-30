import { useEffect, useEffectEvent } from 'react';
import {
  cancelAnimation,
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { haptic } from '@gymos/platform';
import { GD_FORM, GD_MS, GD_SPRINGS } from '@gymos/ui';
import type { gdGoState } from '@gymos/ui';
import { useGdLeaving } from '../../../gd-leaving-context';

type State = ReturnType<typeof gdGoState>;

/**
 * Native motion of the waiting primary (9.14, 10.8). The label slides 14 px on the control spring and fades
 * out on success (140 ms), the arrow fades (140 ms `linear`), the band loops on `withRepeat(withTiming)`
 * every 1100 ms, and the check's `strokeDashoffset` goes 30 to 0 over 240 ms after 140 ms. Reduced motion: the
 * label takes the middle at once, no band, the check fades in over 120 ms.
 */
export const useGdGoMotion = (state: State, reduced: boolean) => {
  const leaving = useGdLeaving();
  const {
    labelShift,
    label: showLabel,
    arrow: showArrow,
    check: showCheck,
    band: showBand,
  } = state;
  const shift = useSharedValue(labelShift);
  const label = useSharedValue(showLabel ? 1 : 0);
  const arrow = useSharedValue(showArrow ? 1 : 0);
  const band = useSharedValue(0);
  const check = useSharedValue(showCheck ? 0 : GD_FORM.go.check.dash);
  const checkOpacity = useSharedValue(showCheck ? 1 : 0);
  const readSuccessDelay = useEffectEvent(() => {
    // The old content of an exchange did not succeed: it does not buzz.
    if (leaving) return null;
    return reduced ? 0 : GD_FORM.go.check.delayMs;
  });
  // The success haptic is due as the check starts to draw, once per success (10.7).
  useEffect(
    function schedulePrimarySuccessHaptic() {
      if (!showCheck) return;
      const delay = readSuccessDelay();
      if (delay === null) return;
      const timer = setTimeout(() => haptic('success'), delay);
      return () => clearTimeout(timer);
    },
    [showCheck],
  );
  useEffect(
    function animatePrimaryPhase() {
      const fade = {
        duration: reduced ? GD_MS.reduced : GD_FORM.go.labelOutMs,
        easing: Easing.linear,
      };
      shift.value = reduced ? labelShift : withSpring(labelShift, GD_SPRINGS.control);
      label.value = withTiming(showLabel ? 1 : 0, fade);
      arrow.value = withTiming(showArrow ? 1 : 0, {
        duration: reduced ? GD_MS.reduced : GD_FORM.go.arrowFadeMs,
        easing: Easing.linear,
      });
      const { check: c } = GD_FORM.go;
      if (reduced) {
        check.value = showCheck ? 0 : c.dash;
        checkOpacity.value = withTiming(showCheck ? 1 : 0, fade);
      } else {
        checkOpacity.value = 1;
        check.value = showCheck
          ? withDelay(
              c.delayMs,
              withTiming(0, { duration: c.ms, easing: Easing.bezier(...c.bezier) }),
            )
          : c.dash;
      }
    },
    [
      labelShift,
      showLabel,
      showArrow,
      showCheck,
      reduced,
      shift,
      label,
      arrow,
      check,
      checkOpacity,
    ],
  );
  useEffect(
    function runPrimarySweepBand() {
      cancelAnimation(band);
      band.value = 0;
      if (!showBand) return;
      band.value = withRepeat(
        withTiming(1, {
          duration: GD_FORM.go.band.ms,
          easing: Easing.bezier(...GD_FORM.go.band.bezier),
        }),
        -1,
        false,
      );
      return () => cancelAnimation(band);
    },
    [showBand, band],
  );
  return {
    labelStyle: useAnimatedStyle(() => ({
      opacity: label.value,
      transform: [{ translateX: shift.value }],
    })),
    arrowStyle: useAnimatedStyle(() => ({ opacity: arrow.value })),
    bandStyle: useAnimatedStyle(() => {
      const { fromPercent, toPercent } = GD_FORM.go.band;
      return {
        transform: [{ translateX: `${fromPercent + (toPercent - fromPercent) * band.value}%` }],
      };
    }),
    checkProps: useAnimatedProps(() => ({
      strokeDashoffset: check.value,
      opacity: checkOpacity.value,
    })),
  };
};
