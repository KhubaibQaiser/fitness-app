import { useState } from 'react';
import type { LayoutChangeEvent } from 'react-native';

/** O66: the layout comes from the list's own width, so a tablet split view's list gets the phone row. */
export const QUEUE_ROW_WIDE_PX = 560;

/** Whether a queue row draws its wide form, from the width its own layout reports. */
export const useQueueRowLayout = () => {
  const [wide, setWide] = useState(false);
  const onLayout = (e: LayoutChangeEvent) =>
    setWide(e.nativeEvent.layout.width >= QUEUE_ROW_WIDE_PX);
  return { wide, onLayout };
};
