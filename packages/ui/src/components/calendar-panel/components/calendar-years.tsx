'use client';

import { isWeb, ScrollView, Text, XStack, YStack } from 'tamagui';
import type { Iso } from '../../calendar-math';
import { yearRange } from '../../calendar-math';
import { pressable } from '../../field-css';
import { CURRENT_CELL } from '../../use-calendar';
import { CALENDAR_BODY, useYearScroll, YEAR_ROW } from '../use-year-scroll';

/** The mock's 12 px fade at the list's top and bottom, as bands of the panel colour (no gradient package). */
const FADE = [0.85, 0.55, 0.25] as const;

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
    <YStack height={CALENDAR_BODY} position="relative">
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
                  {...pressable}
                  {...(isWeb && selected ? { [CURRENT_CELL]: '' } : {})}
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
      {(['top', 'bottom'] as const).map((edge) =>
        FADE.map((opacity, i) => (
          <YStack
            key={`${edge}${String(i)}`}
            aria-hidden
            pointerEvents="none"
            position="absolute"
            start={0}
            end={0}
            height={4}
            {...(edge === 'top' ? { top: i * 4 } : { bottom: i * 4 })}
            backgroundColor="$bgRaised"
            opacity={opacity}
          />
        )),
      )}
    </YStack>
  );
};
