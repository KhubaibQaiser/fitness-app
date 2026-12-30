'use client';

import { useLayoutEffect, useState } from 'react';
import type { ClientsShow } from './clients-copy';

type Counts = Readonly<Record<ClientsShow, number>>;

const ZERO: Counts = { all: 0, attention: 0, new: 0, onTrack: 0 };

/**
 * The chips' counts through a first load (design.md 7.1, state 1). While loading they are hidden and take the
 * width of the last counts seen (`remembered`), so the labels and the thumb do not move when the answer has the
 * same figures. On data every count is set to 0 for one commit that is never painted, still hidden, then to its
 * value, so it rolls up from 0. With the answer already there at mount, nothing rolls.
 */
export const useClientsChipCounts = (
  real: Counts | null,
  remembered: Counts | null,
): { counts: Counts; hidden: boolean } => {
  const [shown, setShown] = useState(real !== null);
  const here = real !== null;
  // Before paint, so the zeros are never seen at their own width.
  useLayoutEffect(
    function showCountsBeforePaint() {
      if (here) setShown(true);
    },
    [here],
  );
  if (real === null) return { counts: remembered ?? ZERO, hidden: true };
  return shown ? { counts: real, hidden: false } : { counts: ZERO, hidden: true };
};
