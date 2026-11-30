'use client';

import { isWeb, Text, XStack, YStack } from 'tamagui';
import { shortDate } from './calendar-math';
import { FieldBox } from './field-box';
import { inputText } from './field-css';
import { CalendarIcon } from './form-icons';

type DateFieldTriggerProps = {
  label: string;
  labelId: string;
  value: string;
  open: boolean;
  invalid: boolean;
  describedBy: string;
  description: string | undefined;
};

/** The field's box: the date, or "Select date" in the placeholder tone, and the calendar icon at the end. */
export const DateFieldTrigger = ({
  label,
  labelId,
  value,
  open,
  invalid,
  describedBy,
  description,
}: DateFieldTriggerProps) => (
  <FieldBox invalid={invalid}>
    <XStack
      flex={1}
      minHeight={42}
      alignItems="center"
      cursor="pointer"
      role="button"
      aria-haspopup="dialog"
      aria-expanded={open}
      aria-invalid={invalid}
      {...(isWeb
        ? {
            tabIndex: 0,
            'aria-labelledby': labelId,
            ...(describedBy !== '' ? { 'aria-describedby': describedBy } : {}),
          }
        : {
            accessibilityLabel: `${label}, ${value ? shortDate(value) : 'not set'}`,
            ...(description !== undefined ? { accessibilityHint: description } : {}),
          })}
    >
      <Text
        flex={1}
        paddingHorizontal={12}
        {...inputText}
        color={value ? '$fgPrimary' : '$fgFaint'}
      >
        {value ? shortDate(value) : 'Select date'}
      </Text>
      <YStack width={44} height={42} alignItems="center" justifyContent="center">
        <CalendarIcon size={18} color="$fgSecondary" />
      </YStack>
    </XStack>
  </FieldBox>
);
