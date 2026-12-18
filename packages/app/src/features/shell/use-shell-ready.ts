'use client';

import { useReducedMotion } from '@gymos/ui';
import { useInBrowser } from '../../components/use-in-browser';
import { handoffTodayDraws } from '../handoff/handoff-spec';
import { useHandoff } from '../handoff/use-handoff';

/**
 * Whether the navigation draws: the window is known (it draws after hydration on a hard load, and on the first commit of a client navigation), and the sign-in hand-off lets Today
 * draw, so the navigation arrives with Today and not under the auth screen before it (auth design.md 7.9).
 */
export const useShellReady = () => {
  const mounted = useInBrowser();
  const draws = handoffTodayDraws(useHandoff().phase, useReducedMotion());
  return mounted && draws;
};
