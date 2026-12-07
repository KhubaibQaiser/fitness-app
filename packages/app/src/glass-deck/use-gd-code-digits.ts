'use client';

import { useState } from 'react';
import { gdCodeCells, gdDigitDelays } from '@gymos/ui';

/**
 * The six cells for a value, and when each digit arrives (9.13): 28 ms apart when several land at once.
 * The previous length is held in state and updated during render, React's documented way to derive from a change.
 */
export const useGdCodeDigits = (value: string) => {
  const [lengths, setLengths] = useState({ now: value.length, before: value.length });
  if (lengths.now !== value.length) setLengths({ now: value.length, before: lengths.now });
  return {
    cells: gdCodeCells(value),
    delays: gdDigitDelays(lengths.before, lengths.now),
    changed: lengths.now !== lengths.before,
  };
};
