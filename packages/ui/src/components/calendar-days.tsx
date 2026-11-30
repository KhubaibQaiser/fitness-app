'use client';

import type { RefObject } from 'react';
import { Text, XStack, YStack } from 'tamagui';
import { CalendarDay } from './calendar-day';
import { isAvailable, monthGrid, WEEKDAY_INITIALS, type Iso } from './calendar-math';

type CalendarDaysProps = {
  year: number;
  month: number;
  focus: Iso;
  value: string;
  today: Iso;
  min: Iso;
  max: Iso;
  onPick: (iso: Iso) => void;
  dayRefs: RefObject<Map<Iso, { focus: () => void }>>;
};

/** The weekday initials (hidden from screen readers; each day names itself) and the 6-week grid. */
export const CalendarDays = ({
  year,
  month,
  focus,
  value,
  today,
  min,
  max,
  onPick,
  dayRefs,
}: CalendarDaysProps) => (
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
    <XStack flexWrap="wrap" role="grid">
      {monthGrid(year, month).map((iso) => (
        <CalendarDay
          key={iso}
          iso={iso}
          inMonth={
            iso.slice(0, 7) ===
            `${String(year).padStart(4, '0')}-${String(month + 1).padStart(2, '0')}`
          }
          today={iso === today}
          selected={iso === value}
          available={isAvailable(iso, min, max)}
          focusable={iso === focus}
          onPick={onPick}
          setRef={(key, node) => {
            if (node && 'focus' in node && typeof node.focus === 'function') {
              dayRefs.current.set(key, node);
            } else dayRefs.current.delete(key);
          }}
        />
      ))}
    </XStack>
  </YStack>
);
