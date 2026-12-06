'use client';

import { useWindowDimensions } from 'react-native';
import {
  GD_SEGMENTED,
  gdBreakpoint,
  GLASS_DECK_COLORS,
  useGlassDeckMode,
  type GdSegmentedVariant,
} from '@gymos/ui';
import { gdText } from './gd-text';

/** What one segmented button draws from: its spec (9.1), the label and count text styles, and the ink. */
export const useGdSegment = (variant: GdSegmentedVariant, active: boolean, hover: boolean) => {
  const spec = GD_SEGMENTED[variant];
  const c = GLASS_DECK_COLORS[useGlassDeckMode()];
  const breakpoint = gdBreakpoint(useWindowDimensions().width);
  return {
    spec,
    // Active or hovered (pointer devices): `ink`; else `ink-2`.
    color: active || hover ? c.ink : c.ink2,
    countColor: c.ink2,
    label: gdText(spec.role, breakpoint, active),
    count: gdText(spec.role, breakpoint),
  };
};
