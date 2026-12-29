'use client';

import { GdIconSwapItem } from './components/gd-icon-swap-item/gd-icon-swap-item';
import type { GdIconSwapProps } from './gd-icon-swap-types';

/**
 * Shows one of several icons and crosses them in place when it changes: the leaving one turns and shrinks
 * away, the arriving one turns in from the other side (`gd-icon-swap-spec.ts`). Fill a sized parent with it.
 */
export const GdIconSwap = ({ icons, value, color }: GdIconSwapProps) => (
  <>
    {icons.map((name) => (
      <GdIconSwapItem key={name} name={name} active={name === value} color={color} />
    ))}
  </>
);
