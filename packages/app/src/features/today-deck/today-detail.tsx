'use client';

import { View } from 'react-native';
import { GlassDeckSurface } from '@gymos/platform';
import type { GdBreakpoint } from '@gymos/ui';
import type { DeckClient } from './today-deck-data';
import { tr } from './today-motion-style';
import { TodayWells } from './today-wells';

export type TodayDetailProps = {
  client: DeckClient | null;
  loading: boolean;
  bp: GdBreakpoint;
  reduced: boolean;
};

/**
 * Desktop: the top client's earlier weigh-ins, notes and plan beside the stack (design.md 3.9), the same
 * wells as the card's back, and only what the front does not say (no name). The content swaps on a 120 ms fade when the top card changes.
 */
export const TodayDetail = ({ client, loading, bp, reduced }: TodayDetailProps) => (
  <View role="complementary" aria-label="Client detail" style={{ marginTop: 12, flexShrink: 1 }}>
    <GlassDeckSurface
      depth="mid"
      radius={28}
      style={{ padding: 12, minHeight: loading ? 336 : undefined }}
    >
      <View key={client?.id ?? 'none'} style={[{ gap: 12 }, tr('fade', reduced)]}>
        {client === null ? null : <TodayWells client={client} bp={bp} back={false} />}
      </View>
    </GlassDeckSurface>
  </View>
);
