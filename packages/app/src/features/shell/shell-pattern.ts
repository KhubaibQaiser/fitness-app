'use client';

import { createContext, use, useContext, useSyncExternalStore } from 'react';

/**
 * The route pattern of the screen on show (`/clients/[clientId]/journey`), named by the `@chrome` slot page
 * that matches the URL (ADR-0028 W4-shell). The shell draws its structure from it, not from the URL: a URL with
 * an unknown id cannot be read while Next builds the static shell, and a pattern is known at build.
 */
export type ShellPatternStore = {
  get: () => string | null;
  /** Settles on the first pattern written: a frame that renders before the slot waits on it. */
  ready: Promise<void>;
  set: (pattern: string) => void;
  subscribe: (listener: () => void) => () => void;
};

export const createShellPatternStore = (): ShellPatternStore => {
  let value: string | null = null;
  let settle: () => void = () => undefined;
  const ready = new Promise<void>((resolve) => {
    settle = resolve;
  });
  const listeners = new Set<() => void>();
  return {
    get: () => value,
    ready,
    set: (pattern) => {
      if (pattern === value) return;
      value = pattern;
      settle();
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

/**
 * The pattern for the shell's frame. With Cache Components the `@chrome` slot is its own lazily loaded segment, so
 * during hydration it can suspend while React renders the frame beside it: the frame then suspends on the store's
 * `ready` (one promise per store, so React sees the same one on every retry) until the slot names the pattern, and
 * the boundary in `ShellPatternRoot` keeps the server's frame on screen meanwhile. Outside the shell it throws.
 */
export const useRequiredShellPattern = (): string => {
  const store = useContext(ShellPatternContext);
  const pattern = useShellPattern();
  if (pattern !== null) return pattern;
  if (store === null) throw new Error('useAppChrome needs the @chrome slot’s pattern (AppShell)');
  use(store.ready);
  const named = store.get();
  // `ready` settles only after a write, so a resumed render always finds the pattern.
  if (named === null) throw new Error('The @chrome slot’s ready settled with no pattern');
  return named;
};
