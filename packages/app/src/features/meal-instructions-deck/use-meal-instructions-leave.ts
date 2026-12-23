'use client';

import { useEffect, useState } from 'react';
import { releaseGdDockHold, setGdDockHold } from '../../glass-deck/gd-dock-hold';
import { markMealRowReturn } from '../account/meal-row-return';
import { hasSignedOutHere } from '../shell/session-presence';
import { useAppRouter } from '../shell/use-app-router';

export const useMealInstructionsLeave = (dirty: boolean, onDiscard: () => void) => {
  const router = useAppRouter();
  const [asking, setAsking] = useState<{ go: () => void } | null>(null);

  useEffect(() => {
    setGdDockHold({ away: false, guard: dirty ? (go) => (setAsking({ go }), true) : null });
  }, [dirty]);
  useEffect(() => releaseGdDockHold, []);

  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (e: BeforeUnloadEvent) => {
      if (!hasSignedOutHere()) e.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const go = () => {
    markMealRowReturn();
    router.replace('/settings');
  };
  return {
    asking: asking !== null,
    leave: () => (dirty ? setAsking({ go }) : go()),
    keep: () => setAsking(null),
    discard: () => {
      onDiscard();
      setAsking(null);
      asking?.go();
    },
  };
};
