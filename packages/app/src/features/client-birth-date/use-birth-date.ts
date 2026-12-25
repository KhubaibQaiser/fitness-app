'use client';

import { onlineManager } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { ApiError } from '@gymos/contracts';
import { calendarDateYearsAgo, toast, todayCalendarDate } from '@gymos/ui';
import { useSaveBirthDateHeld } from '../../api';
import { useInBrowser } from '../../components/use-in-browser';
import type { GdFailure } from '../../glass-deck/gd-failure-line/gd-failure-line-types';
import { ageOn } from '../../lib/age-on';
import { formatDateWithYear } from '../../lib/format/dates';
import { mayBeSaved } from '../task-form/task-form-unanswered';
import {
  birthDateCheck,
  birthDateSavedFirst,
  GOAL_ON_NO_DATE,
  GOAL_ON_OLD_AGE,
  savedFirstWords,
  type BirthDateQuestion,
} from './birth-date-words';

const CALENDAR_CLOSED_MS = 480;
const USUAL_AGE = 30;
const AGE_WITH_NO_DATE = 30;

const NOT_SAVED = "The date of birth wasn't saved.";
const MAYBE_SAVED = 'The date of birth may not be saved.';

const refusalWords = (error: unknown): string => {
  if (!(error instanceof ApiError)) return 'The connection dropped.';
  if (error.status === 403) return "Your role can't change this client's details.";
  return "The server didn't save it.";
};

export const useBirthDate = ({
  clientId,
  onFile,
  goalHref,
  onAdded,
  onGo,
}: {
  clientId: string;
  onFile: string | null;
  goalHref: string | null;
  onAdded: () => void;
  onGo: (href: string) => void;
}) => {
  const inBrowser = useInBrowser();
  const { savedFirst, save: request, show, refresh, reread } = useSaveBirthDateHeld(clientId);
  const filed = onFile !== null && ageOn(onFile, todayCalendarDate()) !== null ? onFile : null;
  const [picked, setPicked] = useState('');
  const [from, setFrom] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const [question, setQuestion] = useState<BirthDateQuestion | null>(null);
  const [failure, setFailure] = useState<GdFailure | null>(null);
  const [saving, setSaving] = useState(false);
  const wasMissing = useRef(false);
  const unsureOf = useRef<string | null>(null);
  const here = useRef(true);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    here.current = true;
    return () => {
      here.current = false;
      if (timer.current !== null) clearTimeout(timer.current);
    };
  }, []);

  const pick = (dob: string) => {
    if (saving || dob === filed) return;
    setPicked(dob);
    setFrom(filed);
    wasMissing.current = filed === null;
    setFailure(null);
    setQuestion(birthDateCheck(dob, filed, todayCalendarDate()));
    timer.current = setTimeout(() => setAsking(true), CALENDAR_CLOSED_MS);
  };
  const close = () => {
    if (failure !== null) refresh();
    setAsking(false);
    setPicked('');
  };
  const cancel = () => {
    if (saving) return;
    close();
    if (wasMissing.current && filed !== null) onAdded();
  };
  const finish = (saved: { dob: string; isPicked: boolean }) => {
    unsureOf.current = null;
    setFailure(null);
    show(saved.dob);
    const today = todayCalendarDate();
    if (!saved.isPicked) {
      if (!here.current) {
        toast.error({ title: NOT_SAVED, detail: savedFirstWords(saved.dob, today) });
        return;
      }
      setFrom(saved.dob);
      setQuestion(birthDateSavedFirst(picked, saved.dob, today));
      return;
    }
    const goalAge = from === null ? AGE_WITH_NO_DATE : ageOn(from, today);
    if (here.current && goalHref !== null && goalAge !== ageOn(saved.dob, today)) {
      setQuestion(from === null ? GOAL_ON_NO_DATE : GOAL_ON_OLD_AGE);
      setPicked('');
      setAsking(true);
      return;
    }
    toast.success(`Date of birth saved: ${formatDateWithYear(saved.dob)}`);
    if (!here.current) return;
    close();
    if (wasMissing.current) onAdded();
  };
  const fail = (title: typeof NOT_SAVED | typeof MAYBE_SAVED, detail: string) => {
    const isUnsure = title === MAYBE_SAVED;
    if (!here.current) {
      toast[isUnsure ? 'warning' : 'error']({ title, detail });
      return;
    }
    setFailure((last) => ({
      words: `${title} ${detail}`,
      isUnsure,
      attempt: (last?.attempt ?? 0) + 1,
    }));
    setAsking(true);
  };

  const save = async () => {
    if (saving) return;
    setSaving(true);
    const wasOnline = onlineManager.isOnline();
    let isSent = false;
    try {
      const first = await savedFirst({ picked, from });
      isSent = first === null;
      finish(first ?? (await request(picked)));
    } catch (error) {
      console.error('[client.birthDate] failed', { clientId, error });
      const isTriedBefore = unsureOf.current === picked;
      const isOpen = isSent ? mayBeSaved(error, isTriedBefore || wasOnline) : isTriedBefore;
      if (!isOpen) {
        fail(NOT_SAVED, refusalWords(error));
        return;
      }
      if ((await reread()) === picked) finish({ dob: picked, isPicked: true });
      else {
        unsureOf.current = picked;
        fail(MAYBE_SAVED, "The save wasn't confirmed.");
      }
    } finally {
      setSaving(false);
    }
  };

  return {
    value: picked === '' ? (filed ?? '') : picked,
    saving,
    pick,
    bounds: inBrowser
      ? {
          minDate: calendarDateYearsAgo(120),
          maxDate: calendarDateYearsAgo(1),
          opensOn: calendarDateYearsAgo(USUAL_AGE),
        }
      : {},
    asking,
    question,
    failure,
    close: cancel,
    go: () => {
      if (question?.asks !== 'goal' || goalHref === null) {
        void save();
        return;
      }
      close();
      onGo(goalHref);
    },
  };
};

export type BirthDate = ReturnType<typeof useBirthDate>;
