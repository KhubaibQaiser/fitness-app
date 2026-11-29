'use client';

import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { Text, YStack } from 'tamagui';
import { RollingColumn } from './rolling-column.native';
import { DIGIT_ROW_DIRECTION } from './rolling-number-columns';
import { duration as durations, highlight } from './tokens';
import type { RollingNumberProps } from './types';
import { useRollingNumber } from './use-rolling-number.native';

/** Native: one Reanimated column per digit; VoiceOver and TalkBack read only the final value. */
export const RollingNumber = (props: RollingNumberProps) => {
  const { text, columns, roll, washStyle, line, glyph } = useRollingNumber(props);
  const ms = durations[props.duration ?? 'fast'];

  return (
    <View accessible accessibilityRole="text" accessibilityLabel={text} style={styles.row}>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, washStyle]}>
        <YStack flex={1} borderRadius={4} backgroundColor={highlight.color} />
      </Animated.View>
      {columns.map((column) =>
        column.kind === 'static' ? (
          <Text key={column.key} {...glyph}>
            {column.char}
          </Text>
        ) : (
          <RollingColumn
            key={column.key}
            digit={column.digit}
            lineHeight={line}
            roll={roll}
            ms={ms}
            glyph={glyph}
          />
        ),
      )}
    </View>
  );
};

// Digits read left to right in every locale, so "128" stays "128" when I18nManager.isRTL.
const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignSelf: 'flex-start', direction: DIGIT_ROW_DIRECTION },
});
