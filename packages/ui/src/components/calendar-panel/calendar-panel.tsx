'use client';

import { YStack } from 'tamagui';
import type { Iso } from '../calendar-math';
import { useCalendar } from '../use-calendar';
import { CalendarDays } from './components/calendar-days/calendar-days';
import { CalendarHeader } from './components/calendar-header/calendar-header';
import { CalendarMonths } from './components/calendar-months';
import { CalendarYears } from './components/calendar-years';
import { CALENDAR_BODY } from './use-year-scroll';

type CalendarPanelProps = {
  value: string;
  today: Iso;
  min: Iso;
  max: Iso;
  onPick: (iso: Iso) => void;
};

/** The kit calendar (owner ruling on F5b Q1): one drawing on web, iPhone and Android, three views. */
export const CalendarPanel = ({ value, today, min, max, onPick }: CalendarPanelProps) => {
  const cal = useCalendar({ value, today, min, max, onPick });
  return (
    <YStack ref={cal.containerRef}>
      <CalendarHeader
        view={cal.view}
        year={cal.year}
        month={cal.month}
        canPrev={cal.canPrev}
        canNext={cal.canNext}
        onStep={cal.step}
        onMonths={cal.showMonths}
        onYears={cal.showYears}
      />
      <YStack height={CALENDAR_BODY}>
        {cal.view === 'days' ? (
          <CalendarDays
            year={cal.year}
            month={cal.month}
            focus={cal.focus}
            value={value}
            today={today}
            min={min}
            max={max}
            onPick={cal.pickDay}
            onKeyDown={cal.onDayKeyDown}
          />
        ) : cal.view === 'month' ? (
          <CalendarMonths
            year={cal.year}
            month={cal.month}
            min={min}
            max={max}
            onPick={cal.pickMonth}
          />
        ) : (
          <CalendarYears year={cal.year} min={min} max={max} onPick={cal.pickYear} />
        )}
      </YStack>
    </YStack>
  );
};
