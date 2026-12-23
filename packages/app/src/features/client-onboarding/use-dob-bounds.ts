'use client';

import { calendarDateYearsAgo, todayCalendarDate } from '@gymos/ui';
import { useInBrowser } from '../../components/use-in-browser';

/**
 * The date of birth's bounds, today back to 120 years ago, read in the browser: the static prerender refuses a
 * clock read during render (ADR-0028 W4). Null on the server, in the prerender and in hydration; the calendar
 * can't open before hydration anyway.
 */
export const useDobBounds = () => {
  const inBrowser = useInBrowser();
  return inBrowser
    ? {
        max: todayCalendarDate(),
        min: calendarDateYearsAgo(120),
        opensOn: calendarDateYearsAgo(30),
      }
    : null;
};
