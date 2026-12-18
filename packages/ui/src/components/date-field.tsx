'use client';

import { useId } from 'react';
import { Adapt, Popover, Sheet, YStack } from 'tamagui';
import { CalendarPanel } from './calendar-panel';
import { DateFieldTrigger } from './date-field-trigger';
import { describedByIds, nativeHint } from './field-css';
import { FieldLabel } from './field-label';
import { FieldMessage } from './field-message';
import { FieldStyle } from './field-style';
import { SheetHeader } from './sheet-header';
import { useDateField } from './use-date-field';

export { calendarDateYearsAgo, todayCalendarDate, toCalendarDate } from './calendar-date';

type DateFieldProps = {
  label: string;
  /** A calendar date, `YYYY-MM-DD`, or '' when empty. */
  value: string;
  onChange: (isoDate: string) => void;
  error?: string | null;
  /** The date in words (F2's date formatter). */
  hint?: string | null;
  required?: boolean;
  /** Latest allowed day; later days are unavailable, next month's included. */
  maxDate?: string;
  /** Earliest allowed day; also where the year list starts (about 120 years back by default). */
  minDate?: string;
};

/**
 * The kit date field (owner ruling on F5b Q1): the same app-drawn calendar on web, iPhone and Android,
 * a popover under the field from 744 px and a bottom sheet below it. It replaces react-native-ui-datepicker.
 */
export const DateField = ({
  label,
  value,
  onChange,
  error = null,
  hint = null,
  required = false,
  maxDate,
  minDate,
}: DateFieldProps) => {
  const id = useId();
  const field = useDateField({ onChange, minDate, maxDate });
  const ids = {
    label: `${id}-label`,
    unit: `${id}-unit`,
    error: `${id}-error`,
    hint: `${id}-hint`,
  };
  const dialogLabel = `Choose ${label.toLowerCase()}`;
  return (
    <YStack gap="1-5" width="100%">
      <FieldStyle />
      <FieldLabel id={ids.label}>
        {label}
        {required ? ' *' : ''}
      </FieldLabel>
      <Popover open={field.open} onOpenChange={field.setOpen} placement="bottom-start" allowFlip>
        <Popover.Trigger>
          <DateFieldTrigger
            ref={field.triggerRef}
            label={label}
            labelId={ids.label}
            value={value}
            open={field.open}
            invalid={Boolean(error)}
            describedBy={describedByIds(ids, { error, hint })}
            description={nativeHint({ error, hint })}
          />
        </Popover.Trigger>
        <Adapt when={field.compact}>
          <Sheet modal snapPointsMode="fit" dismissOnSnapToBottom>
            <Sheet.Overlay opacity={1} backgroundColor="$scrim" />
            <Sheet.Container
              role="dialog"
              aria-label={dialogLabel}
              paddingTop={8}
              paddingHorizontal={16}
              paddingBottom={28}
            >
              <Sheet.Background
                backgroundColor="$bgRaised"
                borderTopStartRadius={20}
                borderTopEndRadius={20}
              />
              <YStack
                alignSelf="center"
                width={36}
                height={4}
                borderRadius={2}
                backgroundColor="$borderControl"
                aria-hidden
              />
              <SheetHeader id={`${id}-sheet`} title={label} onClose={() => field.setOpen(false)} />
              <Adapt.Contents />
            </Sheet.Container>
          </Sheet>
        </Adapt>
        <Popover.Content
          role="dialog"
          aria-label={dialogLabel}
          width={332}
          paddingTop={0}
          paddingHorizontal={12}
          paddingBottom={12}
          borderRadius={14}
          borderWidth={1}
          borderColor="$borderSubtle"
          backgroundColor="$bgRaised"
          boxShadow={field.shadow}
          opacity="enter:0 exit:0"
        >
          {field.calendar ? (
            <CalendarPanel
              value={value}
              today={field.calendar.today}
              min={field.calendar.min}
              max={field.calendar.max}
              onPick={field.pick}
            />
          ) : null}
        </Popover.Content>
      </Popover>
      <FieldMessage errorId={ids.error} hintId={ids.hint} error={error} hint={hint} />
    </YStack>
  );
};
