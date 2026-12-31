import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { DeckView } from './calendar-deck-logic';
import { CAL_SWAP_OUT_MS } from './calendar-deck-web-css';

export type DeckShown = { view: DeckView; y: number; m: number };

export const deckShownKey = (s: DeckShown): string => `${s.view}:${s.y}:${s.m}`;

export const useCalendarSwap = (target: DeckShown, reduced: boolean) => {
  const [shown, setShown] = useState(target);
  const [motion, setMotion] = useState('');
  const latest = useRef(target);
  const drawn = useRef(target);
  const reducedRef = useRef(reduced);
  useLayoutEffect(
    function syncCalendarDestination() {
      latest.current = target;
      reducedRef.current = reduced;
    },
    [target, reduced],
  );
  const key = deckShownKey(target);

  useEffect(
    function animateCalendarSwap() {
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
    },
    [key],
  );

  return { shown, motion, settled: deckShownKey(shown) === key };
};
