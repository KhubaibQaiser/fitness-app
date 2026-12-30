import { useState } from 'react';
import type { LayoutChangeEvent } from 'react-native';

/** O66: the layout comes from the list's own width, so a tablet split view's list gets the phone row. */
export const QUEUE_ROW_WIDE_PX = 560;

/**
 * Whether a queue row draws its wide form, from the width its own layout reports, and whether it draws the
 * focus ring: web, while its name link has keyboard focus (Today's `.qrow.is-focus`).
 */
export const useQueueRowLayout = () => {
  const [wide, setWide] = useState(false);
  const [ringed, setRinged] = useState(false);
  const onLayout = (e: LayoutChangeEvent) =>
    setWide(e.nativeEvent.layout.width >= QUEUE_ROW_WIDE_PX);
  /** For the name link. A pointer focus doesn't match `:focus-visible`, so it draws no ring. */
  const ringHandlers = {
    onFocus: (e: { currentTarget: Pick<Element, 'matches'> }) =>
      setRinged(e.currentTarget.matches(':focus-visible')),
    onBlur: () => setRinged(false),
  };
  return { wide, onLayout, ringed, ringHandlers };
};
