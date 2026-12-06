'use client';

import { Text, View, type TextStyle } from 'react-native';
import { GdIcon, type GdIconName } from '@gymos/ui';

/** A well's heading (design.md 3.7): 14 px icon, gap 6, 12/16 500 `ink-2`, 4 above the content. */
export const TodayWellHeading = ({
  icon,
  label,
  color,
  text,
}: {
  icon: GdIconName;
  label: string;
  color: string;
  text: TextStyle;
}) => (
  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 }}>
    <GdIcon name={icon} use="wellHeading" color={color} />
    <Text style={[text, { color }]}>{label}</Text>
  </View>
);
