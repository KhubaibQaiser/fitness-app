'use client';

import { Text, XStack } from 'tamagui';
import { ChevronLeft, ChevronRight } from '../../../../icons';
import { MONTHS } from '../../../calendar-math';
import type { CalendarView } from '../../../use-calendar';
import { CalendarNav } from './components/calendar-nav/calendar-nav';
import { CalendarPill, calendarPillText } from './components/calendar-pill';

type CalendarHeaderProps = {
  view: CalendarView;
  year: number;
  month: number;
  canPrev: boolean;
  canNext: boolean;
  onStep: (months: number) => void;
  onMonths: () => void;
  onYears: () => void;
};

/** Previous and next (a month, or a year in the month view) and the buttons that open the other views. */
export const CalendarHeader = ({
  view,
  year,
  month,
  canPrev,
  canNext,
  onStep,
  onMonths,
  onYears,
}: CalendarHeaderProps) => {
  if (view === 'year')
    return (
      <XStack height={52} alignItems="center" justifyContent="center">
        <Text {...calendarPillText}>Choose a year</Text>
      </XStack>
    );
  const unit = view === 'month' ? 'year' : 'month';
  const months = view === 'month' ? 12 : 1;
  const monthName = MONTHS[month] ?? '';
  return (
    <XStack height={52} alignItems="center">
      <CalendarNav label={`Previous ${unit}`} enabled={canPrev} onPress={() => onStep(-months)}>
        <ChevronLeft size={18} color="fgPrimary" />
      </CalendarNav>
      <XStack flex={1} justifyContent="center" gap={4}>
        {view === 'days' ? (
          <CalendarPill label={`Choose month, ${monthName}`} text={monthName} onPress={onMonths} />
        ) : null}
        <CalendarPill
          label={`Choose year, ${String(year)}`}
          text={String(year)}
          onPress={onYears}
        />
      </XStack>
      <CalendarNav label={`Next ${unit}`} enabled={canNext} onPress={() => onStep(months)}>
        <ChevronRight size={18} color="fgPrimary" />
      </CalendarNav>
    </XStack>
  );
};
