import { useNavigationContainerRef, usePathname } from 'expo-router';
import { useEffect } from 'react';
import {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { coachDockAwayMotion } from '@gymos/app/features/shell/coach-shell';
import { getAppRouteChromePolicy } from '@gymos/app/features/shell/route-chrome-policy';
import { shellDockActive } from '@gymos/app/features/shell/shell-dock-active';
import { gdDockHeld, useGdDockAway } from '@gymos/app/glass-deck/gd-dock/gd-dock-hold';
import type { GdDockHref } from '@gymos/app/glass-deck/gd-dock/gd-dock-items';
import { GD_BEZIER, GD_SPRINGS, useReducedMotion } from '@gymos/ui';
import { coachTabJump } from './coach-tab-jump';
import { useKeyboardOpen } from './use-keyboard-open';

/**
 * The shell dock's model: the current item from the route, a press jumping to that item's own tab with its stack
 * kept (O419), and the move away while the keyboard is open or a form holds the dock or a task screen is open (9.3 "On
 * native", O409): out like the web's form move, back on the layout spring; a fade only under reduced motion.
 */
export const useCoachDock = () => {
  const pathname = usePathname();
  const navigation = useNavigationContainerRef();
  const keyboard = useKeyboardOpen();
  const held = useGdDockAway();
  // Task screens, pushed or a sheet, hide the dock as they hid the system bar on main (route map `task`).
  const away = keyboard || held || !getAppRouteChromePolicy(pathname).allowMobileTabBar;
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
      const leave = () => navigation.dispatch(coachTabJump(navigation.getRootState(), href));
      // A screen with unsaved input asks first (check-in 5.22); it calls `leave` if the coach discards.
      if (!gdDockHeld(leave)) leave();
    },
  };
};
