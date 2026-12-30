'use client';

import { useEffect, useEffectEvent, useState, type RefObject } from 'react';

export const useClientPageMenuHandover = (
  menu: RefObject<HTMLElement | null>,
  next: () => void,
) => {
  const [handing, setHanding] = useState(false);
  // Capture the handover action at the start, as the menu's exit can outlast later renders.
  const readHandover = useEffectEvent(() => ({
    next,
    exits: menu.current?.getAnimations() ?? [],
  }));
  useEffect(
    function handOverAfterMenuExit() {
      if (!handing) return undefined;
      let live = true;
      const { next: openNext, exits } = readHandover();
      void Promise.allSettled(exits.map((exit) => exit.finished)).then(() => {
        if (!live) return;
        setHanding(false);
        openNext();
      });
      return () => {
        live = false;
      };
    },
    [handing],
  );
  return { handing, start: () => setHanding(true) };
};
