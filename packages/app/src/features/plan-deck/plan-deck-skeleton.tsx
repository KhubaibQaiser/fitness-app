'use client';

import { View } from 'tamagui';

/**
 * The head's skeleton (design 6, Loading; shared 9.8): the blocks the loaded head draws, in its wrappers and at its
 * usual height (246 at 390, 214 at 1440), so the plan arriving moves nothing below it. Name and status, the day's
 * energy, the macro bar, the key and the line under it (two lines each on a phone, where they wrap). A live plan has
 * the PDF button there instead and differs by a few pixels, and the allergy line cannot be known while loading: both
 * are stated exceptions (design 6, O410).
 */
export const PlanDeckSkeletonHead = ({ n }: { n: number }) => (
  <View className="skel in hd" aria-hidden style={{ '--n': n } as never}>
    <View className="pl-h">
      <i className="sk-n" />
      <i className="sk-c" />
    </View>
    <View className="metric">
      <i className="sk-num" />
    </View>
    <View className="mbar">
      <i style={{ flexGrow: 1 }} />
    </View>
    <View className="sk-key">
      <i />
      <i />
    </View>
    <View className="pl-w">
      <i className="sk-act" />
    </View>
  </View>
);
