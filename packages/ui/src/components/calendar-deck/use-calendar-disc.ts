import { useEffect, useRef } from 'react';

const DISC = 40;

export const useCalendarDisc = (selected: string, monthKey: string) => {
  const gridRef = useRef<HTMLDivElement | null>(null);
  const discRef = useRef<HTMLElement | null>(null);
  const lastMonth = useRef('');

  useEffect(
    function positionSelectionDisc() {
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
        void disc.getBoundingClientRect();
        disc.classList.remove('no-t');
      }
    },
    [selected, monthKey],
  );

  return { gridRef, discRef };
};
