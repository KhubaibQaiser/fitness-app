'use client';

import { useEffect, useState, type RefObject } from 'react';

export const useClientPageMenuHandover = (
  menu: RefObject<HTMLElement | null>,
  next: () => void,
) => {
  const [handing, setHanding] = useState(false);
  useEffect(() => {
    if (!handing) return undefined;
    let live = true;
    const exits = menu.current?.getAnimations() ?? [];
    void Promise.allSettled(exits.map((exit) => exit.finished)).then(() => {
      if (!live) return;
      setHanding(false);
      next();
    });
    return () => {
      live = false;
    };
  }, [handing]);
  return { handing, start: () => setHanding(true) };
};
