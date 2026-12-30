import { useEffect, useRef, useState } from 'react';
import {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useReducedMotion } from '../motion/use-reduced-motion';
import { GD_LIST, gdRowPressLook, type GdListLayout } from './gd-list-logic';
import { GD_BEZIER, GD_MS, GD_SPRINGS } from './gd-motion';

/**
 * Native row behaviour (9.16): the press to .98 on the control spring (a finger waits 70 ms, the release
 * cancels it), the desktop hover (a pointer on iPad or a trackpad; not on the selected row), and the 240 ms
 * fade from .3 when a waiting row's page lands. Reduced motion dims to .8 and never scales.
 */
export const useGdRow = (layout: GdListLayout, selected: boolean, arrive: boolean) => {
  const reduced = useReducedMotion();
  const [hovered, setHovered] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scale = useSharedValue(1);
  const opacity = useSharedValue(arrive ? GD_LIST.waiting.fadeFrom : 1);
  const stop = () => {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null;
  };
  useEffect(function clearPendingPressOnUnmount() {
    return stop;
  }, []);
  useEffect(
    function animateArrivingRow() {
      if (!arrive) return;
      opacity.set(
        withTiming(
          1,
          reduced
            ? { duration: GD_MS.reduced, easing: Easing.linear }
            : {
                duration: GD_LIST.waiting.fadeMs,
                easing: Easing.bezier(...GD_BEZIER.scriptOut),
              },
        ),
      );
    },
    [arrive, reduced, opacity],
  );
  const show = (pressed: boolean) => {
    const look = gdRowPressLook(pressed, reduced);
    if (reduced) opacity.set(withTiming(look.opacity, { duration: GD_MS.reduced }));
    else if (pressed)
      scale.set(
        withTiming(look.scale, {
          duration: GD_MS.press,
          easing: Easing.bezier(...GD_BEZIER.easeOut),
        }),
      );
    else scale.set(withSpring(look.scale, GD_SPRINGS.control));
  };
  return {
    ref: undefined,
    pressableProps: {
      onPressIn: () => {
        stop();
        timer.current = setTimeout(() => show(true), GD_LIST.touchPressDelayMs);
      },
      onPressOut: () => {
        stop();
        show(false);
      },
      onHoverIn: () => setHovered(true),
      onHoverOut: () => setHovered(false),
    },
    style: useAnimatedStyle(() => ({
      opacity: opacity.value,
      transform: [{ scale: scale.value }],
    })),
    hovered: hovered && layout === 'desktop' && !selected,
  };
};
