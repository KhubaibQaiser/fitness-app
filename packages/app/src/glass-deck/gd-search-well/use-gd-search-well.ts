'use client';

import { useState } from 'react';
import { useWindowDimensions } from 'react-native';
import { GD_SEARCH } from '@gymos/ui';
import type { GdSearchWellProps } from '../gd-search-plate/gd-search-plate-types';
import { gdText } from '../gd-text';
import { useGdFormColors } from '../use-gd-form-colors';
import { useGdForwardedRef } from '../use-gd-forwarded-ref';

/**
 * What the search well draws from (9.17): the colours, focus, the clear button's and the key cap's visibility, and the
 * clear press, which empties the field and keeps the focus in it. The key cap is drawn from 1024 up, until the
 * field has focus or a value.
 */
export const useGdSearchWell = ({
  value,
  onChangeText,
  inputRef,
}: Pick<GdSearchWellProps, 'value' | 'onChangeText' | 'inputRef'>) => {
  const colors = useGdFormColors();
  const [focused, setFocused] = useState(false);
  const inner = useGdForwardedRef(inputRef, 'GdSearchWell');
  const desktop = useWindowDimensions().width >= GD_SEARCH.keyCap.minWidth;
  const hasValue = value !== '';
  return {
    ...colors,
    focused,
    onFocus: () => setFocused(true),
    onBlur: () => setFocused(false),
    inner,
    hasValue,
    desktop,
    keyCapShown: !focused && !hasValue,
    clear: () => {
      onChangeText('');
      inner.current?.focus();
    },
    text: gdText('fieldValue', 'phone'),
  };
};
