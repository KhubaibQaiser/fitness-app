'use client';

import { forwardRef, useId } from 'react';
import { Input, isWeb, TextArea, YStack } from 'tamagui';
import { FieldBox } from './field-box';
import { describedByIds, inputText, nativeHint } from './field-css';
import { FieldLabel } from './field-label';
import { FieldMessage } from './field-message';
import { FieldStyle } from './field-style';
import { FieldUnit } from './field-unit';
import type { FormFieldHandle } from './form-field-handle';
import {
  defaultAutoComplete,
  enterKeyHintForReturnKey,
  isPadKeyboard,
  keyboardTypeForInputMode,
  textContentTypeForAutoComplete,
  type AutoCompleteValue,
  type EnterKeyHint,
  type InputMode,
  type ReturnKeyType,
} from './keyboard-map';
import { useFieldFocusHandle } from './use-field-focus-handle';

export type { FormFieldHandle } from './form-field-handle';
export { FormSection } from './form-section';

export type FormFieldProps = {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  error?: string | null;
  hint?: string | null;
  placeholder?: string;
  required?: boolean;
  secureTextEntry?: boolean;
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  autoCorrect?: boolean;
  inputMode?: InputMode;
  autoComplete?: AutoCompleteValue;
  multiline?: boolean;
  numberOfLines?: number;
  onSubmitEditing?: () => void;
  onFocus?: () => void;
  disabled?: boolean;
  unit?: string;
  returnKeyType?: ReturnKeyType;
  enterKeyHint?: EnterKeyHint;
  blurOnSubmit?: boolean;
  inputAccessoryViewID?: string;
  autoFocus?: boolean;
  maxLength?: number;
  /** Names the input when the visible label belongs to a group (the height field's "Feet"). */
  accessibilityLabel?: string;
  /** Hides the visible label (a group's legend names the inputs). */
  hideLabel?: boolean;
};

/**
 * The kit's text field (F5): a visible label, the box, the unit at the inline end, then the error (label
 * role, with an icon) or the helper (caption role). The accessible name stays the label; the unit is read
 * first in the description (O66).
 */
export const FormField = forwardRef<FormFieldHandle, FormFieldProps>(function FormField(
  {
    label,
    value,
    onChangeText,
    error = null,
    hint = null,
    placeholder,
    required = false,
    secureTextEntry = false,
    autoCapitalize,
    autoCorrect,
    inputMode,
    autoComplete: autoCompleteProp,
    multiline = false,
    numberOfLines = 3,
    onSubmitEditing,
    onFocus,
    disabled = false,
    unit,
    returnKeyType,
    enterKeyHint: enterKeyHintProp,
    blurOnSubmit,
    inputAccessoryViewID,
    autoFocus,
    maxLength,
    accessibilityLabel,
    hideLabel = false,
  },
  ref,
) {
  const id = useId();
  const inputRef = useFieldFocusHandle(ref);
  const ids = { unit: `${id}-unit`, error: `${id}-error`, hint: `${id}-hint` };
  const parts = { unit, error, hint };
  const describedBy = describedByIds(ids, parts);
  const name = accessibilityLabel ?? label;

  const keyboardType = keyboardTypeForInputMode(inputMode);
  const autoComplete = defaultAutoComplete({
    inputMode,
    secureTextEntry,
    autoComplete: autoCompleteProp,
  });
  const textContentType = textContentTypeForAutoComplete(autoComplete);
  const enterKeyHint =
    enterKeyHintProp ??
    (returnKeyType !== undefined ? enterKeyHintForReturnKey(returnKeyType) : undefined);
  const accessoryId =
    !multiline && isPadKeyboard(keyboardType) && inputAccessoryViewID !== undefined
      ? inputAccessoryViewID
      : undefined;
  const hintText = nativeHint(parts);

  const a11y = {
    id,
    'aria-invalid': Boolean(error),
    'aria-required': required,
    ...(describedBy !== '' ? { 'aria-describedby': describedBy } : {}),
    // Web: the <label htmlFor> names the field, unless a group legend does (then aria-label).
    ...(isWeb
      ? accessibilityLabel !== undefined
        ? { 'aria-label': accessibilityLabel }
        : {}
      : {
          nativeID: id.replace(/[^a-zA-Z0-9_-]/g, ''),
          accessibilityLabel: name,
          accessibilityState: { disabled },
          ...(hintText !== undefined ? { accessibilityHint: hintText } : {}),
        }),
  };

  const keyboardProps = {
    keyboardType,
    ...(autoComplete !== undefined ? { autoComplete } : {}),
    ...(textContentType !== undefined ? { textContentType } : {}),
    ...(returnKeyType !== undefined ? { returnKeyType } : {}),
    ...(enterKeyHint !== undefined ? { enterKeyHint } : {}),
    ...(blurOnSubmit !== undefined ? { blurOnSubmit } : {}),
    ...(accessoryId !== undefined ? { inputAccessoryViewID: accessoryId } : {}),
    ...(autoFocus !== undefined ? { autoFocus } : {}),
    ...(maxLength !== undefined ? { maxLength } : {}),
    ...(autoCapitalize !== undefined ? { autoCapitalize } : {}),
    ...(autoCorrect !== undefined ? { autoCorrect } : {}),
    ...(inputMode !== undefined ? { inputMode } : {}),
    ...(onSubmitEditing !== undefined ? { onSubmitEditing } : {}),
    ...(onFocus !== undefined ? { onFocus } : {}),
  };

  // The box draws the edge and the focus ring; the input inside is bare.
  const bare = {
    unstyled: true,
    size: false,
    value,
    onChangeText,
    placeholder,
    disabled,
    flex: 1,
    minWidth: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    paddingHorizontal: 12,
    placeholderTextColor: '$fgFaint',
    ...inputText,
  } as const;

  return (
    <YStack gap="1-5" width="100%">
      <FieldStyle />
      {hideLabel ? null : (
        <FieldLabel htmlFor={id}>
          {label}
          {required ? ' *' : ''}
        </FieldLabel>
      )}
      <FieldBox invalid={Boolean(error)}>
        {multiline ? (
          <TextArea
            ref={inputRef}
            {...bare}
            paddingVertical={10}
            minHeight={96}
            numberOfLines={numberOfLines}
            {...a11y}
            {...keyboardProps}
          />
        ) : (
          <Input
            ref={inputRef}
            {...bare}
            minHeight={42}
            {...(secureTextEntry
              ? { type: 'password' as const }
              : inputMode === 'email'
                ? { type: 'email' as const }
                : {})}
            {...a11y}
            {...keyboardProps}
            secureTextEntry={secureTextEntry}
          />
        )}
        {unit ? <FieldUnit id={ids.unit}>{unit}</FieldUnit> : null}
      </FieldBox>
      <FieldMessage errorId={ids.error} hintId={ids.hint} error={error} hint={hint} />
    </YStack>
  );
});
