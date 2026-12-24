'use client';

import { useLayoutEffect, useRef } from 'react';
import { GD_SHEET } from '@gymos/ui';

export const useGdSheetPause = (open: boolean) => {
  const openedAt = useRef(0);
  useLayoutEffect(() => {
    if (open) openedAt.current = performance.now();
  }, [open]);
  return () => performance.now() - openedAt.current < GD_SHEET.questionPauseMs;
};
