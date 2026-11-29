'use client';

import type { ReactNode } from 'react';
import { YStack } from 'tamagui';
import { usePresence } from './use-presence';

/**
 * Web: CSS keyframes from globals.css (an 8 px rise and fade in, a faster fade out). The content is
 * in the server HTML and animates without waiting for script; reduced motion makes it a 120 ms fade.
 */
export const FadeIn = ({
  children,
  visible = true,
  delay = 0,
}: {
  children: ReactNode;
  visible?: boolean;
  delay?: number;
}) => {
  const { mounted, leaving } = usePresence(visible);
  if (!mounted) return null;
  return (
    <YStack
      className={leaving ? 'gymos-motion-exit' : 'gymos-motion-enter'}
      {...(delay > 0 && !leaving ? { style: { animationDelay: `${delay}ms` } } : null)}
    >
      {children}
    </YStack>
  );
};
