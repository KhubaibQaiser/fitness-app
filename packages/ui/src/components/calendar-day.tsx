'use client';

import { isWeb, Text, YStack, type TamaguiElement } from 'tamagui';
import { dayLabel, parseIso, type Iso } from './calendar-math';

type CalendarDayProps = {
  iso: Iso;
  inMonth: boolean;
  today: boolean;
  selected: boolean;
  available: boolean;
  focusable: boolean;
  onPick: (iso: Iso) => void;
  setRef: (iso: Iso, node: TamaguiElement | null) => void;
};

/**
 * One day: a 44 pt button named in full. Selected is the Sunflower fill with the ink label and, in light
 * mode, the dark-yellow edge (O94, O101); today is a ring in the brand's text-safe tone; unavailable is
 * struck through. None of them rely on colour alone.
 */
export const CalendarDay = ({
  iso,
  inMonth,
  today,
  selected,
  available,
  focusable,
  onPick,
  setRef,
}: CalendarDayProps) => (
  <YStack
    ref={(node) => setRef(iso, node)}
    width="14.2857%"
    height={44}
    alignItems="center"
    justifyContent="center"
    role="button"
    aria-label={dayLabel(iso, { today, selected, available })}
    aria-disabled={!available}
    {...(isWeb
      ? { tabIndex: focusable ? 0 : -1 }
      : { accessibilityState: { selected, disabled: !available } })}
    cursor={available ? 'pointer' : 'default'}
    onPress={() => onPick(iso)}
  >
    <YStack
      width={44}
      height={44}
      borderRadius={999}
      alignItems="center"
      justifyContent="center"
      {...(selected
        ? { backgroundColor: '$actionBg', borderWidth: 1, borderColor: '$actionBorder' }
        : today
          ? { borderWidth: 2, borderColor: '$actionText' }
          : {})}
    >
      <Text
        fontSize={15}
        lineHeight="20px"
        fontVariant={['tabular-nums']}
        fontWeight={selected ? '600' : '400'}
        color={
          selected
            ? '$actionFg'
            : !available
              ? '$fgDisabled'
              : inMonth
                ? '$fgPrimary'
                : '$fgSecondary'
        }
        textDecorationLine={available ? 'none' : 'line-through'}
      >
        {parseIso(iso)?.d}
      </Text>
    </YStack>
  </YStack>
);
