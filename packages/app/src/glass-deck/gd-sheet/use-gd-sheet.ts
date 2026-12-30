'use client';

import { useId } from 'react';
import { useWindowDimensions } from 'react-native';
import {
  gdSheetLayout,
  gdSheetMotion,
  gdSheetWaits,
  isRtl,
  useGdColors,
  useReducedMotion,
} from '@gymos/ui';
import { gdText } from '../gd-text';
import type { GdSheetProps } from './gd-sheet-types';
import { useGdSheetPresence } from './use-gd-sheet-presence';

/**
 * What the sheet draws from (9.6): its layout for the window, the colours, the motion of this change (in or out,
 * reduced or not) and whether it is mounted and shown yet.
 */
export const useGdSheet = ({ open, dimmed = false }: Pick<GdSheetProps, 'open' | 'dimmed'>) => {
  const reduced = useReducedMotion();
  const layout = gdSheetLayout(useWindowDimensions().width);
  const out = gdSheetMotion(false, reduced);
  const presence = useGdSheetPresence(open, Math.max(out.transformMs, out.opacityMs));
  const id = useId();
  return {
    ...presence,
    scrimShown: presence.shown || (open && dimmed),
    layout,
    reduced,
    waits: gdSheetWaits(layout, isRtl()),
    motion: gdSheetMotion(presence.shown, reduced),
    c: useGdColors(),
    titleId: `${id}-t`,
    hintId: `${id}-h`,
    text: { title: gdText('sheetTitle', 'phone'), hint: gdText('caption', 'phone') },
  };
};
