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
}: Pick<GdFieldProps, 'id' | 'required' | 'helper' | 'error'>) => {
  const { mode, c, fieldFill, reduced } = useGdFormColors();
  const [focused, setFocused] = useState(false);
  const helper = gdLine(helperProp);
  const error = gdLine(errorProp);
  const invalid = error !== undefined;
  const messageId = `${id}-m`;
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
      describedBy: invalid || helper !== undefined ? messageId : undefined,
    }),
    edge: invalid ? gdErrorEdge(c.flag) : undefined,
    text: {
      label: gdText('fieldLabel', 'phone'),
      value: gdText('fieldValue', 'phone'),
      helper: gdText('fieldHelper', 'phone'),
      error: gdText('fieldError', 'phone'),
    },
  };
};
