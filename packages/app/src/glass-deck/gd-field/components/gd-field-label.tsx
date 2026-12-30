'use client';

import { Text, type TextStyle } from 'react-native';
import { GD_FORM, GD_MS } from '@gymos/ui';
import type { useGdField } from '../use-gd-field';

const { field } = GD_FORM;

export const GdFieldLabel = ({
  f,
  label,
  required,
}: {
  f: ReturnType<typeof useGdField>;
  label: string;
  required: boolean;
}) => {
  const place: TextStyle & { pointerEvents: 'none'; transition: string } = {
    position: 'absolute',
    start: field.labelStart,
    top: field.labelTop,
    zIndex: 1,
    color: f.focused ? f.c.ink : f.c.ink2,
    pointerEvents: 'none',
    transition: `color ${f.reduced ? GD_MS.reduced : field.labelMs}ms linear`,
  };
  const asterisk: TextStyle = {
    color: f.c.flag,
    fontWeight: `${field.asterisk.weight}`,
    fontStyle: 'normal',
    marginStart: field.asterisk.gap,
  };
  return (
    <Text style={[f.text.label, place]}>
      {label}
      {required ? (
        <Text aria-hidden style={asterisk}>
          {field.asterisk.char}
        </Text>
      ) : null}
    </Text>
  );
};
