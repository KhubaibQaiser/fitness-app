'use client';

import { Suspense, useState, type ReactNode } from 'react';
import { createShellPatternStore, ShellPatternContext } from './shell-pattern';

/**
 * The route pattern's way up from the `@chrome` slot to the shell (ADR-0028 W4-shell). The slot sits beside the
 * page, not around it, so it cannot wrap the frame: it renders first and writes the pattern, and the shell
 * renders after it and reads it.
 *
 * On the server the slot renders first (sibling order), so the static HTML has the frame. In the browser the slot
 * can arrive later: with Cache Components it is its own lazily loaded segment and may suspend while the shell
 * hydrates, and React then renders the frame first. The frame waits for the slot (`useRequiredShellPattern`
 * suspends on the store's `ready`) under the boundary below, which keeps the server's frame on screen while it
 * waits: a boundary that suspends while hydrating stays dehydrated and is not replaced by its fallback.
 *
 * RISK: if the slot ever suspended on the server too, this boundary would put its empty fallback in the static
 * HTML instead of the frame. The static-shells e2e (`id="main"` in every coach route's HTML) catches that.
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
      <Suspense fallback={null}>{children}</Suspense>
    </ShellPatternContext>
  );
};
