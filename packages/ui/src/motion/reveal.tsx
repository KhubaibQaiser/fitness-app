'use client';

import { YStack } from 'tamagui';
import type { RevealProps } from './types';

/**
 * The cover wipe (check-in verdict): a surface-coloured cover scales `scaleX` 1 → 0 towards the
 * trailing edge over 320 ms. A transform, never a clip or a width. Reduced motion: a 120 ms fade.
 * Plays on mount; remount to replay.
 */
export const Reveal = ({ children, coverColor = 'bgSurface' }: RevealProps) => (
  <YStack position="relative" className="gymos-motion-reveal">
    {children}
    <YStack
      className="gymos-motion-reveal-cover"
      position="absolute"
      top={0}
      bottom={0}
      left={0}
      right={0}
      backgroundColor={coverColor}
      aria-hidden
    />
  </YStack>
);
