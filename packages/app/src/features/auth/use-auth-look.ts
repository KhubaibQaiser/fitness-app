'use client';

import { useWindowDimensions } from 'react-native';
import { gdBreakpoint, GLASS_DECK_COLORS, useGlassDeckMode, useReducedMotion } from '@gymos/ui';
import { authType } from './auth-spec';

/** What auth's own parts draw from: the mode's colours, the width's type, and the motion setting. */
export const useAuthLook = () => {
  const mode = useGlassDeckMode();
  const { width, height } = useWindowDimensions();
  const breakpoint = gdBreakpoint(width);
  return {
    mode,
    c: GLASS_DECK_COLORS[mode],
    breakpoint,
    type: authType(breakpoint),
    reduced: useReducedMotion(),
    height,
  };
};
