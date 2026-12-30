'use client';

import { Text, View } from 'react-native';
import { GD_UNDERLINE, gdTextProps, gdTextStyle, useGdColors } from '@gymos/ui';
import { GdPressable } from '../../../glass-deck/gd-pressable/gd-pressable';
import { PALETTE_LOOK } from './palette-look';

const { message, retry } = PALETTE_LOOK;

export const PaletteMessage = ({ words, onRetry }: { words: string; onRetry?: () => void }) => {
  const { ink } = useGdColors();
  const action = gdTextProps(gdTextStyle('kindLabel', 'desktop'), ink);
  return (
    <View
      {...(onRetry === undefined ? {} : { role: 'alert' })}
      style={{
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'center',
        padding: message.padding,
      }}
    >
      <Text {...gdTextProps(gdTextStyle('emptyNoteLine', 'desktop'), ink)}>{words}</Text>
      {onRetry === undefined ? null : (
        <GdPressable
          role="button"
          onPress={onRetry}
          style={{ marginStart: retry.marginStart }}
          contentStyle={{
            justifyContent: 'center',
            minHeight: retry.minHeight,
            paddingHorizontal: retry.padX,
            borderRadius: retry.radius,
          }}
        >
          <Text {...action} style={[action.style, GD_UNDERLINE]}>
            Try again
          </Text>
        </GdPressable>
      )}
    </View>
  );
};
