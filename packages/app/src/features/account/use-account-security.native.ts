import { useEffect } from 'react';
import { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { GD_MS, useReducedMotion } from '@gymos/ui';
import { ACCOUNT_EASE, ACCOUNT_OWN_MOTION } from './account-motion.native';
import { useAccountLook } from './use-account-look.native';

/** "Sign out" sits at .8 while it works (7.8). */
const BUSY_OPACITY = 0.8;

/**
 * Native: Security's look and "Sign out"'s fade to .8 while it works, over 240 ms on CSS `ease` (Account 7.8); 120 ms with
 * reduced motion (7.9). Web: the `.qb` opacity transition in `account-web-css.ts`.
 */
export const useAccountSecurity = (busy: boolean) => {
  const reduced = useReducedMotion();
  const opacity = useSharedValue(busy ? BUSY_OPACITY : 1);
  useEffect(
    function animateSignOutOpacity() {
      opacity.value = withTiming(busy ? BUSY_OPACITY : 1, {
        duration: reduced ? GD_MS.reduced : GD_MS.move,
        easing: reduced ? Easing.linear : ACCOUNT_EASE,
        reduceMotion: ACCOUNT_OWN_MOTION,
      });
    },
    [busy, reduced, opacity],
  );
  return { s: useAccountLook(), busyStyle: useAnimatedStyle(() => ({ opacity: opacity.value })) };
};
