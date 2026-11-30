import { useEffect, useRef } from 'react';
import { AccessibilityInfo } from 'react-native';
import type { TamaguiElement } from '@gymos/ui';

type HostInstance = Parameters<typeof AccessibilityInfo.sendAccessibilityEvent>[0];

/**
 * Phones: a View has no keyboard focus to move, so the screen reader's focus moves to the pad instead
 * (non-blocking 7), on every Continue that leaves the error (`attempt` is new each time).
 */
export const useFocusOnError = (error: string | undefined, attempt: object) => {
  const ref = useRef<TamaguiElement | null>(null);
  useEffect(() => {
    if (!error || ref.current === null) return;
    AccessibilityInfo.sendAccessibilityEvent(ref.current as unknown as HostInstance, 'focus');
  }, [error, attempt]);
  return ref;
};
