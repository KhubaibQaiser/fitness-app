'use client';

import { useSyncExternalStore } from 'react';

/**
 * True once the person has toggled the sidebar in this page's life. Until then a saved compact state snaps
 * into place on load, with no width move on the nav, the toggle or the columns (they read this).
 */
let moved = false;
const subscribers = new Set<() => void>();

export const markSidebarMoved = (): void => {
  if (moved) return;
  moved = true;
  subscribers.forEach((notify) => notify());
};

const subscribe = (notify: () => void) => {
  subscribers.add(notify);
  return () => {
    subscribers.delete(notify);
  };
};

export const useGdSidebarMoved = (): boolean =>
  useSyncExternalStore(
    subscribe,
    () => moved,
    () => false,
  );
