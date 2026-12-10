'use client';

import { useState } from 'react';
import type { LayoutChangeEvent, NativeScrollEvent, NativeSyntheticEvent } from 'react-native';
import { gdListWindow, gdRowHeight, type GdListLayout } from '@gymos/ui';

/** The window moves in steps of this many rows: a scroll re-renders the list once per step, not per frame. */
const STEP_ROWS = 3;

/**
 * A scrolled list tray that draws only the rows in view (O227), for web and native alike: put `onScroll` and
 * `onLayout` on the tray's `ScrollView` and draw rows `start` to `end`. `viewportHeight` stands in until the
 * scroll view has measured itself.
 */
export const useGdListWindow = (count: number, layout: GdListLayout, viewportHeight: number) => {
  const h = gdRowHeight(layout);
  // Both bail out of a render when unchanged, so scroll events inside one step cost nothing.
  const [step, setStep] = useState(0);
  const [height, setHeight] = useState<number | null>(null);
  const { start, end } = gdListWindow(
    count,
    layout,
    step * STEP_ROWS * h,
    height ?? viewportHeight,
  );
  const moveTo = (y: number) => setStep(Math.floor(Math.max(0, y) / (h * STEP_ROWS)));
  return {
    start,
    end,
    onScroll: (e: NativeSyntheticEvent<NativeScrollEvent>) => moveTo(e.nativeEvent.contentOffset.y),
    /** For a scroll the code makes (a scrubber jump): the window moves in the same render, so the rows at the new place are drawn at once; the web's scroll event can come a frame or a throttle late. */
    moveTo,
    onLayout: (e: LayoutChangeEvent) => setHeight(e.nativeEvent.layout.height),
  };
};
