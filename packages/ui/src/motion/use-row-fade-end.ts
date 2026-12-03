'use client';

import { useEffect, useRef } from 'react';

/**
 * Web: `onExited` once a leaving row's own fade ends, or is cancelled (say the row or a parent is hidden
 * mid-fade), so a cancelled fade can't leave an invisible row for good. A child's animation, bubbling up,
 * doesn't count. It listens on the element because react-dom 19.3 has no `onAnimationCancel` prop.
 */
export const useRowFadeEnd = (leaving: boolean, onExited?: () => void) => {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const row = ref.current;
    if (!leaving || !row || !onExited) return undefined;
    const ended = (event: Event) => {
      if (event.target === event.currentTarget) onExited();
    };
    row.addEventListener('animationend', ended);
    row.addEventListener('animationcancel', ended);
    return () => {
      row.removeEventListener('animationend', ended);
      row.removeEventListener('animationcancel', ended);
    };
  }, [leaving, onExited]);
  return ref;
};
