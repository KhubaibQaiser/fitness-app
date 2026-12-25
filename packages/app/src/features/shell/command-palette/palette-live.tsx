'use client';

import { Text, View } from 'react-native';

const HIDDEN = {
  position: 'absolute',
  width: 1,
  height: 1,
  overflow: 'hidden',
  opacity: 0,
} as const;

export const PaletteLive = ({ words }: { words: string }) => (
  <View aria-live="polite" style={HIDDEN}>
    <Text>{words}</Text>
  </View>
);
