'use client';

import { Text, XStack, YStack } from 'tamagui';
import { isAvailable, monthGrid, MONTHS, WEEKDAY_INITIALS, type Iso } from '../../../calendar-math';
import { CalendarDay } from './components/calendar-day';

type CalendarDaysProps = {
  year: number;
  month: number;
  focus: Iso;
  value: string;
  today: Iso;
  min: Iso;
  max: Iso;
  onPick: (iso: Iso) => void;
  onKeyDown: (event: { key: string; shiftKey?: boolean; preventDefault?: () => void }) => void;
};

/**
 * The weekday initials (hidden from screen readers; each day names itself) and the 6-week grid, a group
 * named by its month (non-blocking 3: a grid role would need rows and cells).
 */
export const CalendarDays = ({
  year,
  month,
  focus,
  value,
  today,
  min,
  max,
  onPick,
  onKeyDown,
}: CalendarDaysProps) => {
  const prefix = `${String(year).padStart(4, '0')}-${String(month + 1).padStart(2, '0')}`;
  return (
    <YStack>
      <XStack height={32} alignItems="center" aria-hidden>
        {WEEKDAY_INITIALS.map((initial, i) => (
          <Text
            key={`${initial}${String(i)}`}
            width="14.2857%"
            textAlign="center"
            fontSize={12}
            lineHeight="16px"
            fontWeight="600"
            color="$fgSecondary"
          >
            {initial}
          </Text>
        ))}
      </XStack>
      <XStack
        flexWrap="wrap"
        role="group"
        aria-label={`${MONTHS[month] ?? ''} ${String(year)}`}
        onKeyDown={onKeyDown}
      >
        {monthGrid(year, month).map((iso) => (
          <CalendarDay
            key={iso}
            iso={iso}
            inMonth={iso.startsWith(prefix)}
            today={iso === today}
            selected={iso === value}
            available={isAvailable(iso, min, max)}
            focusable={iso === focus}
            onPick={onPick}
          />
        ))}
      </XStack>
    </YStack>
  );
};
