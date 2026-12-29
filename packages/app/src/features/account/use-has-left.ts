'use client';

import { useEffect, useRef } from 'react';

export const useHasLeft = () => {
  const hasLeft = useRef(false);
  useEffect(function trackAccountScreenPresence() {
    hasLeft.current = false;
    return () => {
      hasLeft.current = true;
    };
  }, []);
  return hasLeft;
};
