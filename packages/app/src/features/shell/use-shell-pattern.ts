'use client';

import { use, useContext, useSyncExternalStore } from 'react';
import { ShellPatternContext } from './shell-pattern';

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
  // Throws before any other hook only outside the shell, where it is fatal anyway, so the hook order stays fixed.
  if (store === null)
    throw new Error('The coach shell frame needs the @chrome slot’s pattern store (AppShell)');
  const pattern = useSyncExternalStore(store.subscribe, store.get, store.get);
  if (pattern !== null) return pattern;
  use(store.ready);
  // Unreachable: `ready` settles only after a write and the value never goes back to null, so a resumed render
  // gets the pattern from the store above.
  throw new Error('unreachable: the @chrome slot’s ready settled but the pattern is null');
};
