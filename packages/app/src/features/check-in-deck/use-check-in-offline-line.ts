'use client';

import { useState } from 'react';
import type { CheckInMode } from './use-check-in-screen';

const wordsFor = (mode: CheckInMode) => {
  if (mode === 'loading') return "Offline. The check-in loads when you're back online.";
  if (mode === 'done') return 'Offline. This check-in may be out of date.';
  return 'Offline. Fill it in now; the verdict needs a connection.';
};

export const useCheckInOfflineLine = (offline: boolean, mode: CheckInMode) => {
  const on = offline && mode !== 'failed';
  const words = wordsFor(mode);
  const [kept, setKept] = useState(words);
  if (on && words !== kept) setKept(words);
  return { on, words: kept };
};
