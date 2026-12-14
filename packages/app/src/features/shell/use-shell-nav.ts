'use client';

import { useEffect, useOptimistic, useState, useTransition } from 'react';
import { useReducedMotion } from '@gymos/ui';
import { gdDockHeld } from '../../glass-deck/gd-dock-hold';
import type { GdDockHref } from '../../glass-deck/gd-dock-items';
import { handoffTodayDraws } from '../handoff/handoff-spec';
import { useHandoff } from '../handoff/use-handoff';
import { shellDockActive } from './shell-dock-active';
import { useShellPattern } from './shell-pattern';
import { useAppRouter } from './use-app-router';

/**
 * The shell's one navigation (shared 9.3, 9.33): the current item from the route's pattern (the `@chrome` slot,
 * ADR-0028 W4-shell), and where a press goes.
 * A press moves the thumb at once and the route follows; if the route does not change, the thumb goes back
 * to the route's item when the navigation settles. `ready`: the window is known (the first client frame),
 * and the sign-in hand-off lets Today draw, so the navigation arrives with Today and not under the auth
 * screen before it (auth design.md 7.9). `fixed` names the item for a page outside the five (the dev fixture).
 */
export const useShellNav = (fixed?: GdDockHref) => {
  const router = useAppRouter();
  const pattern = useShellPattern();
  const item = fixed ?? shellDockActive(pattern ?? '/');
  const [active, setActive] = useOptimistic(item);
  const [, startTransition] = useTransition();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const draws = handoffTodayDraws(useHandoff().phase, useReducedMotion());
  return {
    active,
    ready: mounted && draws,
    go: (href: GdDockHref) => {
      const leave = () =>
        startTransition(() => {
          setActive(href);
          router.push(href);
        });
      // A screen with unsaved input asks first (check-in 5.22); it calls `leave` if the coach discards.
      if (!gdDockHeld(leave)) leave();
    },
  };
};
