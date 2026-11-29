'use client';

import { I18nManager, StyleSheet } from 'react-native';
import Animated from 'react-native-reanimated';
import { YStack } from 'tamagui';
import type { RevealProps } from './types';
import { useReveal } from './use-reveal.native';

// The cover shrinks towards the trailing edge, so the content shows from the leading edge.
const origin = { transformOrigin: I18nManager.isRTL ? 'left' : 'right' } as const;

/** Native: the cover wipe as a Reanimated scaleX. Reduced motion: a 120 ms fade, no cover. */
export const Reveal = ({ children, coverColor = 'bgSurface' }: RevealProps) => {
  const { coverStyle, contentStyle } = useReveal();
  return (
    <Animated.View style={contentStyle}>
      {children}
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, origin, coverStyle]}>
        <YStack flex={1} backgroundColor={coverColor} />
      </Animated.View>
    </Animated.View>
  );
};
