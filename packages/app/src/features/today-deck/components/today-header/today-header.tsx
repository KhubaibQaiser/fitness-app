'use client';

import { Text, View } from 'react-native';
import { GD_SHELL, type GdBreakpoint, type GlassDeckColors } from '@gymos/ui';
import { gdText } from '../../../../glass-deck/gd-text';
import { ERROR_COPY } from '../../today-deck-copy';

export type TodayHeaderProps = {
  bp: GdBreakpoint;
  c: GlassDeckColors;
  offline: boolean;
  date: string;
};

/**
 * The title (design.md 3.1): "Today" and the date under it on both layouts (O254). From 1024 it is the
 * shell's page header (shared 9.33): 48/52 over 16/24 in a 76 px block, from its top. On the phone the
 * offline line sits beside it when the screen shows its last answer (4.7); desktop places its own (2.5).
 */
export const TodayHeader = ({ bp, c, offline, date }: TodayHeaderProps) => {
  const phone = bp === 'phone';
  return (
    <View
      testID="today-block-header"
      style={{
        flexShrink: 1,
        minWidth: 0,
        minHeight: phone ? 56 : GD_SHELL.headerHeight,
        paddingStart: phone ? 16 : 0,
        // The title over the date, one block (today.html `.ttl`), so no gap between them.
        flexDirection: phone ? 'row' : 'column',
        alignItems: phone ? 'center' : 'flex-start',
        justifyContent: 'flex-start',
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
      {offline && phone ? (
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
