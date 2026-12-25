'use client';

import type { ViewStyle } from 'react-native';
import { View } from 'react-native';
import { gdSpringCurve, gdSpringEasing } from '@gymos/ui';
import { GdOfflinePill } from './gd-offline-pill';

const web = (css: Record<string, string | number>): ViewStyle => css;

export const GdOfflineFold = ({
  offline,
  words,
  gap,
  reduced,
  onHeight,
}: {
  offline: boolean;
  words: string;
  gap: number;
  reduced: boolean;
  onHeight: (height: number) => void;
}) => {
  const fold = `${gdSpringCurve('layout').durationMs}ms ${gdSpringEasing('layout')}`;
  const fade = reduced ? 120 : 240;
  const hideAfter = offline ? 0 : reduced ? fade : gdSpringCurve('layout').durationMs;
  return (
    <View
      aria-hidden={!offline}
      style={web({
        display: 'grid',
        gridTemplateRows: offline ? '1fr' : '0fr',
        opacity: offline ? 1 : 0,
        visibility: offline ? 'visible' : 'hidden',
        transition: `${reduced ? '' : `grid-template-rows ${fold}, `}opacity ${fade}ms, visibility 0s ${hideAfter}ms`,
      })}
    >
      <View style={{ minHeight: 0, overflow: 'hidden' }}>
        <View
          onLayout={(e) => onHeight(e.nativeEvent.layout.height)}
          style={{ flexShrink: 0, alignItems: 'flex-start', paddingBottom: gap }}
        >
          <GdOfflinePill words={words} />
        </View>
      </View>
    </View>
  );
};
