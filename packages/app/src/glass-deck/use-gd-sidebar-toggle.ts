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

/**
 * The target is 32 px (the 28 px disc plus 2 each side), so in compact (edge at 80) it ends at 96, where the
 * content starts, and never covers it. Its centre is 78 from the top, below the brand row, on the edge.
 */
export const GD_SIDEBAR_TOGGLE_TARGET = 32;
const TARGET_TOP = 62;
const HALF_TARGET = GD_SIDEBAR_TOGGLE_TARGET / 2;

/** The toggle's state, its place on the sidebar's right edge (following the width move) and its ink. */
export const useGdSidebarToggle = () => {
  const { compact, moved, toggle, name, expanded } = useGdSidebarCompact();
  const ink = GLASS_DECK_COLORS[useGlassDeckMode()].ink;
  const reduced = useReducedMotion();
  const { inset, width, compactWidth } = GD_DOCK.sidebar;
  const place = {
    position: 'absolute',
    zIndex: 22,
    top: TARGET_TOP,
    start: inset + (compact ? compactWidth : width) - HALF_TARGET,
    ...(reduced || !moved ? {} : { transition: `inset-inline-start ${GD_SIDE_EASE}` }),
  } as unknown as ViewStyle;
  return { compact, toggle, name, expanded, ink, place };
};
