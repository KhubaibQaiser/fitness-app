import { useEffect, useRef, type ComponentRef } from 'react';
import type { ScrollView } from 'tamagui';

export const YEAR_ROW = 52;
export const CALENDAR_BODY = 296;

/** The year view opens centred on the selected year (fix (a) keeps it there, whatever the list's start). */
export const useYearScroll = (years: readonly number[], year: number) => {
  const ref = useRef<ComponentRef<typeof ScrollView>>(null);
  useEffect(() => {
    const row = Math.floor(Math.max(0, years.indexOf(year)) / 4);
    ref.current?.scrollTo({
      y: Math.max(0, row * YEAR_ROW - CALENDAR_BODY / 2 + YEAR_ROW / 2),
      animated: false,
    });
  }, [years, year]);
  return ref;
};
