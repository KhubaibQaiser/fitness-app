'use client';

import { useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from '@gymos/platform';
import { gdDockEntranceFrom, gdDockPlace, type GdSegmentedVariant } from '@gymos/ui';

/** The dock's place from the window and the safe area (9.3), the segmented variant it takes and where it enters from. */
export const useGdDock = () => {
  const place = gdDockPlace(useWindowDimensions().width, useSafeAreaInsets().bottom);
  const variant: GdSegmentedVariant = place.layout === 'phone' ? 'dockPhone' : 'dockDesktop';
  return { place, variant, from: gdDockEntranceFrom(place.layout) };
};
