'use client';

import { useWindowDimensions } from 'react-native';
import type { RollingNumberProps } from './types';
import { useHighlightWash } from './use-highlight-wash.native';
import { useRollingNumberState } from './use-rolling-number-state';

/** Native: the shared state plus the wash style and glyph metrics scaled for Dynamic Type. */
export const useRollingNumber = ({
  value,
  format = String,
  animate = true,
  fontSize = 16,
  lineHeight = Math.round(fontSize * 1.25),
  fontFamily,
  fontWeight,
  color,
}: RollingNumberProps) => {
  const state = useRollingNumberState(value, format, animate);
  const washStyle = useHighlightWash(state.text, state.wash);
  // Scaled by hand so the column height always matches the glyph at any text size.
  const { fontScale } = useWindowDimensions();
  const line = lineHeight * fontScale;
  const glyph = {
    fontSize: fontSize * fontScale,
    // In px: Tamagui reads a bare number as a multiple of the font size.
    lineHeight: `${line}px`,
    allowFontScaling: false,
    fontVariant: ['tabular-nums' as const],
    ...(fontFamily !== undefined ? { fontFamily } : null),
    ...(fontWeight !== undefined ? { fontWeight } : null),
    ...(color !== undefined ? { color } : null),
  };
  return { ...state, washStyle, line, glyph };
};
