'use client';

import type { ViewStyle } from 'react-native';
import { gdWellShadowWith, useGdColors } from '@gymos/ui';

/** What the order button draws from (design.md 5.3): the well's fill and inset shadow, and the ink, all theme variables. */
export const useClientsOrderButton = () => {
  const c = useGdColors();
  const well = { backgroundColor: c.well, boxShadow: gdWellShadowWith(c) } as ViewStyle;
  return { ink: c.ink, well };
};
