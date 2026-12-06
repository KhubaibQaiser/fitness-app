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
 * The title (design.md 3.1): "Today", the date beside it on desktop, and the offline line when the screen
 * shows its last answer (4.7).
 */
export const TodayHeader = ({ bp, c, offline, date }: TodayHeaderProps) => {
  const phone = bp === 'phone';
  return (
    <View
      style={{
        flexShrink: 1,
        minWidth: 0,
        minHeight: phone ? 56 : undefined,
        paddingStart: phone ? 16 : 0,
        flexDirection: bp === 'compact' ? 'column' : 'row',
        alignItems: bp === 'compact' ? 'flex-start' : 'center',
        justifyContent: phone ? 'flex-start' : 'space-between',
        gap: phone ? 12 : 8,
      }}
    >
      <Text role="heading" aria-level={1} style={[gdText('screenTitle', bp), { color: c.inkSky }]}>
        Today
      </Text>
      {phone ? null : <Text style={[gdText('date', bp), { color: c.inkSky }]}>{date}</Text>}
      {offline ? (
        <Text role="status" style={[gdText('caption', bp), { color: c.inkSky }]} numberOfLines={1}>
          {ERROR_COPY.offline}
        </Text>
      ) : null}
    </View>
  );
};
