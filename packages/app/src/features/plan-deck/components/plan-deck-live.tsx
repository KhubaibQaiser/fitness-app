'use client';

import { Text, View } from 'tamagui';

export const PlanDeckLive = ({ say }: { say: { text: string; n: number } }) => (
  <View aria-live="polite" className="sr">
    <Text key={say.n}>{say.text}</Text>
  </View>
);
