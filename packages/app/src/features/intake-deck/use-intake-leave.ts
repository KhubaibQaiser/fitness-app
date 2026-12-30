'use client';

import { onlineManager } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { isUnanswered } from '@gymos/contracts';
import { toast } from '@gymos/ui';
import { setGdDockHold } from '../../glass-deck/gd-dock/gd-dock-hold';
import type { GdFailure } from '../../glass-deck/gd-failure-line/gd-failure-line-types';
import { mayBeSaved } from '../task-form/task-form-unanswered';
import {
  DRAFT_MAY_NOT_BE_DISCARDED,
  DRAFT_MAY_NOT_BE_SAVED,
  DRAFT_NOT_SAVED,
} from './intake-failed-saves';
import type { useIntakeSave } from './use-intake-save';

const NOT_DISCARDED = 'The draft was not discarded. Check your connection, then try again.';
const NOT_ANSWERED =
  'The server did not answer, so the draft may not be discarded. Check your connection, then try again.';
const OWN_BACK = 'intake-leave';

type LeaveAct = 'keep' | 'discard';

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
  const [busy, setBusy] = useState<LeaveAct | null>(null);
  const [failure, setFailure] = useState<(GdFailure & { act: LeaveAct }) | null>(null);
  const failures = useRef(0);
  const keepRef = useRef<HTMLButtonElement | null>(null);
  const goRef = useRef(leave);

  const ask = (go: () => void) => {
    goRef.current = go;
    onAsk();
    setIsAsking(true);
  };
  const close = () => {
    setBusy(null);
    setFailure(null);
    setIsAsking(false);
  };
  const fail = (act: LeaveAct, words: string, isUnsure: boolean) => {
    failures.current += 1;
    setBusy(null);
    setFailure({ act, words, isUnsure, attempt: failures.current });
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
    failure,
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
      setFailure(null);
      setIsAsking(false);
    },
    keep: () => {
      if (busy !== null) return;
      setBusy('keep');
      setFailure(null);
      const wasOnline = onlineManager.isOnline();
      saving.keep((isKept, error) => {
        if (error !== null) {
          const isUnsure = mayBeSaved(error, wasOnline);
          fail('keep', isUnsure ? DRAFT_MAY_NOT_BE_SAVED : DRAFT_NOT_SAVED, isUnsure);
          return;
        }
        close();
        if (!isKept) return;
        toast.success('Draft kept');
        goRef.current();
      });
    },
    discard: () => {
      if (busy !== null) return;
      setBusy('discard');
      setFailure(null);
      const wasOnline = onlineManager.isOnline();
      saving.discard((error, onScreen) => {
        if (error !== null) {
          if (!onScreen) return;
          const isUnsure = mayBeSaved(error, wasOnline);
          const unsureWords = isUnanswered(error) ? NOT_ANSWERED : DRAFT_MAY_NOT_BE_DISCARDED;
          fail('discard', isUnsure ? unsureWords : NOT_DISCARDED, isUnsure);
          return;
        }
        if (onScreen) close();
        toast.success('Draft discarded');
        if (onScreen) goRef.current();
      });
    },
  };
};

export type IntakeLeave = ReturnType<typeof useIntakeLeave>;
