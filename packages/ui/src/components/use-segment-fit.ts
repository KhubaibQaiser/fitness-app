import { useState } from 'react';
import { Platform, type LayoutChangeEvent } from 'react-native';
import { NATIVE_LIST_MIN_OPTIONS, segmentsFit } from './segment-fit';

/**
 * Measures the track and each label, and says whether the control shows as segments or as its list. The
 * track is measured in both forms, so a wider window brings the segments back; new labels drop the stored
 * widths, and `key` remounts the hidden labels so each one lays out again (N4).
 */
export const useSegmentFit = (labels: readonly string[]) => {
  const count = labels.length;
  const key = labels.join('\n');
  const [track, setTrack] = useState<number>();
  const [measured, setMeasured] = useState<{ key: string; widths: number[] }>({ key, widths: [] });
  const widths = measured.key === key ? measured.widths : [];
  // `widths` fills sparsely as each label lays out; filter skips the holes.
  const complete = widths.filter((w) => w > 0).length === count;
  const nativeList = Platform.OS !== 'web' && count >= NATIVE_LIST_MIN_OPTIONS;
  return {
    key,
    nativeList,
    asList: nativeList || (complete && !segmentsFit(widths, track)),
    onTrackLayout: (e: LayoutChangeEvent) => setTrack(e.nativeEvent.layout.width),
    onLabelLayout: (index: number) => (e: LayoutChangeEvent) => {
      const width = e.nativeEvent.layout.width;
      setMeasured((prev) => {
        const base = prev.key === key ? prev.widths : [];
        if (base === prev.widths && base[index] === width) return prev;
        const next = [...base];
        next[index] = width;
        return { key, widths: next };
      });
    },
  };
};
