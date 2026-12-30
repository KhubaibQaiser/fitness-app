'use client';

import { View } from 'tamagui';
import { GdSkeletonBlock } from '../../../glass-deck/gd-skeleton-block/gd-skeleton-block';
import { PALETTE_LOOK } from './palette-look';

const { row, waiting } = PALETTE_LOOK;

export const PaletteWaiting = () => (
  <View role="status" aria-label="Searching clients" className="gd-palette-wait">
    {Array.from({ length: waiting.rows }, (_, i) => (
      <View
        key={i}
        flexDirection="row"
        alignItems="center"
        style={{ height: row.height, gap: row.gap, paddingHorizontal: row.padStart }}
      >
        <GdSkeletonBlock width={row.mark} height={row.mark} round />
        <GdSkeletonBlock width={waiting.barWidth} height={waiting.barHeight} />
      </View>
    ))}
  </View>
);
