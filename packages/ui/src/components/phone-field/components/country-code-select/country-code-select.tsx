'use client';

import { createElement } from 'react';
import { YStack } from 'tamagui';
import { FieldBox } from '../../../field-box';
import { INPUT_CLASS } from '../../../field-css';
import { ChevronDown } from '../../../form-icons';
import type { CountryCodeSelectProps } from '../../phone-field-types';

/** Web: a real select (combobox) named "Country code"; options read "UK +44". Phones: `.native.tsx`. */
export const CountryCodeSelect = ({
  countries,
  country,
  onCountryChange,
}: CountryCodeSelectProps) => (
  <FieldBox invalid={false} width={112}>
    {createElement(
      'select',
      {
        'aria-label': 'Country code',
        className: INPUT_CLASS,
        value: country,
        onChange: (event: { target: { value: string } }) => onCountryChange(event.target.value),
        style: {
          flex: 1,
          minWidth: 0,
          minHeight: 42,
          paddingInline: '12px 32px',
          border: 0,
          background: 'transparent',
          color: 'var(--fgPrimary)',
          fontFamily: 'inherit',
          appearance: 'none',
          cursor: 'pointer',
        },
      },
      countries.map((option) =>
        createElement(
          'option',
          { key: option.code, value: option.code },
          `${option.label} +${option.callingCode}`,
        ),
      ),
    )}
    <YStack position="absolute" end={10} pointerEvents="none">
      <ChevronDown size={16} color="fgSecondary" />
    </YStack>
  </FieldBox>
);
