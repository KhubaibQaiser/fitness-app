'use client';

import { useSyncExternalStore } from 'react';
import { readSafeAreaInsets } from './safe-area-probe';

/**
 * Safe-area insets for shell chrome. Web reads the top and bottom insets from CSS `env()` after hydration
 * (`readSafeAreaInsets`, ADR-0025), so JS layouts match the CSS ones; the server and the hydrating render
 * see zeros. Native uses react-native-safe-area-context via the `.native` split.
 */
export type SafeAreaInsets = {
  top: number;
  right: number;
  bottom: number;
  left: number;
};

const NONE: SafeAreaInsets = { top: 0, right: 0, bottom: 0, left: 0 };

let current: SafeAreaInsets | null = null;

// One reading shared by every caller; a rotation or a resize reads again. The same object while equal.
const read = (): SafeAreaInsets => {
  const next = readSafeAreaInsets(document);
  if (current?.top !== next.top || current.bottom !== next.bottom) current = next;
  return current;
};

const subscribe = (onChange: () => void) => {
  const update = () => {
    read();
    onChange();
  };
  window.addEventListener('resize', update);
  return () => window.removeEventListener('resize', update);
};

export const useSafeAreaInsets = (): SafeAreaInsets =>
  useSyncExternalStore(
    subscribe,
    () => current ?? read(),
    () => NONE,
  );
