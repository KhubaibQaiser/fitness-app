'use client';

import { useState, type KeyboardEvent } from 'react';
import { TOOLS } from './use-meal-instructions-editor';

const target = (key: string, at: number): number | null => {
  const last = TOOLS.length - 1;
  if (key === 'Home') return 0;
  if (key === 'End') return last;
  if (key === 'ArrowRight') return at === last ? 0 : at + 1;
  if (key === 'ArrowLeft') return at === 0 ? last : at - 1;
  return null;
};

export const useMealInstructionsTools = () => {
  const [stop, setStop] = useState(0);
  return {
    stop,
    onKeyDown: (e: KeyboardEvent<HTMLDivElement>) => {
      const next = target(e.key, stop);
      if (next === null) return;
      e.preventDefault();
      setStop(next);
      e.currentTarget.querySelectorAll('button')[next]?.focus();
    },
    onFocus: setStop,
  };
};
