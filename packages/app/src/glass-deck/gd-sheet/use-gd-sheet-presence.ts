'use client';

import { useEffect, useState } from 'react';

/**
 * Keeps the sheet mounted while it leaves (9.6). `mounted` is true from the moment `open` is, so the sheet's first
 * frame is at its waiting place; `shown` goes true one frame later, which starts the move in, and false at once on
 * close, which starts the move out; `mounted` ends `outMs` after that.
 */
export const useGdSheetPresence = (open: boolean, outMs: number) => {
  const [held, setHeld] = useState(open);
  const [shown, setShown] = useState(false);
  useEffect(
    function scheduleSheetEntranceAndRemoval() {
      if (open) {
        setHeld(true);
        const frame = requestAnimationFrame(() => setShown(true));
        return () => cancelAnimationFrame(frame);
      }
      setShown(false);
      const timer = setTimeout(() => setHeld(false), outMs);
      return () => clearTimeout(timer);
    },
    [open, outMs],
  );
  return { mounted: open || held, shown: open && shown };
};
