'use client';

import { useWindowDimensions, type TextStyle } from 'react-native';
import {
  GD_SEGMENTED,
  gdBreakpoint,
  gdSegmentLabelStyle,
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
    // The active label is 650 in every variant, the dock too (9.1).
    label: gdSegmentLabelStyle(spec.role, breakpoint, active) as unknown as TextStyle,
    count: gdText(spec.role, breakpoint),
  };
};
