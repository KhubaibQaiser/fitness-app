'use client';

import { onlineManager } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { ApiError } from '@gymos/contracts';
import { toast } from '@gymos/ui';
import { setGdDockHold } from '../../glass-deck/gd-dock-hold';
import { mayBeSaved } from '../task-form/task-form-unanswered';
import { INTAKE_WARNING_MS } from './intake-values';
import type { useIntakeSave } from './use-intake-save';

const NOT_DISCARDED = 'The draft was not discarded. Check your connection, then try again.';
const NOT_ANSWERED = {
  title: 'The server did not answer, so the draft may not be discarded.',
  detail: 'Check your connection, then try again.',
};
const OWN_BACK = 'intake-leave';

type Traverser = EventTarget & {
  traverseTo: (key: unknown, options: { info: string }) => unknown;
};

const canTraverse = (target: unknown): target is Traverser =>
  target instanceof EventTarget &&
  'traverseTo' in target &&
  typeof target.traverseTo === 'function';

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
  const goRef = useRef(leave);

  const ask = (go: () => void) => {
    goRef.current = go;
    onAsk();
    setIsAsking(true);
  };
  const close = () => {
    setBusy(null);
    setIsAsking(false);
  };

  useEffect(() => {
    const askFirst = (go: (how?: 'replace') => void) => {
      ask(() => go('replace'));
      return true;
    };
    setGdDockHold({ away: true, guard: isEntered ? askFirst : null });
  }, [isEntered]);

  useEffect(() => close, []);

  useEffect(() => {
    if (!isEntered || !('navigation' in window)) return undefined;
    const { navigation } = window;
    if (!canTraverse(navigation)) return undefined;
    const askBeforeBack = (e: Event) => {
      if (!e.cancelable || !('navigationType' in e) || e.navigationType !== 'traverse') return;
      if ('info' in e && e.info === OWN_BACK) return;
      const to = 'destination' in e ? e.destination : null;
      if (typeof to !== 'object' || to === null || !('key' in to)) return;
      e.preventDefault();
      ask(() => navigation.traverseTo(to.key, { info: OWN_BACK }));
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
        ask(leave);
        return;
      }
      saving.closing();
      leave();
    },
    stay: () => {
      if (busy === 'discard') return;
      if (busy === 'keep') {
        saving.stayed();
        setBusy(null);
      }
      goRef.current = leave;
      setIsAsking(false);
    },
    keep: () => {
      if (busy !== null) return;
      setBusy('keep');
      saving.keep((isKept) => {
        close();
        if (!isKept) return;
        toast.success('Draft kept');
        goRef.current();
      });
    },
    discard: () => {
      if (busy !== null) return;
      setBusy('discard');
      const wasOnline = onlineManager.isOnline();
      saving.discard((error, onScreen) => {
        if (onScreen) close();
        if (error !== null) {
          if (!(error instanceof ApiError) && mayBeSaved(error, wasOnline))
            toast.warning(NOT_ANSWERED, undefined, INTAKE_WARNING_MS);
          else toast.error(NOT_DISCARDED);
          return;
        }
        toast.success('Draft discarded');
        if (onScreen) goRef.current();
      });
    },
  };
};

export type IntakeLeave = ReturnType<typeof useIntakeLeave>;
