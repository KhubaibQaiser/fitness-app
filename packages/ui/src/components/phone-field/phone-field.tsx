'use client';

import { XStack, YStack } from 'tamagui';
import { FieldLabel } from '../field-label';
import { FormField } from '../form-field/form-field';
import { CountryCodeSelect } from './components/country-code-select/country-code-select';
import type { PhoneFieldProps } from './phone-field-types';

/** Two boxes, country code and number (O66): the code is a combobox, the number a phone-pad textbox. */
export const PhoneField = ({
  label,
  countries,
  country,
  onCountryChange,
  number,
  onNumberChange,
  placeholder,
  error = null,
  hint = null,
  required = false,
  field,
}: PhoneFieldProps) => (
  <YStack gap="1-5" width="100%">
    <FieldLabel>
      {label}
      {required ? ' *' : ''}
    </FieldLabel>
    <XStack gap={8} alignItems="flex-start" width="100%">
      <CountryCodeSelect
        countries={countries}
        country={country}
        onCountryChange={onCountryChange}
      />
      <YStack flex={1} minWidth={0}>
        <FormField
          label={label}
          hideLabel
          accessibilityLabel={label}
          value={number}
          onChangeText={onNumberChange}
          inputMode="tel"
          {...(placeholder !== undefined ? { placeholder } : {})}
          required={required}
          error={error}
          hint={hint}
          {...(field ?? {})}
        />
      </YStack>
    </XStack>
  </YStack>
);
