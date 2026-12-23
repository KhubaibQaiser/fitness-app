'use client';

import { useSyncExternalStore } from 'react';

/**
 * What the screen in front asks of the shell's navigation (shared 9.3, 9.33): `away` hides the phone dock while
 * a form is open (the check-in, design.md 5.23), and `guard` is asked before a dock or sidebar press leaves the
 * screen: it returns true when it took the press over (to ask first about unsaved input, 5.22) and calls `go`
 * to leave after all. One screen holds it at a time; it lets go when it unmounts.
 */
type GdDockGo = (how?: 'replace') => void;

export type GdDockHold = { away: boolean; guard: ((go: GdDockGo) => boolean) | null };

const FREE: GdDockHold = { away: false, guard: null };
let hold = FREE;
const listeners = new Set<() => void>();

export const setGdDockHold = (next: GdDockHold): void => {
  hold = next;
  for (const listener of listeners) listener();
};

export const releaseGdDockHold = (): void => setGdDockHold(FREE);

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/** Whether the phone dock is sent away. */
export const useGdDockAway = (): boolean =>
  useSyncExternalStore(
    subscribe,
    () => hold.away,
    () => false,
  );

/** True when the screen in front took the press over; the caller then does not navigate. */
export const gdDockHeld = (go: GdDockGo): boolean => hold.guard?.(go) ?? false;
