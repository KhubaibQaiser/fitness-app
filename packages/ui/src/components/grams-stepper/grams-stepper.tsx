'use client';

import { useId } from 'react';
import { Input, isWeb, XStack, YStack } from 'tamagui';
import { Plus } from '../../icons';
import { FieldBox } from '../field-box';
import { describedByIds, inputText, nativeHint } from '../field-css';
import { FieldLabel } from '../field-label';
import { FieldMessage } from '../field-message';
import { FieldStyle } from '../field-style';
import { FieldUnit } from '../field-unit';
import { Minus } from '../form-icons';
import { IconButton } from '../icon-button/icon-button';
import { useGramsStepper, type KitHaptic } from './use-grams-stepper';

export type GramsStepperProps = {
  /** The food, which names the field: "Chicken breast". */
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  hint?: string | null;
  error?: string | null;
  min?: number;
  max?: number;
  /** `step` and `bound` ticks (F4); the app passes `haptic` from `@gymos/platform`. */
  onHaptic?: (event: KitHaptic) => void;
};

const AT_ZERO = '0 g is the lowest. To take it off the plan, remove the item.';

/** Grams ±10 from a typed value (O66). Both buttons stay enabled; at 0 g a message says to remove it. */
export const GramsStepper = ({
  label,
  value,
  onChangeText,
  hint = null,
  error = null,
  min = 0,
  max = 9999,
  onHaptic,
}: GramsStepperProps) => {
  const id = useId();
  const { decrease, increase, atMin } = useGramsStepper({
    value,
    onChangeText,
    min,
    max,
    onHaptic,
  });
  const ids = { unit: `${id}-unit`, error: `${id}-error`, hint: `${id}-hint` };
  const parts = { unit: 'g', error, hint: atMin && min === 0 ? AT_ZERO : hint };
  const describedBy = describedByIds(ids, parts);
  const hintText = nativeHint(parts);
  const edge = { borderWidth: 1, borderColor: '$borderControl' } as const;

  return (
    <YStack gap="1-5">
      <FieldStyle />
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <XStack gap={8} alignItems="center">
        <IconButton
          aria-label="Decrease by 10 g"
          onPress={decrease}
          {...edge}
          icon={<Minus size={20} color="fgPrimary" />}
        />
        <FieldBox invalid={Boolean(error)} width={112}>
          <Input
            size={false}
            id={id}
            value={value}
            onChangeText={(text: string) => onChangeText(text.replace(/[^\d]/g, ''))}
            inputMode="numeric"
            keyboardType="number-pad"
            flex={1}
            minWidth={0}
            minHeight={42}
            paddingHorizontal={12}
            // Logical end on web; React Native flips left and right itself in a right-to-left layout.
            textAlign={isWeb ? 'end' : 'right'}
            backgroundColor="transparent"
            borderWidth={0}
            {...inputText}
            aria-invalid={Boolean(error)}
            {...(describedBy !== '' ? { 'aria-describedby': describedBy } : {})}
            {...(isWeb
              ? {}
              : {
                  accessibilityLabel: label,
                  ...(hintText !== undefined ? { accessibilityHint: hintText } : {}),
                })}
          />
          <FieldUnit id={ids.unit}>g</FieldUnit>
        </FieldBox>
        <IconButton
          aria-label="Increase by 10 g"
          onPress={increase}
          {...edge}
          icon={<Plus size={20} color="fgPrimary" />}
        />
      </XStack>
      <FieldMessage errorId={ids.error} hintId={ids.hint} error={error} hint={parts.hint} />
    </YStack>
  );
};
