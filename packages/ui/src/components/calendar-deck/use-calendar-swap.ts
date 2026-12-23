import { useEffect, useRef, useState } from 'react';
import type { DeckView } from './calendar-deck-logic';
import { CAL_SWAP_OUT_MS } from './calendar-deck-web-css';

export type DeckShown = { view: DeckView; y: number; m: number };

export const deckShownKey = (s: DeckShown): string => `${s.view}:${s.y}:${s.m}`;

/**
 * What the body draws, a step behind what it should show (9.58 motion): when the view or the month changes, the
 * old body leaves over 100 ms (`out-{dir}`), then the new one arrives on the layout spring (`in-{dir}`). A month
 * slides (dir 1 later, -1 earlier); a view changes by scale (dir 0). Under reduced motion it swaps at once with a
 * fade. A change during the leave waits for it and then shows the latest.
 */
export const useCalendarSwap = (target: DeckShown, reduced: boolean) => {
  const [shown, setShown] = useState(target);
  const [motion, setMotion] = useState('');
  const latest = useRef(target);
  const drawn = useRef(target);
  const reducedRef = useRef(reduced);
  latest.current = target;
  reducedRef.current = reduced;
  const key = deckShownKey(target);

  useEffect(() => {
    const from = drawn.current;
    if (deckShownKey(from) === key) return undefined;
    const show = (cls: string) => {
      drawn.current = latest.current;
      setShown(latest.current);
      setMotion(cls);
    };
    if (reducedRef.current) {
      show('in-fade');
      return undefined;
    }
    const to = latest.current;
    const dir = to.view !== from.view ? 0 : to.y * 12 + to.m > from.y * 12 + from.m ? 1 : -1;
    setMotion(`out-${String(dir)}`);
    const timer = setTimeout(() => show(`in-${String(dir)}`), CAL_SWAP_OUT_MS);
    return () => clearTimeout(timer);
  }, [key]);

  return { shown, motion, settled: deckShownKey(shown) === key };
};
