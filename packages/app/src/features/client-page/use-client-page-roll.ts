'use client';

import { useState } from 'react';

/**
 * A label that rolls when it changes (shared 10.4, the chart caption): the new words and the old ones that leave over
 * them until they have left, with a count that keys each roll. The first words appear without a roll.
 */
export const useClientPageRoll = (text: string) => {
  const [roll, setRoll] = useState({ text, old: null as string | null, n: 0 });
  // Derived during render, so the new words and the leaving ones show in the same frame.
  if (roll.text !== text) setRoll({ text, old: roll.text, n: roll.n + 1 });
  return { ...roll, gone: () => setRoll((r) => ({ ...r, old: null })) };
};
