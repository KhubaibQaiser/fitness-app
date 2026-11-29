'use client';

import { Platform } from 'react-native';
import { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useTheme } from 'tamagui';
import { channels } from '../tokens/contrast';
import { duration, pressScale, spring } from './tokens';
import { useReducedMotion } from './use-reduced-motion';

const RIPPLE_ALPHA = 0.12;

/**
 * iOS: scale in 80 ms, release on the `snappy` spring. Android: a 12% action-colour ripple and no
 * scale (Material). Reduced motion: no scale; the ripple is colour, so it stays.
 */
export const usePressScale = (variant: 'button' | 'card') => {
  const reduced = useReducedMotion();
  const theme = useTheme();
  const scale = useSharedValue(1);
  const android = Platform.OS === 'android';
  const scales = !android && !reduced;

  const [r = 0, g = 0, b = 0] = channels(String(theme.actionBg?.val)).map((c) =>
    Math.round(c * 255),
  );
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return {
    style,
    ripple: android ? { color: `rgba(${r}, ${g}, ${b}, ${RIPPLE_ALPHA})` } : undefined,
    onPressIn: () => {
      if (scales) scale.value = withTiming(pressScale[variant], { duration: duration.instant });
    },
    onPressOut: () => {
      if (scales) scale.value = withSpring(1, spring.snappy);
    },
  };
};
