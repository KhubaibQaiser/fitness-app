'use client';

import type { ViewStyle } from 'react-native';
import { View } from 'tamagui';

/**
 * The head's skeleton (design 6, Loading; shared 9.8): the blocks the loaded head draws, in its wrappers and at its
 * usual height (246 at 390, 214 at 1440), a draft's, so a draft arriving moves nothing below it. Name and status, the
 * day's energy, the macro bar, the key and the line under it (two lines each on a phone, where they wrap). A live plan
 * has no line (v5 17.3), so its meals move up on arrival (64 at 390, 40 at 1440), and the allergy line cannot be known
 * while loading: both are stated exceptions (design 6, O410; 17.10, open point 46 ruled O416).
 */
export const PlanDeckSkeletonHead = ({ n }: { n: number }) => {
  const style: ViewStyle & { '--n': number } = { '--n': n };
  return (
    <View className="skel in hd" aria-hidden style={style}>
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
};
