import { usePathname } from 'expo-router';
import { useTabTrigger } from 'expo-router/ui';
import { useEffect } from 'react';
import {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import {
  COACH_TABS,
  coachDockAwayMotion,
  coachTabStack,
} from '@gymos/app/features/shell/coach-shell';
import { shellDockActive } from '@gymos/app/features/shell/shell-dock-active';
import { gdDockHeld, useGdDockAway } from '@gymos/app/glass-deck/gd-dock-hold';
import type { GdDockHref } from '@gymos/app/glass-deck/gd-dock-items';
import { GD_BEZIER, GD_SPRINGS, useReducedMotion } from '@gymos/ui';
import { useKeyboardOpen } from './use-keyboard-open';

const stackOf = (href: GdDockHref) => {
  const tab = COACH_TABS.find((t) => t.href === href);
  if (tab === undefined) throw new Error(`No coach tab for the dock item ${href}`);
  return tab.stack;
};

/**
 * The shell dock's model: the current item from the route, a press switching to that item's own tab (its stack
 * kept, as a system tab bar does), and the move away while the keyboard is open or a form holds the dock (9.3 "On
 * native", O409): out like the web's form move, back on the layout spring; a fade only under reduced motion.
 */
export const useCoachDock = () => {
  const pathname = usePathname();
  const { switchTab } = useTabTrigger({ name: coachTabStack('/') });
  const keyboard = useKeyboardOpen();
  const held = useGdDockAway();
  const away = keyboard || held;
  const reduced = useReducedMotion();
  const out = useSharedValue(away ? 1 : 0);
  const shown = useSharedValue(away ? 0 : 1);
  useEffect(() => {
    const m = coachDockAwayMotion(reduced);
    const never = ReduceMotion.Never;
    if (away) {
      const leave = {
        duration: m.leaveMs,
        easing: Easing.bezier(...GD_BEZIER.scriptIn),
        reduceMotion: never,
      };
      out.value = withTiming(m.translateY, leave);
      shown.value = withTiming(0, leave);
    } else {
      out.value = reduced ? 0 : withSpring(0, { ...GD_SPRINGS.layout, reduceMotion: never });
      shown.value = withTiming(1, { duration: m.fadeInMs, reduceMotion: never });
    }
  }, [away, reduced, out, shown]);
  const style = useAnimatedStyle(() => ({
    opacity: shown.value,
    transform: [{ translateY: out.value }],
  }));
  return {
    active: shellDockActive(pathname),
    away,
    style,
    go: (href: GdDockHref) => {
      const leave = () => switchTab(stackOf(href), {});
      // A screen with unsaved input asks first (check-in 5.22); it calls `leave` if the coach discards.
      if (!gdDockHeld(leave)) leave();
    },
  };
};
