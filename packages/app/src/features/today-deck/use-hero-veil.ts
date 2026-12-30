'use client';

import { useEffect, useState } from 'react';

/**
 * The hero's round veil fades in as the day clears (today.html `.cleared .hero::before`, 500 ms linear): it
 * turns on the frame after the hero shows, so the transition has a start to run from, and off with it.
 */
export const useHeroVeil = (hero: boolean): boolean => {
  const [on, setOn] = useState(false);
  useEffect(
    function syncHeroVeilFrame() {
      if (!hero) {
        setOn(false);
        return undefined;
      }
      const f = requestAnimationFrame(() => setOn(true));
      return () => cancelAnimationFrame(f);
    },
    [hero],
  );
  return on;
};
