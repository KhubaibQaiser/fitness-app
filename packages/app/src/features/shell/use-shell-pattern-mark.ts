'use client';

import { useContext, useLayoutEffect } from 'react';
import { ShellPatternContext } from './shell-pattern';

/**
 * Hands a slot page's pattern to the shell. The first pass (the server render and hydration) writes during
 * render, so the frame, drawn after the slot, reads it in the same pass. Every later change goes through the
 * layout effect, which runs only for the route on show: Next keeps routes the coach left in hidden Activity
 * trees and shows them again without rendering, so a render-time write there would be stale or missing.
 */
export const useShellPatternMark = (pattern: string) => {
  const store = useContext(ShellPatternContext);
  if (store === null)
    throw new Error('A @chrome slot page rendered outside the coach shell (AppShell)');
  if (store.get() === null) store.set(pattern);
  useLayoutEffect(() => store.set(pattern), [store, pattern]);
};
