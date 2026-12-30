'use client';

import { isWeb, Text, XStack, YStack } from 'tamagui';
import { monthAvailable, MONTHS, type Iso } from '../../calendar-math';
import { pressable } from '../../field-css';
import { CURRENT_CELL } from '../../use-calendar';

/** Twelve months in three columns; a month wholly outside the range is struck through and does nothing. */
export const CalendarMonths = ({
  year,
  month,
  min,
  max,
  onPick,
}: {
  year: number;
  month: number;
  min: Iso;
  max: Iso;
  onPick: (month: number) => void;
}) => (
  <XStack flexWrap="wrap" height="100%" alignContent="center" rowGap={8}>
    {MONTHS.map((name, i) => {
      const selected = i === month;
      const available = monthAvailable(year, i, min, max);
      return (
        <YStack key={name} width="33.333%" height={64} alignItems="center" justifyContent="center">
          <YStack
            {...pressable}
            {...(isWeb && selected ? { [CURRENT_CELL]: '' } : {})}
            role="button"
            aria-label={`${name} ${String(year)}${selected ? ', selected' : ''}${available ? '' : ', unavailable'}`}
            aria-disabled={!available}
            width="90%"
            height={56}
            borderRadius={10}
            alignItems="center"
            justifyContent="center"
            cursor={available ? 'pointer' : 'default'}
            {...(selected
              ? { backgroundColor: '$actionBg', borderWidth: 1, borderColor: '$actionBorder' }
              : {})}
            onPress={() => {
              if (available) onPick(i);
            }}
          >
            <Text
              fontSize={15}
              lineHeight="20px"
              fontWeight={selected ? '600' : '400'}
              color={selected ? '$actionFg' : available ? '$fgPrimary' : '$fgDisabled'}
              textDecorationLine={available ? 'none' : 'line-through'}
            >
              {name.slice(0, 3)}
            </Text>
          </YStack>
        </YStack>
      );
    })}
  </XStack>
);
