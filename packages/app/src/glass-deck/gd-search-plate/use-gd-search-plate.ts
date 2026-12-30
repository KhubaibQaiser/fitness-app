'use client';

import { useWindowDimensions } from 'react-native';
import {
  gdChipSizing,
  gdPlateShadowWith,
  gdRingFigureText,
  useGdColors,
  useReducedMotion,
} from '@gymos/ui';
import type { GdSegmentedItem } from '../gd-segmented/gd-segmented-types';
import type { GdSearchChip } from './gd-search-plate-types';

/**
 * The chips of the search plate as a segmented control's items, sized for the window (9.17). A count past 999
 * reads "1.2k" (5.2) and carries the exact number as its accessible name. `shadow` is the plate's drop shadow,
 * which fades in when it pins. A chip with a count of 0 is `dim`, unless it is the chosen one or the counts are not real yet (`busy`).
 */
export const useGdSearchPlate = (
  chips: readonly GdSearchChip[],
  pinned: boolean,
  chip: string,
  busy: boolean,
) => {
  const sizing = gdChipSizing(useWindowDimensions().width);
  const items: GdSegmentedItem[] = chips.map(({ id, label, count }) => ({
    id,
    label,
    count: gdRingFigureText(count),
    ...(count === 0 && id !== chip && !busy ? { dim: true } : {}),
    ...(count > 999 ? { name: `${label}, ${count}` } : {}),
  }));
  const shadow = gdPlateShadowWith(useGdColors().shadow, pinned, useReducedMotion());
  return { sizing, items, shadow };
};
