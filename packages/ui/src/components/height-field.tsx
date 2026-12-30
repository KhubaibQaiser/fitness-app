'use client';

import { XStack, YStack } from 'tamagui';
import { FieldLabel } from './field-label';
import { FormField } from './form-field/form-field';
import type { FocusChainBind } from './use-focus-chain';

/** `@gymos/core/units`' HeightUnit; packages/ui doesn't list core as a dependency, so it's restated. */
type HeightUnit = 'cm' | 'ft_in';

export type HeightFieldProps = {
  /** From the coach's unit setting (F2); the field has no toggle (O66). */
  unit: HeightUnit;
  valueCm: string;
  valueFt: string;
  valueIn: string;
  onChangeCm: (text: string) => void;
  onChangeFt: (text: string) => void;
  onChangeIn: (text: string) => void;
  error?: string | null;
  required?: boolean;
  cmField?: FocusChainBind;
  ftField?: FocusChainBind;
  inField?: FocusChainBind;
};

/** One field in cm, or feet and inches as a group named "Height" with "Feet" and "Inches". */
export const HeightField = ({
  unit,
  valueCm,
  valueFt,
  valueIn,
  onChangeCm,
  onChangeFt,
  onChangeIn,
  error = null,
  required = false,
  cmField,
  ftField,
  inField,
}: HeightFieldProps) =>
  unit === 'cm' ? (
    <FormField
      label="Height"
      value={valueCm}
      onChangeText={onChangeCm}
      inputMode="decimal"
      unit="cm"
      required={required}
      error={error}
      {...(cmField ?? {})}
    />
  ) : (
    <YStack gap="1-5" width="100%" role="group" aria-label="Height">
      <FieldLabel>
        Height
        {required ? ' *' : ''}
      </FieldLabel>
      <XStack gap={8} width="100%" alignItems="flex-start">
        <YStack flex={1}>
          <FormField
            label="Feet"
            hideLabel
            accessibilityLabel="Feet"
            value={valueFt}
            onChangeText={onChangeFt}
            inputMode="numeric"
            unit="ft"
            required={required}
            error={error}
            {...(ftField ?? {})}
          />
        </YStack>
        <YStack flex={1}>
          <FormField
            label="Inches"
            hideLabel
            accessibilityLabel="Inches"
            value={valueIn}
            onChangeText={onChangeIn}
            inputMode="decimal"
            unit="in"
            {...(inField ?? {})}
          />
        </YStack>
      </XStack>
    </YStack>
  );
