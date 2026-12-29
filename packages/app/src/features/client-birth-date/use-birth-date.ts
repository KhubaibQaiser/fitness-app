'use client';

import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { calendarDateYearsAgo, toast, todayCalendarDate } from '@gymos/ui';
import { useClientDetail, useMe, useSaveBirthDateHeld } from '../../api';
import { useInBrowser } from '../../components/use-in-browser';
import type { GdFailure } from '../../glass-deck/gd-failure-line/gd-failure-line-types';
import { ageOn } from '../../lib/age-on';
import { formatDateWithYear } from '../../lib/format/dates';
import { onLeaving } from '../../lib/leaving';
import type { KeptPlace } from '../shell/kept-values';
import { watchSession } from '../shell/watch-session';
import {
  BIRTH_DATE_MAYBE_SAVED,
  BIRTH_DATE_NOT_SAVED,
  birthDateHeld,
  birthDateKept,
  SavedFirstError,
  type BirthDateKept,
} from './birth-date-save';
import {
  birthDateCheck,
  birthDateSavedFirst,
  GOAL_ON_NO_DATE,
  GOAL_ON_OLD_AGE,
  type BirthDateQuestion,
} from './birth-date-words';

const CALENDAR_CLOSED_MS = 480;
const USUAL_AGE = 30;
const AGE_WITH_NO_DATE = 30;

const savedWords = (dob: string) => `Date of birth saved: ${formatDateWithYear(dob)}`;

export const useBirthDate = ({
  clientId,
  onFile,
  goalHref,
  onAdded,
  onGo,
  isPlace = true,
}: {
  clientId: string;
  onFile: string | null;
  goalHref: string | null;
  onAdded: () => void;
  onGo: (href: string) => void;
  isPlace?: boolean;
}) => {
  const inBrowser = useInBrowser();
  const filed = onFile !== null && ageOn(onFile, todayCalendarDate()) !== null ? onFile : null;
  const [picked, setPicked] = useState('');
  const me = useMe();
  const isLoaded = useClientDetail(clientId).data !== undefined;
  const place = `/clients/${clientId}`;
  const at = me.data === undefined ? null : { coachId: me.data.userId, place };
  const {
    save: request,
    show,
    refresh,
  } = useSaveBirthDateHeld(clientId, birthDateHeld, {
    place: { name: 'client', href: place },
    words: {
      failed: BIRTH_DATE_NOT_SAVED,
      unsure: BIRTH_DATE_MAYBE_SAVED,
      saved: picked === '' ? 'Date of birth saved' : savedWords(picked),
    },
    isRepeatSafe: true,
  });
  const [from, setFrom] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const [question, setQuestion] = useState<BirthDateQuestion | null>(null);
  const [failure, setFailure] = useState<GdFailure | null>(null);
  const [saving, setSaving] = useState(false);
  const wasMissing = useRef(false);
  const unsureOf = useRef<string | null>(null);
  const isOpened = useRef(false);
  const last = useRef<{ at: KeptPlace; kept: BirthDateKept } | null>(null);
  const here = useRef(true);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(function trackBirthDateFormMount() {
    here.current = true;
    return () => {
      here.current = false;
      if (timer.current !== null) clearTimeout(timer.current);
    };
  }, []);

  const openKept = () => {
    if (at === null || asking || saving) return;
    const kept = birthDateKept.read(at);
    if (kept === undefined || (kept.savedFirst === null && kept.failure === null)) return;
    if (kept.picked === filed) {
      birthDateKept.forget(at, kept);
      return;
    }
    const today = todayCalendarDate();
    last.current = { at, kept };
    unsureOf.current = kept.failure?.isUnsure === true ? kept.picked : null;
    wasMissing.current = filed === null;
    setPicked(kept.picked);
    setFrom(kept.savedFirst ?? filed);
    setFailure(kept.failure === null ? null : { ...kept.failure, attempt: 1 });
    setQuestion(
      kept.savedFirst === null
        ? birthDateCheck(kept.picked, filed, today)
        : birthDateSavedFirst(kept.picked, kept.savedFirst, today),
    );
    setAsking(true);
  };
  const hasCoach = at !== null;
  const restoreInitialKeptBirthDate = useEffectEvent(openKept);
  useEffect(
    function restoreKeptBirthDateOnArrival() {
      if (!isPlace || !isLoaded || !hasCoach || isOpened.current) return;
      isOpened.current = true;
      restoreInitialKeptBirthDate();
    },
    [isPlace, isLoaded, hasCoach],
  );
  useEffect(function listenForBirthDateNavigation() {
    if (!isPlace) return undefined;
    return onLeaving((to) => {
      if (to === place) openKept();
    });
  });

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
    if (last.current !== null) birthDateKept.forget(last.current.at, last.current.kept);
    setAsking(false);
    setPicked('');
  };
  const cancel = () => {
    if (saving) return;
    if (last.current !== null) last.current.kept.isDropped = true;
    close();
    if (wasMissing.current && filed !== null) onAdded();
  };
  const askAgain = (dob: string) => {
    unsureOf.current = null;
    show(dob);
    setFrom(dob);
    setQuestion(birthDateSavedFirst(picked, dob, todayCalendarDate()));
  };
  const finish = (dob: string) => {
    unsureOf.current = null;
    const today = todayCalendarDate();
    const goalAge = from === null ? AGE_WITH_NO_DATE : ageOn(from, today);
    if (here.current) show(dob);
    if (here.current && goalHref !== null && goalAge !== ageOn(dob, today)) {
      setQuestion(from === null ? GOAL_ON_NO_DATE : GOAL_ON_OLD_AGE);
      setPicked('');
      setAsking(true);
      return;
    }
    toast.success(savedWords(dob));
    if (!here.current) return;
    close();
    if (wasMissing.current) onAdded();
  };

  const save = async () => {
    if (saving) return;
    setSaving(true);
    const isSameSession = watchSession();
    const kept = { picked, savedFirst: null, failure: null, isDropped: false };
    const sent: Parameters<typeof request>[0] = {
      clientId,
      at,
      kept,
      from,
      isTriedBefore: unsureOf.current === picked,
      isHere: () => here.current,
    };
    if (at !== null) {
      birthDateKept.keep(at, sent.kept);
      last.current = { at, kept: sent.kept };
    }
    try {
      const { dob } = await request(sent);
      if (!isSameSession()) return;
      setFailure(null);
      finish(dob);
    } catch (error) {
      if (!here.current) return;
      if (error instanceof SavedFirstError) {
        setFailure(null);
        askAgain(error.dob);
        return;
      }
      const { failure: why } = sent.kept;
      if (why === null) throw error;
      if (why.isUnsure) unsureOf.current = picked;
      setFailure((before) => ({ ...why, attempt: (before?.attempt ?? 0) + 1 }));
      setAsking(true);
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
