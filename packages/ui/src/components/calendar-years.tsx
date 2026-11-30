'use client';

import { ScrollView, Text, XStack, YStack } from 'tamagui';
import type { Iso } from './calendar-math';
import { yearRange } from './calendar-math';
import { CALENDAR_BODY, useYearScroll, YEAR_ROW } from './use-year-scroll';

/** Every allowed year, earliest first, four to a row; it opens centred on the selected year. */
export const CalendarYears = ({
  year,
  min,
  max,
  onPick,
}: {
  year: number;
  min: Iso;
  max: Iso;
  onPick: (year: number) => void;
}) => {
  const years = yearRange(min, max);
  const ref = useYearScroll(years, year);
  return (
    <ScrollView ref={ref} height={CALENDAR_BODY}>
      <XStack flexWrap="wrap">
        {years.map((y) => {
          const selected = y === year;
          return (
            <YStack
              key={y}
              width="25%"
              height={YEAR_ROW}
              alignItems="center"
              justifyContent="center"
            >
              <YStack
                role="button"
                aria-label={`${String(y)}${selected ? ', selected' : ''}`}
                width="90%"
                height={44}
                borderRadius={10}
                alignItems="center"
                justifyContent="center"
                cursor="pointer"
                {...(selected
                  ? { backgroundColor: '$actionBg', borderWidth: 1, borderColor: '$actionBorder' }
                  : {})}
                onPress={() => onPick(y)}
              >
                <Text
                  fontSize={15}
                  lineHeight="20px"
                  fontVariant={['tabular-nums']}
                  fontWeight={selected ? '600' : '400'}
                  color={selected ? '$actionFg' : '$fgPrimary'}
                >
                  {y}
                </Text>
              </YStack>
            </YStack>
          );
        })}
      </XStack>
    </ScrollView>
  );
};
