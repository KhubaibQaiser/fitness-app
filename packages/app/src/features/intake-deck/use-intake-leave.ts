'use client';

import { useEffect, useRef, useState } from 'react';
import { toast } from '@gymos/ui';
import { releaseGdDockHold, setGdDockHold } from '../../glass-deck/gd-dock-hold';
import type { useIntakeSave } from './use-intake-save';

const NOT_DISCARDED = 'The draft was not discarded. Check your connection, then try again.';

export const useIntakeLeave = ({
  saving,
  isEntered,
  onAsk,
  leave,
}: {
  saving: ReturnType<typeof useIntakeSave>;
  isEntered: boolean;
  onAsk: () => void;
  leave: () => void;
}) => {
  const [isAsking, setIsAsking] = useState(false);
  const [busy, setBusy] = useState<'keep' | 'discard' | null>(null);
  const keepRef = useRef<HTMLButtonElement | null>(null);

  const ask = () => {
    onAsk();
    setIsAsking(true);
  };
  const close = () => {
    setBusy(null);
    setIsAsking(false);
  };

  useEffect(() => {
    const askFirst = () => {
      ask();
      return true;
    };
    setGdDockHold({ away: true, guard: isEntered ? askFirst : null });
  }, [isEntered]);

  useEffect(
    () => () => {
      releaseGdDockHold();
      close();
    },
    [],
  );

  useEffect(() => {
    if (!isEntered || !('navigation' in window)) return undefined;
    const { navigation } = window;
    if (!(navigation instanceof EventTarget)) return undefined;
    const askBeforeBack = (e: Event) => {
      if (!e.cancelable || !('navigationType' in e) || e.navigationType !== 'traverse') return;
      e.preventDefault();
      ask();
    };
    navigation.addEventListener('navigate', askBeforeBack);
    return () => navigation.removeEventListener('navigate', askBeforeBack);
  }, [isEntered]);

  return {
    isAsking,
    busy,
    keepRef,
    close: () => {
      if (isEntered) {
        ask();
        return;
      }
      saving.closing();
      leave();
    },
    stay: () => {
      if (busy === null) close();
    },
    keep: () => {
      if (busy !== null) return;
      setBusy('keep');
      saving.keep((isKept) => {
        close();
        if (!isKept) return;
        toast.success('Draft kept');
        leave();
      });
    },
    discard: () => {
      if (busy !== null) return;
      setBusy('discard');
      saving.discard((isDiscarded, onScreen) => {
        if (onScreen) close();
        if (!isDiscarded) {
          toast.error(NOT_DISCARDED);
          return;
        }
        toast.success('Draft discarded');
        if (onScreen) leave();
      });
    },
  };
};

export type IntakeLeave = ReturnType<typeof useIntakeLeave>;
