'use client';

import { useEffect } from 'react';
import type { ViewStyle } from 'react-native';
import {
  GD_SIDE_EASE,
  gdSidebarTogglePlace,
  GLASS_DECK_COLORS,
  useGlassDeckMode,
  useReducedMotion,
} from '@gymos/ui';
import { isGdSidebarToggleKey } from './gd-sidebar-key';
import { useGdSidebarCompact } from './use-gd-sidebar-compact';

/**
 * The toggle's state, its place in the sidebar's top row (following the width move), its ink, and the "["
 * key. It is mounted only where the sidebar is drawn, so the key is bound only there.
 */
export const useGdSidebarToggle = () => {
  const { compact, moved, toggle, name, expanded, tip } = useGdSidebarCompact();
  const ink = GLASS_DECK_COLORS[useGlassDeckMode()].ink;
  const reduced = useReducedMotion();
  const { start, top } = gdSidebarTogglePlace(compact);
  const place = {
    position: 'absolute',
    zIndex: 22,
    top,
    start,
    ...(reduced || !moved ? {} : { transition: `inset-inline-start ${GD_SIDE_EASE}` }),
  } as unknown as ViewStyle;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!isGdSidebarToggleKey(e)) return;
      e.preventDefault();
      toggle();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  });
  return { compact, toggle, name, expanded, tip, ink, place, motion: moved && !reduced };
};
