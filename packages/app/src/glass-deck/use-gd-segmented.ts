'use client';

import { useCallback, useEffect, useState } from 'react';
import type { LayoutChangeEvent } from 'react-native';
import { activeKey, isRtl, thumbPlace, type ThumbBox } from '@gymos/ui';

/**
 * Measures a segmented control and places its thumb (9.1). `onTrackLayout` and `onItemLayout(key)` go on the
 * track and each button. `jump` is true until the first place is known and for a frame after each resize,
 * so the thumb is set without a transition and the transitions return on the next frame.
 */
export const useGdSegmented = (keys: readonly string[], value: string | null) => {
  const [boxes, setBoxes] = useState<Record<string, ThumbBox>>({});
  const [trackWidth, setTrackWidth] = useState(0);
  const [settled, setSettled] = useState(false);
  const active = activeKey(keys, value);
  const box = active === null ? null : (boxes[active] ?? null);
  const measured = box !== null && trackWidth > 0;
  useEffect(() => {
    if (!measured || settled) return undefined;
    const frame = requestAnimationFrame(() => setSettled(true));
    return () => cancelAnimationFrame(frame);
  }, [measured, settled]);
  const onTrackLayout = useCallback((e: LayoutChangeEvent) => {
    setTrackWidth(e.nativeEvent.layout.width);
    setSettled(false);
  }, []);
  const onItemLayout = useCallback(
    (key: string) => (e: LayoutChangeEvent) => {
      const { x, y, width, height } = e.nativeEvent.layout;
      setBoxes((all) => ({ ...all, [key]: { x, y, width, height } }));
    },
    [],
  );
  return {
    place: thumbPlace(measured ? box : null, trackWidth, isRtl()),
    jump: !settled,
    onTrackLayout,
    onItemLayout,
  };
};
