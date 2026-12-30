'use client';

import { onlineManager } from '@tanstack/react-query';
import { useEffect, useState, useSyncExternalStore } from 'react';
import type { PlanDrift, PlanWithItems } from '@gymos/contracts';
import { MOST_CHANGES } from './plan-deck-changes';
import { PLAN_MOVED } from './plan-deck-draft';
import {
  CHANGES_DISCARDED,
  discardChangesWords,
  FULL_LINE,
  movedWords,
  saveBar,
  type SaveBar,
} from './plan-deck-save-words';
import { usePlanDeckChanges } from './use-plan-deck-changes';
import { usePlanDeckShown } from './use-plan-deck-shown';

const SAVED_MS = 4000;

const subscribe = (tell: () => void) => onlineManager.subscribe(tell);
const isOnlineNow = () => onlineManager.isOnline();
const isOnlineOnServer = () => true;

type Asking = { kind: 'discard' | 'moved'; count: number; isOpen: boolean };

export const usePlanDeckSave = ({
  clientId,
  saved,
  readAt,
  reload,
  settle,
  say,
  notify,
  onLost,
  onShowFood,
}: {
  clientId: string;
  saved: (PlanWithItems & { drift: PlanDrift }) | null;
  readAt: number;
  reload: () => Promise<PlanWithItems | null>;
  settle: () => Promise<unknown>;
  say: (text: string) => void;
  notify: (text: string) => void;
  onLost: (count: number) => void;
  onShowFood: () => void;
}) => {
  const isShown = usePlanDeckShown();
  const isOnline = useSyncExternalStore(subscribe, isOnlineNow, isOnlineOnServer);
  const [savedTimes, setSavedTimes] = useState(0);
  const [arrived, setArrived] = useState(0);
  const [asking, setAsking] = useState<Asking>({ kind: 'discard', count: 0, isOpen: false });
  const changes = usePlanDeckChanges({
    clientId,
    saved,
    readAt,
    reload,
    settle,
    landed: () => setSavedTimes((n) => n + 1),
    moved: (lost) => {
      notify(PLAN_MOVED);
      onLost(lost);
    },
    savedAfterAll: setArrived,
  });
  const { count, isSaving, isReading } = changes;

  useEffect(
    function clearSavedFeedbackAfterTimeout() {
      if (savedTimes === 0) return undefined;
      const timer = setTimeout(() => setSavedTimes(0), SAVED_MS);
      return () => clearTimeout(timer);
    },
    [savedTimes],
  );
  const [previousQueue, setPreviousQueue] = useState({ count, isSaving });
  if (previousQueue.count !== count || previousQueue.isSaving !== isSaving) {
    setPreviousQueue({ count, isSaving });
    if (count > 0) {
      setArrived(0);
      if (!isSaving) setSavedTimes(0);
    }
  }

  const ask = (kind: Asking['kind']) => setAsking({ kind, count, isOpen: true });
  const save = async (): Promise<PlanWithItems | null> => {
    const plan = await changes.save();
    if (!isShown.current) return null;
    if (plan === null && changes.isMoved()) ask('moved');
    return plan;
  };
  const loadAgain = () => changes.discard(() => say(CHANGES_DISCARDED));
  const words = asking.kind === 'moved' ? movedWords : discardChangesWords;

  return {
    ...changes,
    isFull: count >= MOST_CHANGES,
    barWith: (refusedLine: string | null): SaveBar | null =>
      saveBar({
        ...changes,
        failure: changes.failure?.kind ?? null,
        refusedLine,
        isOnline,
        arrived,
        isSaved: savedTimes > 0,
      }),
    first: async (): Promise<PlanWithItems | null> => {
      if (changes.isMoved()) {
        ask('moved');
        return null;
      }
      if (isReading || isSaving) return null;
      return count === 0 && !changes.isUnread ? saved : save();
    },
    explain: () => {
      if (changes.isMoved()) ask('moved');
      else if (count >= MOST_CHANGES) say(FULL_LINE);
    },
    onAct: (act: NonNullable<SaveBar['main']>['act']) => {
      switch (act) {
        case 'save':
        case 'again':
        case 'read':
          void save();
          return;
        case 'show':
          onShowFood();
          return;
        case 'load':
          loadAgain();
          return;
        case 'close':
          setArrived(0);
      }
    },
    onDiscard: () => ask('discard'),
    asked: {
      open: asking.isOpen,
      ...words(asking.count),
      ...(asking.kind === 'moved'
        ? { keepLabel: 'Look first', actLabel: 'Load the plan again' }
        : { keepLabel: 'Keep changes', actLabel: 'Discard changes' }),
      onKeep: () => setAsking((a) => ({ ...a, isOpen: false })),
      onAct: () => {
        setAsking((a) => ({ ...a, isOpen: false }));
        if (asking.kind === 'moved') loadAgain();
        else changes.discard(() => say(CHANGES_DISCARDED));
      },
    },
    hide: () => {
      setSavedTimes(0);
      setArrived(0);
      setAsking((a) => ({ ...a, isOpen: false }));
    },
  };
};

export type PlanDeckSaveModel = ReturnType<typeof usePlanDeckSave>;
