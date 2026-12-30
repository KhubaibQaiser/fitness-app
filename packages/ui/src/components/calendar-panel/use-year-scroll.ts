import { useEffect, useRef, type ComponentRef } from 'react';
import type { ScrollView } from 'tamagui';

export const YEAR_ROW = 52;
export const CALENDAR_BODY = 296;

/** The scroll offset that centres a year's row in the list. */
export const yearOffset = (first: number, year: number): number => {
  const row = Math.floor(Math.max(0, year - first) / 4);
  return Math.max(0, row * YEAR_ROW - CALENDAR_BODY / 2 + YEAR_ROW / 2);
};

/**
 * The year view opens centred on the selected year (fix (a) keeps it there, whatever the list's start).
 * It scrolls again only when the year or the list's start changes, never on a re-render (non-blocking 5).
 */
export const useYearScroll = (years: readonly number[], year: number) => {
  const ref = useRef<ComponentRef<typeof ScrollView>>(null);
  const first = years[0] ?? year;
  useEffect(
    function centerSelectedYear() {
      ref.current?.scrollTo({ y: yearOffset(first, year), animated: false });
    },
    [first, year],
  );
  return ref;
};
