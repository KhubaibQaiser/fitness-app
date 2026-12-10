'use client';

import { useWindowDimensions, type TextStyle } from 'react-native';
import {
  gdBreakpoint,
  gdButtonLook,
  gdFontFace,
  GLASS_DECK_COLORS,
  useGlassDeckMode,
  useReducedMotion,
  type GdButtonKind,
} from '@gymos/ui';
import { gdText } from './gd-text';

/** What a button draws from: its look (9.2), the colours of the current mode, its text style and the motion setting. */
export const useGdButton = (kind: GdButtonKind, todayRow: boolean) => {
  const mode = useGlassDeckMode();
  const c = GLASS_DECK_COLORS[mode];
  const breakpoint = gdBreakpoint(useWindowDimensions().width);
  // The Today row's smaller size exists on the phone only.
  const look = gdButtonLook(kind, todayRow && breakpoint === 'phone');
  const color = look.ground === 'lens' ? c.onLens : c.ink;
  return {
    look,
    lens: c.lens,
    color,
    text:
      look.type === undefined
        ? gdText(look.role, breakpoint, look.heavy)
        : ({
            ...gdFontFace('ui', 500),
            fontSize: look.type.size,
            lineHeight: look.type.line,
          } as unknown as TextStyle),
    reduced: useReducedMotion(),
    mode,
  };
};
