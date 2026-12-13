'use client';

import { createContext, useContext, useSyncExternalStore } from 'react';

/**
 * The route pattern of the screen on show (`/clients/[clientId]/journey`), named by the `@chrome` slot page
 * that matches the URL (ADR-0028 W4-shell). The shell draws its structure from it, not from the URL: a URL with
 * an unknown id cannot be read while Next builds the static shell, and a pattern is known at build.
 */
export type ShellPatternStore = {
  get: () => string | null;
  set: (pattern: string) => void;
  subscribe: (listener: () => void) => () => void;
};

export const createShellPatternStore = (): ShellPatternStore => {
  let value: string | null = null;
  const listeners = new Set<() => void>();
  return {
    get: () => value,
    set: (pattern) => {
      if (pattern === value) return;
      value = pattern;
      listeners.forEach((listener) => listener());
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
};

export const ShellPatternContext = createContext<ShellPatternStore | null>(null);

// No store (the dev fixture of Today, outside the coach shell): nothing ever changes, so nothing to unsubscribe.
const noSubscription = () => () => undefined;
const noPattern = () => null;

/** The pattern the `@chrome` slot named; null outside the coach shell (the dev fixture of Today). */
export const useShellPattern = (): string | null => {
  const store = useContext(ShellPatternContext);
  const get = store?.get ?? noPattern;
  return useSyncExternalStore(store?.subscribe ?? noSubscription, get, get);
};
