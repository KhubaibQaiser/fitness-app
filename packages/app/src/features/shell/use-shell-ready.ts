'use client';

import { useEffect, useState } from 'react';
import { useReducedMotion } from '@gymos/ui';
import { handoffTodayDraws } from '../handoff/handoff-spec';
import { useHandoff } from '../handoff/use-handoff';

/**
 * Whether the navigation draws: the window is known (the first client frame), and the sign-in hand-off lets Today
 * draw, so the navigation arrives with Today and not under the auth screen before it (auth design.md 7.9).
 */
export const useShellReady = () => {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const draws = handoffTodayDraws(useHandoff().phase, useReducedMotion());
  return mounted && draws;
};
