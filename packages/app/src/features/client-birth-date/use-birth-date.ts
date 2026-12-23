'use client';

import { onlineManager } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { ApiError } from '@gymos/contracts';
import { calendarDateYearsAgo, toast } from '@gymos/ui';
import { useAddBirthDateHeld } from '../../api';
import { useInBrowser } from '../../components/use-in-browser';
import { formatDateWithYear } from '../../lib/format/dates';

const CALENDAR_CLOSED_MS = 480;

const NOT_SAVED = "The date of birth wasn't saved.";
const MAYBE_SAVED = 'The date of birth may not be saved.';

const refusalWords = (error: unknown): string => {
  if (!(error instanceof ApiError)) return 'The connection dropped. Choose it again.';
  if (error.status === 403) return "Your role can't change this client's details.";
  return "The server didn't save it. Choose it again.";
};

export const useBirthDate = ({ clientId, onShown }: { clientId: string; onShown: () => void }) => {
  const inBrowser = useInBrowser();
  const { add, show } = useAddBirthDateHeld(clientId);
  const [picked, setPicked] = useState('');
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const here = useRef(true);
  useEffect(() => {
    here.current = true;
    return () => {
      here.current = false;
    };
  }, []);

  const pick = async (dob: string) => {
    if (saving) return;
    setPicked(dob);
    setSaving(true);
    setFailure(null);
    const wasOnline = onlineManager.isOnline();
    const calendarClosed = new Promise((done) => setTimeout(done, CALENDAR_CLOSED_MS));
    try {
      const saved = await add(dob);
      await calendarClosed;
      show(saved.dob);
      toast.success(
        `${saved.added ? 'Date of birth saved' : 'Date of birth already on file'}: ${formatDateWithYear(saved.dob)}`,
      );
      if (here.current) onShown();
    } catch (error) {
      console.error('[client.birthDate] failed', { clientId, error });
      const title = wasOnline && !(error instanceof ApiError) ? MAYBE_SAVED : NOT_SAVED;
      if (here.current) setFailure(`${title} ${refusalWords(error)}`);
      else toast.error(title);
    } finally {
      setSaving(false);
    }
  };

  return {
    picked,
    saving,
    failure,
    pick: (dob: string) => void pick(dob),
    bounds: inBrowser
      ? { minDate: calendarDateYearsAgo(120), maxDate: calendarDateYearsAgo(1) }
      : {},
  };
};

export type BirthDate = ReturnType<typeof useBirthDate>;
