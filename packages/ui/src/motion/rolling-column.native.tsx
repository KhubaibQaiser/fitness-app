'use client';

import type { ComponentProps } from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';
import { Text } from 'tamagui';
import { DIGITS } from './rolling-number-columns';
import { useRollingColumn } from './use-rolling-column.native';

type RollingColumnProps = {
  digit: number;
  lineHeight: number;
  roll: boolean;
  ms: number;
  glyph: ComponentProps<typeof Text>;
};

/** One 0–9 stack. The offset is a shared value, so the roll runs on the UI thread and retargets. */
export const RollingColumn = ({ digit, lineHeight, roll, ms, glyph }: RollingColumnProps) => {
  const style = useRollingColumn(digit, lineHeight, roll, ms);
  return (
    <View style={{ height: lineHeight, overflow: 'hidden' }}>
      <Animated.View style={style}>
        {DIGITS.map((value) => (
          <Text key={value} {...glyph}>
            {value}
          </Text>
        ))}
      </Animated.View>
    </View>
  );
};
