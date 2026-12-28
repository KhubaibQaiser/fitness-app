'use client';

import { useState } from 'react';
import { MEAL_COUNTS, MEALS_DAY_NEW_PLAN } from './meals-guide-day';

export const useMealsGuide = () => {
  const [count, setCount] = useState(MEALS_DAY_NEW_PLAN);
  const pick = (id: string) => {
    const picked = MEAL_COUNTS.find((value) => String(value) === id);
    if (picked !== undefined) setCount(picked);
  };
  return { count, pick };
};
