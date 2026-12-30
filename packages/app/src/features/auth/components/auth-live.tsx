'use client';

import { Text, View, type ViewStyle } from 'react-native';

/** Out of sight, still read: the doc's `.sr` (1 px, clipped). */
const HIDDEN: ViewStyle & { clipPath: string } = {
  position: 'absolute',
  width: 1,
  height: 1,
  overflow: 'hidden',
  clipPath: 'inset(50%)',
};

type Said = { text: string; n: number };

/**
 * The two spoken regions (auth design.md section 9): a polite one for progress and an alert for field errors
 * and notices. Each line is keyed by its count, so the same words said twice are spoken twice.
 */
export const AuthLive = ({ live, alert }: { live: Said; alert: Said }) => (
  <>
    <View style={HIDDEN} aria-live="polite">
      <Text key={live.n}>{live.text}</Text>
    </View>
    <View style={HIDDEN} role="alert">
      <Text key={alert.n}>{alert.text}</Text>
    </View>
  </>
);
