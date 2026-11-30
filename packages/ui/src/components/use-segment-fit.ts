import { useState } from 'react';
import { Platform, type LayoutChangeEvent } from 'react-native';
import { NATIVE_LIST_MIN_OPTIONS, segmentsFit } from './segment-fit';

/** Measures the track and each label, and says whether the control shows as segments or as its list. */
export const useSegmentFit = (count: number) => {
  const [track, setTrack] = useState<number>();
  const [labels, setLabels] = useState<number[]>([]);
  // `labels` fills sparsely as each label lays out; filter skips the holes.
  const measured = labels.filter((w) => w > 0).length === count;
  const nativeList = Platform.OS !== 'web' && count >= NATIVE_LIST_MIN_OPTIONS;
  return {
    asList: nativeList || (measured && !segmentsFit(labels, track)),
    onTrackLayout: (e: LayoutChangeEvent) => setTrack(e.nativeEvent.layout.width),
    onLabelLayout: (index: number) => (e: LayoutChangeEvent) => {
      const width = e.nativeEvent.layout.width;
      setLabels((prev) => {
        if (prev[index] === width) return prev;
        const next = [...prev];
        next[index] = width;
        return next;
      });
    },
  };
};
