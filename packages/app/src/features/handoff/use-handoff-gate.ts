'use client';

import { useEffect } from 'react';
import { handoffStore } from './handoff-store';
import { useHandoff } from './use-handoff';

/** Tells the hand-off Today's route is mounted, and says whether Today may draw yet: not while the check draws. */
export const useHandoffGate = (): boolean => {
  const h = useHandoff();
  useEffect(() => {
    handoffStore.setRoute(true);
    return () => handoffStore.setRoute(false);
  }, []);
  return h.phase !== 'pending';
};
