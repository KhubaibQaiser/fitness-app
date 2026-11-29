'use client';

import { useEffect, useRef } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';
import { createDismissTimer, TOAST_MS, TOAST_WITH_ACTION_MS } from './dismiss-timer';

/**
 * The toast's countdown (4 s, or 6 s with an action), paused on hover or focus. iOS has no live
 * regions, so VoiceOver gets an announcement; web and Android use the polite live region.
 */
export const useToast = (
  show: boolean,
  message: string,
  hasAction: boolean,
  onDismiss: () => void,
) => {
  const dismiss = useRef(onDismiss);
  const timer = useRef<ReturnType<typeof createDismissTimer> | null>(null);
  useEffect(() => {
    dismiss.current = onDismiss;
  }, [onDismiss]);

  useEffect(() => {
    if (!show) return;
    if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(message);
    const created = createDismissTimer(hasAction ? TOAST_WITH_ACTION_MS : TOAST_MS, () =>
      dismiss.current(),
    );
    timer.current = created;
    return () => {
      created.cancel();
      timer.current = null;
    };
  }, [show, message, hasAction]);

  return {
    pause: () => timer.current?.pause(),
    resume: () => timer.current?.resume(),
  };
};
