'use client';

import { useEffect, useRef, useState } from 'react';
import { releaseGdDockHold, setGdDockHold } from '../../glass-deck/gd-dock/gd-dock-hold';
import { markMealRowReturn } from '../account/meal-row-return';
import { hasSignedOutHere } from '../shell/session-presence';
import { useAppRouter } from '../shell/use-app-router';
import { leaveSent, leaveUnsent } from '../task-form/task-form-leaving';

const UNSENT = leaveUnsent('Your changes to the instructions will not be saved.');
const SENT = leaveSent('The instructions may not be saved.');

export const useMealInstructionsLeave = ({
  dirty,
  unsure,
  saving,
  failed,
  onDiscard,
}: {
  dirty: boolean;
  unsure: boolean;
  saving: boolean;
  failed: boolean;
  onDiscard: () => void;
}) => {
  const router = useAppRouter();
  const [asking, setAsking] = useState<{ go: () => void } | null>(null);
  const [words, setWords] = useState(UNSENT);
  const waiting = useRef<(() => void) | null>(null);

  const ask = (go: () => void) => {
    setWords(unsure ? SENT : UNSENT);
    setAsking({ go });
  };

  useEffect(() => {
    const guard = saving
      ? (go: () => void) => ((waiting.current = go), true)
      : dirty
        ? (go: () => void) => (ask(go), true)
        : null;
    setGdDockHold({ away: false, guard });
  }, [dirty, unsure, saving]);
  useEffect(() => releaseGdDockHold, []);

  useEffect(() => {
    if (!dirty) setAsking(null);
  }, [dirty]);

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
    words,
    leave: () => {
      if (saving) waiting.current = go;
      else if (dirty) ask(go);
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
