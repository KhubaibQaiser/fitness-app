'use client';

import { useEffect, useState } from 'react';
import { createShellPatternStore, type ShellPatternStore } from './shell-pattern';

/** How long the frame may wait for the `@chrome` slot before the dev watchdog reports it. */
export const SHELL_PATTERN_WAIT_MS = 5000;

/**
 * The store the `@chrome` slot writes the pattern into, one per shell. In development a watchdog reports a slot that
 * never names a pattern (a fixture or refactor that drops `ShellPatternMark`), since the frame would otherwise wait
 * silently. Production runs no watchdog: every coach route has a slot page and `@chrome/default.tsx` names
 * `/[...missing]` (chrome-slot-pages.test.tsx), and on a slow network a real slot can take longer than any fixed
 * limit, so a production report would be noise; a slot that throws reaches `AppErrorBoundary`.
 */
export const useShellPatternRoot = (): ShellPatternStore => {
  const [store] = useState(createShellPatternStore);
  useEffect(() => {
    if (process.env.NODE_ENV === 'production') return;
    const timer = setTimeout(() => {
      if (store.get() === null)
        console.error(
          `ShellPatternRoot: no @chrome slot named a route pattern after ${SHELL_PATTERN_WAIT_MS} ms, so the coach shell frame is still waiting (is a ShellPatternMark missing from the chrome?)`,
        );
    }, SHELL_PATTERN_WAIT_MS);
    return () => clearTimeout(timer);
  }, [store]);
  return store;
};
