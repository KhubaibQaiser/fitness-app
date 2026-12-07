'use client';

import { useState } from 'react';
import { GD_FORM, gdCodeDigits } from '@gymos/ui';
import type { GdCodeCellsProps } from './gd-code-cells-types';
import { useGdCodeDigits } from './use-gd-code-digits';
import { useGdField } from './use-gd-field';

/**
 * What the code cells draw from (9.13): the field's colours, focus and accessibility attributes (always
 * required), the six cells with their arrival delays, and the input rule applied to every change.
 */
export const useGdCodeCells = ({
  id,
  value,
  onChangeText,
  helper,
  error,
}: Pick<GdCodeCellsProps, 'id' | 'value' | 'onChangeText' | 'helper' | 'error'>) => {
  const f = useGdField({ id, required: true, helper, error });
  const digits = useGdCodeDigits(value);
  const [ready, setReady] = useState(false);
  return {
    f,
    ...digits,
    // The first value shows with no arrival; only digits that land after the input has been used play.
    arrive: ready && digits.changed,
    onChangeText: (raw: string) => {
      setReady(true);
      onChangeText(gdCodeDigits(raw));
    },
    // The caret stays at the end (on focus, click and key up): a controlled selection does it on every render.
    selection: { start: value.length, end: value.length },
    inputFontSize: GD_FORM.cells.inputFontSize,
  };
};
