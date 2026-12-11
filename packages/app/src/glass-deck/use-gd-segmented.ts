'use client';

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentRef,
} from 'react';
import type { LayoutChangeEvent, View } from 'react-native';
import { activeKey, isRtl, thumbPlace, useGlassDeckMode, type ThumbBox } from '@gymos/ui';
import { gdSegmentBoxes, sameBoxes } from './gd-thumb-measure';

/**
 * Measures a segmented control and places its thumb (9.1). `onTrackLayout` and `onItemLayout(key)` go on the
 * track and each button; `track` is the track's ref. On web the boxes are also read from the DOM before each
 * paint, so the thumb is on the current item on the control's first frame and on the first frame of a new
 * layout. `jump` is true until the first place is known and for a frame after each resize or new layout, so
 * the thumb is set without a transition and the transitions return on the next frame.
 */
export const useGdSegmented = (keys: readonly string[], value: string | null) => {
  const [boxes, setBoxes] = useState<Record<string, ThumbBox>>({});
  const [trackWidth, setTrackWidth] = useState(0);
  const [settled, setSettled] = useState(false);
  const track = useRef<ComponentRef<typeof View>>(null);
  // Every commit, before the paint: a change of layout that is not a change of this hook's inputs (the
  // variant, the window) is still caught. State is set only when a box moved.
  useLayoutEffect(() => {
    const read = gdSegmentBoxes(track.current, keys);
    if (read === null) return;
    if (read.width === trackWidth && sameBoxes(boxes, read.boxes)) return;
    setTrackWidth(read.width);
    setBoxes(read.boxes);
    setSettled(false);
  });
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
  const mode = useGlassDeckMode();
  return {
    mode,
    place: thumbPlace(measured ? box : null, trackWidth, isRtl()),
    jump: !settled,
    track,
    onTrackLayout,
    onItemLayout,
  };
};
