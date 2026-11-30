'use client';

import { forwardRef } from 'react';
import { isWeb, Text, XStack, YStack, type TamaguiElement } from 'tamagui';
import { shortDate } from './calendar-math';
import { FieldBox } from './field-box';
import { inputText, pressable } from './field-css';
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

/**
 * The field's box: a real button on web, so Enter and Space open the calendar (review B1). It reads its
 * label and then its value (non-blocking 2): "Date of birth, 14 Mar 1991". The calendar icon sits at the end.
 */
export const DateFieldTrigger = forwardRef<TamaguiElement, DateFieldTriggerProps>(
  function DateFieldTrigger(
    { label, labelId, value, open, invalid, describedBy, description },
    ref,
  ) {
    const valueId = `${labelId}-value`;
    return (
      <FieldBox invalid={invalid}>
        <XStack
          ref={ref}
          {...pressable}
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
                'aria-labelledby': `${labelId} ${valueId}`,
                ...(describedBy !== '' ? { 'aria-describedby': describedBy } : {}),
              }
            : {
                accessibilityLabel: `${label}, ${value ? shortDate(value) : 'not set'}`,
                ...(description !== undefined ? { accessibilityHint: description } : {}),
              })}
        >
          <Text
            id={valueId}
            flex={1}
            paddingHorizontal={12}
            // A button centres its text; the field's value starts at the inline start, as other fields do.
            textAlign={isWeb ? 'start' : 'left'}
            {...inputText}
            color={value ? '$fgPrimary' : '$fgFaint'}
          >
            {value ? shortDate(value) : 'Select date'}
          </Text>
          <YStack width={44} height={42} alignItems="center" justifyContent="center">
            <CalendarIcon size={18} color="fgSecondary" />
          </YStack>
        </XStack>
      </FieldBox>
    );
  },
);
