'use client';

import type { ViewStyle } from 'react-native';
import {
  GD_DOCK,
  GD_SIDE_EASE,
  GLASS_DECK_COLORS,
  useGlassDeckMode,
  useReducedMotion,
} from '@gymos/ui';
import { useGdSidebarCompact } from './use-gd-sidebar-compact';

/** The 44 px target sits 56 from the top, below the brand row; half of it overlaps the edge. */
const TARGET_TOP = 56;
const HALF_TARGET = 22;

/** The toggle's state, its place on the sidebar's right edge (following the width move) and its ink. */
export const useGdSidebarToggle = () => {
  const { compact, toggle, name, expanded } = useGdSidebarCompact();
  const ink = GLASS_DECK_COLORS[useGlassDeckMode()].ink;
  const reduced = useReducedMotion();
  const { inset, width, compactWidth } = GD_DOCK.sidebar;
  const place = {
    position: 'absolute',
    zIndex: 22,
    top: TARGET_TOP,
    start: inset + (compact ? compactWidth : width) - HALF_TARGET,
    ...(reduced ? {} : { transition: `inset-inline-start ${GD_SIDE_EASE}` }),
  } as unknown as ViewStyle;
  return { compact, toggle, name, expanded, ink, place };
};
