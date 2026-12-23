import { useLayoutEffect, useRef } from 'react';

const DISC = 40;

/**
 * The one lens disc behind the chosen day (9.58): it slides to a newly picked day on the control spring, and is
 * placed without a slide when it was not showing (a new month, or nothing chosen in view before).
 */
export const useCalendarDisc = (selected: string, monthKey: string) => {
  const gridRef = useRef<HTMLDivElement | null>(null);
  const discRef = useRef<HTMLElement | null>(null);
  const lastMonth = useRef('');

  useLayoutEffect(() => {
    const disc = discRef.current;
    const grid = gridRef.current;
    if (disc === null || grid === null) return;
    const day = grid.querySelector('.d.sel');
    if (!(day instanceof HTMLElement)) {
      disc.style.opacity = '0';
      return;
    }
    const jump = disc.style.opacity !== '1' || lastMonth.current !== monthKey;
    lastMonth.current = monthKey;
    if (jump) disc.classList.add('no-t');
    disc.style.transform = `translate(${String(day.offsetLeft + (day.offsetWidth - DISC) / 2)}px,${String(day.offsetTop + (day.offsetHeight - DISC) / 2)}px)`;
    disc.style.opacity = '1';
    if (jump) {
      // Read layout once so the jump lands before the transition comes back.
      void disc.getBoundingClientRect();
      disc.classList.remove('no-t');
    }
  }, [selected, monthKey]);

  return { gridRef, discRef };
};
