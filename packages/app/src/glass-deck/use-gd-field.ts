'use client';

import { useState } from 'react';
import { gdErrorEdge, gdFieldA11y, gdLine } from '@gymos/ui';
import type { GdFieldProps } from './gd-field-types';
import { gdText } from './gd-text';
import { useGdFormColors } from './use-gd-form-colors';

/**
 * What a field well draws from (9.11): the colours of the mode, its focus, the error edge, the
 * accessibility attributes and the four text styles. The well, label and message line share it.
 */
export const useGdField = ({
  id,
  required = false,
  helper: helperProp,
  error: errorProp,
  group,
}: Pick<GdFieldProps, 'id' | 'required' | 'helper' | 'error' | 'group'>) => {
  const { mode, c, fieldFill, reduced } = useGdFormColors();
  const [focused, setFocused] = useState(false);
  const helper = gdLine(helperProp);
  const error = gdLine(errorProp);
  const invalid = error !== undefined || group?.invalid === true;
  const messageId = `${id}-m`;
  const describedBy =
    group !== undefined
      ? group.lineId
      : error !== undefined || helper !== undefined
        ? messageId
        : undefined;
  return {
    mode,
    c,
    fieldFill,
    reduced,
    focused,
    onFocus: () => setFocused(true),
    onBlur: () => setFocused(false),
    invalid,
    helper,
    error,
    messageId,
    a11y: gdFieldA11y({
      required,
      invalid,
      describedBy,
    }),
    edge: invalid ? gdErrorEdge(c.flag) : undefined,
    text: {
      label: gdText('fieldLabel', 'phone'),
      value: gdText('fieldValue', 'phone'),
      helper: gdText('fieldHelper', 'phone'),
      unit: gdText('fieldHelper', 'phone'),
      error: gdText('fieldError', 'phone'),
    },
  };
};
