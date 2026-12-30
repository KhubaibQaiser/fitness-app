'use client';

import { useEffect, useRef } from 'react';
import { takeMealRowReturn } from '../meal-row-return';

export const useAccountMealRow = () => {
  const row = useRef<HTMLButtonElement>(null);
  useEffect(function restoreMealInstructionsRowFocus() {
    if (takeMealRowReturn()) row.current?.focus();
  }, []);
  return row;
};
