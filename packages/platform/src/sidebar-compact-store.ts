'use client';

import { useSyncExternalStore } from 'react';
import { storage } from './storage';

/**
 * The compact sidebar choice (shared 9.33): kept on this device only, through the platform storage façade
 * the "Solid bars" preference uses. No API call. The server snapshot is `false`, so the server render never
 * depends on it and the stored choice applies right after hydration.
 */
export const SIDEBAR_COMPACT_KEY = 'gymos.sidebarCompact';

const subscribers = new Set<() => void>();

const read = (): boolean => storage.getItem(SIDEBAR_COMPACT_KEY) === '1';

export const setSidebarCompact = (on: boolean): void => {
  storage.setItem(SIDEBAR_COMPACT_KEY, on ? '1' : '0');
  subscribers.forEach((notify) => notify());
};

const subscribe = (notify: () => void) => {
  subscribers.add(notify);
  return () => {
    subscribers.delete(notify);
  };
};

export const useSidebarCompactPreference = (): boolean =>
  useSyncExternalStore(subscribe, read, () => false);

/** Exposed for tests. */
export const sidebarCompactStore = { subscribe, getSnapshot: read };
