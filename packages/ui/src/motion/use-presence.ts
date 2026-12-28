'use client';

import { useEffect, useState } from 'react';
import { duration } from './tokens';

/**
 * Web: keeps an element mounted for its exit animation after `visible` turns false. The state
 * changes at once; the timer only removes the faded element. `fast` also covers the 120 ms
 * reduced-motion exit.
 */
export const usePresence = (visible: boolean) => {
  const [mounted, setMounted] = useState(visible);
  useEffect(
    function syncPresence() {
      if (visible) {
        setMounted(true);
        return;
      }
      const timer = setTimeout(() => setMounted(false), duration.fast);
      return () => clearTimeout(timer);
    },
    [visible],
  );
  return { mounted: visible || mounted, leaving: !visible && mounted };
};
