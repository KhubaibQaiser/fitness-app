'use client';

import { useEffect, useRef, useState } from 'react';
import { releaseGdDockHold, setGdDockHold } from '../../glass-deck/gd-dock-hold';
import { markMealRowReturn } from '../account/meal-row-return';
import { hasSignedOutHere } from '../shell/session-presence';
import { useAppRouter } from '../shell/use-app-router';

export const useMealInstructionsLeave = ({
  dirty,
  saving,
  failed,
  onDiscard,
}: {
  dirty: boolean;
  saving: boolean;
  failed: boolean;
  onDiscard: () => void;
}) => {
  const router = useAppRouter();
  const [asking, setAsking] = useState<{ go: () => void } | null>(null);
  const waiting = useRef<(() => void) | null>(null);

  useEffect(() => {
    const guard = saving
      ? (go: () => void) => ((waiting.current = go), true)
      : dirty
        ? (go: () => void) => (setAsking({ go }), true)
        : null;
    setGdDockHold({ away: false, guard });
  }, [dirty, saving]);
  useEffect(() => releaseGdDockHold, []);

  useEffect(() => {
    if (saving) return;
    const go = waiting.current;
    waiting.current = null;
    if (!failed) go?.();
  }, [saving, failed]);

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
    leave: () => {
      if (saving) waiting.current = go;
      else if (dirty) setAsking({ go });
      else go();
    },
    keep: () => setAsking(null),
    discard: () => {
      onDiscard();
      setAsking(null);
      asking?.go();
    },
  };
};
