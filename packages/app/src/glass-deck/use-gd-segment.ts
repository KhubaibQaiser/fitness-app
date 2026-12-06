'use client';

import { useWindowDimensions } from 'react-native';
import {
  GD_SEGMENTED,
  GD_TYPE_ROLES,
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
    // A role with no alt weight (the dock label, 500 in shared design.md 5) keeps its weight when active.
    label: gdText(spec.role, breakpoint, active && 'weightAlt' in GD_TYPE_ROLES[spec.role]),
    count: gdText(spec.role, breakpoint),
  };
};
