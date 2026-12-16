'use client';

import { useEffect, useState } from 'react';
import { calendarDateYearsAgo, todayCalendarDate } from '@gymos/ui';

/**
 * The date of birth's bounds, today back to 120 years ago, read after mount: the static prerender refuses a clock
 * read during render (ADR-0028 W4). Undefined until then; the calendar can't open before hydration anyway.
 */
export const useDobBounds = () => {
  const [bounds, setBounds] = useState<{ max: string; min: string } | null>(null);
  useEffect(() => setBounds({ max: todayCalendarDate(), min: calendarDateYearsAgo(120) }), []);
  return bounds;
};
