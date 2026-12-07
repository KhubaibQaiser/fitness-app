'use client';

import { useEffect, useLayoutEffect, useRef, type ComponentRef } from 'react';
import type { View } from 'react-native';
import { handoffFocusToday, handoffTodayHold } from './handoff-motion';
import { handoffTodayInert } from './handoff-spec';
import { handoffStore } from './handoff-store';
import { useHandoff } from './use-handoff';

/**
 * Tells the hand-off Today's route is mounted; says whether Today may draw yet (not while the check draws);
 * holds Today inert while the panel arrives, released by the phase itself on every way back to idle (the
 * landing, a call-off, the flow's time-out); and gives Today focus when the panel has landed.
 */
export const useHandoffGate = () => {
  const { phase } = useHandoff();
  const wrap = useRef<ComponentRef<typeof View>>(null);
  const was = useRef(phase);
  useEffect(() => {
    handoffStore.setRoute(true);
    return () => handoffStore.setRoute(false);
  }, []);
  useLayoutEffect(() => {
    handoffTodayHold(wrap.current, handoffTodayInert(phase));
    const landed =
      was.current === 'flying' && phase === 'idle' && handoffStore.get().landedAt !== null;
    was.current = phase;
    if (landed) handoffFocusToday(wrap.current);
  }, [phase]);
  return { wrap, draws: phase !== 'pending' };
};
