'use client';

import type { Ref } from 'react';
import { View as RnView, Text, TextInput } from 'react-native';
import { GD_FORM } from '@gymos/ui';
import type { GdFieldProps, GdInputInstance } from '../../gd-field/gd-field-types';
import type { useGdField } from '../../gd-field/use-gd-field';

const { field, pair } = GD_FORM;

export const GdHeightPart = ({
  f,
  id,
  name,
  unit,
  value,
  onChangeText,
  onBlur,
  required,
  inputRef,
  input,
}: {
  f: ReturnType<typeof useGdField>;
  id: string;
  name: string;
  unit: string;
  value: string;
  onChangeText: (text: string) => void;
  onBlur?: (() => void) | undefined;
  required: boolean;
  inputRef?: Ref<GdInputInstance> | undefined;
  input?: GdFieldProps['input'];
}) => {
  const typed: object = {
    position: 'absolute',
    top: 0,
    bottom: 0,
    start: 0,
    end: 0,
    width: '100%',
    height: '100%',
    paddingTop: field.inputPadding.top,
    paddingBottom: field.inputPadding.bottom,
    paddingStart: field.inputPadding.horizontal,
    paddingEnd: pair.inputPadEnd,
    color: f.c.ink,
    caretColor: f.c.ink,
    outlineStyle: 'none',
    textOverflow: 'ellipsis',
  };
  const unitPlace: object = {
    position: 'absolute',
    end: field.inputPadding.horizontal,
    top: pair.unitTop,
    color: f.c.ink2,
    pointerEvents: 'none',
  };
  return (
    <RnView style={{ flex: 1, minWidth: 0 }}>
      <TextInput
        ref={inputRef}
        id={id}
        aria-label={name}
        {...f.a11y}
        aria-required={required || undefined}
        value={value}
        onChangeText={onChangeText}
        onFocus={f.onFocus}
        onBlur={() => {
          f.onBlur();
          onBlur?.();
        }}
        autoComplete="off"
        style={[f.text.value, typed]}
        {...input}
      />
      <Text aria-hidden style={[f.text.unit, unitPlace]}>
        {unit}
      </Text>
    </RnView>
  );
};
