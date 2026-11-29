'use client';

import type { RollingNumberProps } from './types';
import { useRollingNumberState } from './use-rolling-number-state';

/** Web: the shared state plus the glyph style. The browser scales text, so metrics stay as given. */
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
  const glyph = {
    fontSize,
    // In px: Tamagui writes a bare number as a unitless CSS line-height, a multiple of the font size.
    lineHeight: `${lineHeight}px`,
    fontVariant: ['tabular-nums' as const],
    ...(fontFamily !== undefined ? { fontFamily } : null),
    ...(fontWeight !== undefined ? { fontWeight } : null),
    ...(color !== undefined ? { color } : null),
  };
  return { ...state, line: lineHeight, glyph };
};
