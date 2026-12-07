'use client';

import type { ReactNode } from 'react';
import { View } from 'react-native';

/**
 * The turn button's seat: a box laid exactly over a card side's 36 px strip (inset as the strip is: 0 on the
 * front, 12 on the back), so the button sits where it did inside the strip while the memoised front and back
 * never take it as a prop. Touches pass through to the strip except on the button.
 */
export const TodayTurnSeat = ({ inset, children }: { inset: number; children: ReactNode }) => (
  <View
    pointerEvents="box-none"
    style={{ position: 'absolute', top: 0, height: 36, start: inset, end: inset }}
  >
    {children}
  </View>
);
