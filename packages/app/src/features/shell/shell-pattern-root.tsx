'use client';

import { Suspense, type ReactNode } from 'react';
import { ShellPatternContext } from './shell-pattern';
import { useShellPatternRoot } from './use-shell-pattern-root';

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
 * The boundary is load-bearing and cannot be narrowed to the frame. Next wraps the slot in its own `<Activity>`,
 * which hydrates on its own, so the frame must suspend in a boundary below the slot's parent, or the root never
 * finishes hydrating (shell-pattern-wait.test.tsx fails without it). The frame picks the page's parent from the
 * pattern (`AppShellBody`), so the page cannot render before it either. It also catches any page under `(coach)`
 * that suspends or throws (`notFound()`) without a Suspense or `loading.tsx` of its own: that page's static HTML then
 * has this empty fallback instead of the frame and `<main>` (why `app/(coach)/[...missing]/loading.tsx` exists).
 *
 * RISK: the same happens if the slot ever suspended on the server. Nothing on this branch catches that yet; W4's
 * `static-shells.spec.ts` (`id="main"` in every coach route's HTML) lands with W4 and is its hard gate.
 */
export const ShellPatternRoot = ({
  chrome,
  children,
}: {
  chrome: ReactNode;
  children: ReactNode;
}) => {
  const store = useShellPatternRoot();
  return (
    <ShellPatternContext value={store}>
      {chrome}
      <Suspense name="coach-shell-frame" fallback={null}>
        {children}
      </Suspense>
    </ShellPatternContext>
  );
};
