'use client';

import { View } from 'react-native';
import { webStyle } from '../../today-motion-style';

/** The earlier notes' timeline (design.md 3.7): a 1 px `rule` line fading out over its last 30%. */
export const TodayNotesLine = ({ color }: { color: string }) => (
  <View
    style={[
      { position: 'absolute', start: 3, top: 12, bottom: 0, width: 1 },
      webStyle({ backgroundImage: `linear-gradient(${color} 70%, transparent)` }),
    ]}
  />
);
