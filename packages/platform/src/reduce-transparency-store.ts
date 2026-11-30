'use client';

import { useSyncExternalStore } from 'react';
import { storage } from './storage';

/**
 * The "Solid bars" preference (tokens.md §9.5): turns every glass surface solid for people whose
 * system offers no Reduce Transparency switch. Stored through the platform storage façade, which
 * handles a failed read itself (web private mode falls back to memory). S11 builds the toggle.
 */
export const SOLID_BARS_KEY = 'gymos.solidBars';

const subscribers = new Set<() => void>();

const read = (): boolean => storage.getItem(SOLID_BARS_KEY) === '1';

export const setSolidBars = (on: boolean): void => {
  storage.setItem(SOLID_BARS_KEY, on ? '1' : '0');
  subscribers.forEach((notify) => notify());
};

const subscribe = (notify: () => void) => {
  subscribers.add(notify);
  return () => {
    subscribers.delete(notify);
  };
};

// ponytail: the server can't read the preference, so on web it applies right after hydration (one
// glass frame first). A cookie, as the theme mode uses, would remove that if S11 needs it.
export const useSolidBars = (): boolean => useSyncExternalStore(subscribe, read, () => false);

/** Exposed for tests. */
export const solidBarsStore = { subscribe, getSnapshot: read };
