'use client';

import type { ViewStyle } from 'react-native';
import { View } from 'react-native';
import { gdSpringCurve, gdSpringEasing } from '@gymos/ui';
import { GdOfflinePill } from '../../glass-deck/gd-offline-pill';
import { INBOX_WORDS } from './inbox-copy';

/**
 * The offline pill's own row between the head and the plate (design.md 5.2, 7.8; shared 9.29): it folds open
 * and shut on the layout spring (492 ms) with its opacity over 240 ms, and is hidden after the fold. Reduced
 * motion: a 120 ms fade, no fold.
 */
export const InboxOfflineFold = ({
  offline,
  height,
  gap,
  reduced,
}: {
  offline: boolean;
  height: number;
  gap: number;
  reduced: boolean;
}) => {
  const fold = `${gdSpringCurve('layout').durationMs}ms ${gdSpringEasing('layout')}`;
  const fade = reduced ? 120 : 240;
  const hideAfter = offline ? 0 : reduced ? fade : gdSpringCurve('layout').durationMs;
  return (
    <View
      aria-hidden={!offline}
      style={
        {
          height: offline ? height : 0,
          overflow: 'hidden',
          opacity: offline ? 1 : 0,
          visibility: offline ? 'visible' : 'hidden',
          transition: `${reduced ? '' : `height ${fold}, `}opacity ${fade}ms, visibility 0s ${hideAfter}ms`,
        } as unknown as ViewStyle
      }
    >
      <GdOfflinePill
        words={INBOX_WORDS.offline}
        style={{ alignSelf: 'flex-start', marginBottom: gap }}
      />
    </View>
  );
};
