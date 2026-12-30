'use client';

import { Text, XStack } from 'tamagui';
import { pressable } from '../../../../field-css';
import { ChevronDown } from '../../../../form-icons';

export const calendarPillText = {
  fontSize: 16,
  lineHeight: '22px',
  fontWeight: '600',
  color: '$fgPrimary',
} as const;

/** The month or year button in the calendar's header: "Choose month, March". */
export const CalendarPill = ({
  label,
  text,
  onPress,
}: {
  label: string;
  text: string;
  onPress: () => void;
}) => (
  <XStack
    {...pressable}
    role="button"
    aria-label={label}
    minWidth={44}
    height={44}
    paddingHorizontal={10}
    gap={4}
    borderRadius={10}
    alignItems="center"
    cursor="pointer"
    onPress={onPress}
  >
    <Text {...calendarPillText}>{text}</Text>
    <ChevronDown size={16} color="fgSecondary" />
  </XStack>
);
