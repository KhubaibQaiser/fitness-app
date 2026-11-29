'use client';

import { YStack } from 'tamagui';
import type { MotionChildrenProps } from './types';

/**
 * The publish stamp, the product's one focal moment: scale 1.15 → 0.96 → 1, a −4° → 0° turn and a
 * fade in over the first 30%, in 520 ms on `ink`. The caller pairs it with `haptic('success')`.
 * Reduced motion: a 120 ms fade. Plays on mount; remount to replay.
 */
export const Stamp = ({ children }: MotionChildrenProps) => (
  <YStack className="gymos-motion-stamp" alignSelf="flex-start">
    {children}
  </YStack>
);
