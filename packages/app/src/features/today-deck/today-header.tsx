'use client';

import { Text, View } from 'react-native';
import type { GdBreakpoint, GlassDeckColors } from '@gymos/ui';
import { gdText } from '../../glass-deck/gd-text';
import { ERROR_COPY } from './today-deck-copy';

export type TodayHeaderProps = {
  bp: GdBreakpoint;
  c: GlassDeckColors;
  offline: boolean;
  date: string;
};

/**
 * The title (design.md 3.1): "Today", the date under it on both layouts (O254), and the offline line when the
 * screen shows its last answer (4.7).
 */
export const TodayHeader = ({ bp, c, offline, date }: TodayHeaderProps) => {
  const phone = bp === 'phone';
  return (
    <View
      style={{
        flexShrink: 1,
        minWidth: 0,
        minHeight: 56,
        paddingStart: phone ? 16 : 0,
        // The title over the date, one block (today.html `.ttl`), so no gap between them.
        flexDirection: phone ? 'row' : 'column',
        alignItems: phone ? 'center' : 'flex-start',
        justifyContent: phone ? 'flex-start' : 'center',
        gap: phone ? 12 : 0,
      }}
    >
      <View style={{ flexShrink: 1, minWidth: 0 }}>
        <Text
          role="heading"
          aria-level={1}
          style={[gdText('screenTitle', bp), { color: c.inkSky }]}
        >
          Today
        </Text>
        <Text style={[gdText('date', bp), { color: c.inkSky }]} numberOfLines={1}>
          {date}
        </Text>
      </View>
      {offline ? (
        // flexShrink: in a native row text overflows its box unless it may shrink, and the ellipsis never shows.
        <Text
          role="status"
          style={[gdText('caption', bp), { color: c.inkSky, flexShrink: 1 }]}
          numberOfLines={1}
        >
          {ERROR_COPY.offline}
        </Text>
      ) : null}
    </View>
  );
};
