'use client';

import { View } from 'tamagui';

const HEAD = [
  { width: '40%', height: 24, marginTop: 16 },
  { width: '56%', height: 48, marginTop: 16 },
  { height: 8, marginTop: 16 },
  { width: '80%', height: 20, marginTop: 10 },
] as const;

/** The head's skeleton blocks (design 6, Loading; shared 9.8), where the head will sit. */
export const PlanDeckSkeletonHead = ({ n }: { n: number }) => (
  <View className="skel in hd" aria-hidden style={{ '--n': n } as never}>
    {HEAD.map((s, i) => (
      <i key={i} style={s} />
    ))}
  </View>
);
