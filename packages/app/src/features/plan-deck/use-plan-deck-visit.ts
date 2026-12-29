'use client';

import { useLayoutEffect, useRef } from 'react';

export const usePlanDeckVisit = () => {
  const visit = useRef(0);
  useLayoutEffect(
    () => () => {
      visit.current += 1;
    },
    [],
  );
  return (): (() => boolean) => {
    const from = visit.current;
    return () => from === visit.current;
  };
};
