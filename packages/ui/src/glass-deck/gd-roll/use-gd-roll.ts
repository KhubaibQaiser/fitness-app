'use client';

import { useState } from 'react';
import { firstRollState, nextRollState } from './gd-roll-maths';

/** What a rolling figure shows now and what it replaced; see `nextRollState`. Derived during render, React's documented way. */
export const useGdRoll = (value: string, ready = true) => {
  const [state, setState] = useState(() => firstRollState(value));
  const next = nextRollState(state, value, ready);
  if (next !== state) setState(next);
  return next;
};
