'use client';

import { useState, type ReactNode } from 'react';
import { createShellPatternStore, ShellPatternContext } from './shell-pattern';

/**
 * The route pattern's way up from the `@chrome` slot to the shell (ADR-0028 W4-shell). The slot sits beside the
 * page, not around it, so it cannot wrap the frame: it renders first and writes the pattern, and the shell
 * renders after it and reads it.
 *
 * RISK: this relies on React rendering the slot before `children` (sibling order) and on the slot not
 * suspending first. Both hold in Next 16.4. If either changes, the first pass finds no pattern and
 * `useAppChrome` throws "needs the @chrome slot's pattern", a clear build or render error, never a wrong frame.
 */
export const ShellPatternRoot = ({
  chrome,
  children,
}: {
  chrome: ReactNode;
  children: ReactNode;
}) => {
  const [store] = useState(createShellPatternStore);
  return (
    <ShellPatternContext value={store}>
      {chrome}
      {children}
    </ShellPatternContext>
  );
};
