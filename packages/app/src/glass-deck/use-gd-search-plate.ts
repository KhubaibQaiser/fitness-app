'use client';

import { useWindowDimensions } from 'react-native';
import { gdChipSizing, gdRingFigureText } from '@gymos/ui';
import type { GdSearchChip } from './gd-search-plate-types';
import type { GdSegmentedItem } from './gd-segmented-types';

/**
 * The chips of the search plate as a segmented control's items, sized for the window (9.17). A count past 999
 * reads "1.2k" (5.2) and carries the exact number as its accessible name.
 */
export const useGdSearchPlate = (chips: readonly GdSearchChip[]) => {
  const sizing = gdChipSizing(useWindowDimensions().width);
  const items: GdSegmentedItem[] = chips.map(({ id, label, count }) => ({
    id,
    label,
    count: gdRingFigureText(count),
    ...(count > 999 ? { name: `${label}, ${count}` } : {}),
  }));
  return { sizing, items };
};
