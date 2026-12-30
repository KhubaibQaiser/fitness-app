'use client';

import { useOptimistic, useTransition } from 'react';
import { gdDockHeld } from '../../glass-deck/gd-dock/gd-dock-hold';
import type { GdDockHref } from '../../glass-deck/gd-dock/gd-dock-items';
import { shellDockActive } from './shell-dock-active';
import { useAppRouter } from './use-app-router';
import { useWebPathname } from './use-web-pathname';

/**
 * The shell's one navigation (shared 9.3, 9.33): the current item from the URL, and where a press goes. Read only
 * by the dock, which draws after hydration on a hard load and on the first commit of a client navigation
 * (`useShellReady`), so the URL is never read while Next builds a static shell (ADR-0028 W4-shell v2). A press moves the thumb at once and the route follows; if the
 * route does not change, the thumb goes back to the route's item when the navigation settles. `fixed` names the
 * item for a page outside the five (the dev fixture).
 */
export const useShellNav = (fixed?: GdDockHref) => {
  const router = useAppRouter();
  const pathname = useWebPathname('ShellDock');
  const item = fixed ?? shellDockActive(pathname);
  const [active, setActive] = useOptimistic(item);
  const [, startTransition] = useTransition();
  return {
    active,
    go: (href: GdDockHref) => {
      const leave = (how?: 'replace') =>
        startTransition(() => {
          setActive(href);
          if (how === 'replace') router.replace(href);
          else router.push(href);
        });
      // A screen with unsaved input asks first (check-in 5.22); it calls `leave` if the coach discards.
      if (!gdDockHeld(leave)) leave();
    },
  };
};
