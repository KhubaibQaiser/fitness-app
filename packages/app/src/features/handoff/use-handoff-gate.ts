'use client';

import { useEffect, useLayoutEffect, useRef, type ComponentRef } from 'react';
import type { View } from 'react-native';
import { useReducedMotion } from '@gymos/ui';
import { handoffFocusToday, handoffTodayHold } from './handoff-motion';
import { handoffTodayDraws, handoffTodayInert } from './handoff-spec';
import { handoffStore } from './handoff-store';
import { useHandoff } from './use-handoff';

/**
 * Tells the hand-off Today's route is mounted; says whether Today may draw yet (not while the check draws,
 * except under reduced motion, where it must be in place at the cut); holds Today inert while a hand-off is open, released by the phase itself on every way back to idle (the
 * landing, a call-off, the flow's time-out); and gives Today focus when the panel has landed.
 */
export const useHandoffGate = () => {
  const { phase } = useHandoff();
  const reduced = useReducedMotion();
  const wrap = useRef<ComponentRef<typeof View>>(null);
  const was = useRef(phase);
  useEffect(function syncHandoffRouteMount() {
    handoffStore.setRoute(true);
    return () => handoffStore.setRoute(false);
  }, []);
  useLayoutEffect(
    function syncTodayInertAndFocus() {
      handoffTodayHold(wrap.current, handoffTodayInert(phase));
      const landed =
        was.current === 'flying' && phase === 'idle' && handoffStore.get().landedAt !== null;
      was.current = phase;
      if (landed) handoffFocusToday(wrap.current);
    },
    [phase],
  );
  return { wrap, draws: handoffTodayDraws(phase, reduced) };
};
