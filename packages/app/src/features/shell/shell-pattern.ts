'use client';

import { createContext } from 'react';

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
