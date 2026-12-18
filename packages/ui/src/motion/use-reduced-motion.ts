'use client';

import { useSyncExternalStore } from 'react';
import { AccessibilityInfo } from 'react-native';

/**
 * iOS Reduce Motion, Android "Remove animations" and web `prefers-reduced-motion`, kept live.
 * Reanimated's own hook reads the setting at launch only. React Native Web answers through matchMedia.
 */
// On the web the setting is known now (matchMedia answers at once; React Native Web's own read is a promise), so
// a screen that starts its entrance on its first commit already sees it. Elsewhere the first read is async.
let reduced =
  typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
    : false;
const subscribers = new Set<() => void>();

const update = (value: boolean) => {
  if (value === reduced) return;
  reduced = value;
  subscribers.forEach((notify) => notify());
};

// One listener for the app's lifetime, started at import so the first read settles before most
// screens mount. React Native Web keys handlers by function, so per-component listeners would collide.
AccessibilityInfo.addEventListener('reduceMotionChanged', update);
void AccessibilityInfo.isReduceMotionEnabled().then(update);

const subscribe = (notify: () => void) => {
  subscribers.add(notify);
  return () => {
    subscribers.delete(notify);
  };
};

const getSnapshot = () => reduced;
// The server can't know; the client re-renders with the real value right after hydration.
const getServerSnapshot = () => false;

export const useReducedMotion = (): boolean =>
  useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

/** Exposed for tests. */
export const reducedMotionStore = { subscribe, getSnapshot };
