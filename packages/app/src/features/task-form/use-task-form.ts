'use client';

import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { useWindowDimensions } from 'react-native';
import { GD_COMPACT_MIN_PX, GD_MS, useReducedMotion } from '@gymos/ui';
import { releaseGdDockHold, setGdDockHold } from '../../glass-deck/gd-dock/gd-dock-hold';
import { useGdSheetFocus } from '../../glass-deck/gd-sheet/use-gd-sheet-focus';
import { useGdSheetInert } from '../../glass-deck/gd-sheet/use-gd-sheet-inert';
import { useGdSheetPresence } from '../../glass-deck/gd-sheet/use-gd-sheet-presence';
import { hasSignedOutHere } from '../shell/session-presence';
import { useAppRouter } from '../shell/use-app-router';
import { TASK_FORM_OUT_MS } from './task-form-web-css';

export const useTaskForm = ({
  clientId,
  direct,
  dirty: edited,
  saving,
  onDiscard,
}: {
  clientId: string;
  direct: boolean;
  dirty: boolean;
  saving: boolean;
  onDiscard: () => void;
}) => {
  const router = useAppRouter();
  const reduced = useReducedMotion();
  const desktop = useWindowDimensions().width >= GD_COMPACT_MIN_PX;
  const [open, setOpen] = useState(true);
  const [unsure, setUnsure] = useState(false);
  const dirty = edited || unsure;
  const [asking, setAsking] = useState<{ go: () => void } | null>(null);
  const askingNow = useRef(false);
  useLayoutEffect(
    function syncTaskConfirmation() {
      askingNow.current = asking !== null;
    },
    [asking],
  );
  const outMs = reduced ? GD_MS.reduced : TASK_FORM_OUT_MS;
  const presence = useGdSheetPresence(open, outMs);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const titleId = useId();

  const goBack = () => (direct ? router.replace(`/clients/${clientId}`) : router.back());
  const leave = (then: () => void = () => undefined, go: () => void = goBack) => {
    if (timer.current !== null) return;
    setAsking(null);
    setOpen(false);
    timer.current = setTimeout(
      () => {
        then();
        go();
      },
      desktop ? outMs : 0,
    );
  };
  const ask = (go: () => void) => {
    if (dirty) setAsking({ go });
    else leave(undefined, go);
  };
  const stay = () => setAsking(null);
  const requestLeave = () => {
    if (asking !== null) stay();
    else if (!saving) ask(goBack);
  };

  const hostRef = useGdSheetInert(open);
  const { ref } = useGdSheetFocus({ open, onClose: requestLeave });

  useEffect(
    function syncDockNavigationGuard() {
      setGdDockHold({
        away: open,
        guard: dirty && open ? (go) => (setAsking({ go }), true) : null,
      });
    },
    [dirty, open],
  );
  useEffect(function releaseDockGuardAndLeaveTimerOnUnmount() {
    return () => {
      releaseGdDockHold();
      if (timer.current !== null) clearTimeout(timer.current);
    };
  }, []);
  useEffect(
    function warnBeforeLeavingDirtyForm() {
      if (!dirty) return undefined;
      const warn = (e: BeforeUnloadEvent) => {
        if (!hasSignedOutHere()) e.preventDefault();
      };
      window.addEventListener('beforeunload', warn);
      return () => window.removeEventListener('beforeunload', warn);
    },
    [dirty],
  );

  return {
    reduced,
    desktop,
    drawn: !desktop || presence.mounted,
    shown: presence.shown,
    titleId,
    hostRef,
    ref,
    asking: asking !== null,
    stay,
    discard: () => {
      if (asking === null) return;
      onDiscard();
      leave(undefined, asking.go);
    },
    requestLeave,
    saving,
    leave,
    isLeaving: () => timer.current !== null,
    isAskingToLeave: () => askingNow.current,
    unsure,
    setUnsure,
  };
};

export type TaskForm = ReturnType<typeof useTaskForm>;
