'use client';

import { useLayoutEffect, useRef, type RefObject } from 'react';

export const usePlanDeckShown = (): RefObject<boolean> => {
  const isShown = useRef(true);
  useLayoutEffect(() => {
    isShown.current = true;
    return () => {
      isShown.current = false;
    };
  }, []);
  return isShown;
};
