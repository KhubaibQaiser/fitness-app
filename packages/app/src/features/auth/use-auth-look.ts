'use client';

import { useWindowDimensions } from 'react-native';
import { gdBreakpoint, useGdColors, useReducedMotion } from '@gymos/ui';
import { authType } from './auth-spec';

/** What auth's own parts draw from: the colours (web `var(--gd-…)`, native real values), the width's type, and the motion setting. */
export const useAuthLook = () => {
  const { width, height } = useWindowDimensions();
  const breakpoint = gdBreakpoint(width);
  return {
    c: useGdColors(),
    breakpoint,
    type: authType(breakpoint),
    reduced: useReducedMotion(),
    height,
  };
};
