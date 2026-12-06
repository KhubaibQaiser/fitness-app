'use client';

import type { RefObject } from 'react';
import { View } from 'react-native';
import { GdButton } from '../../glass-deck/gd-button';
import { tr } from './today-motion-style';
import type { ViewHandle } from './today-view-handle';

export type TodayActionsProps = {
  /** The primary's words, the top card's action; null with nobody up. */
  action: string | null;
  loading: boolean;
  canSkip: boolean;
  phone: boolean;
  reduced: boolean;
  skipRef: RefObject<ViewHandle | null>;
  goRef: RefObject<ViewHandle | null>;
  onSkip: () => void;
  onGo: () => void;
};

/**
 * Skip and the primary under the stack (design.md 3.10). They sit at .4 while the deck loads, leave when
 * nobody is up, and swell with the drag's progress (the drag writes their wrappers' scale).
 */
export const TodayActions = ({
  action,
  loading,
  canSkip,
  phone,
  reduced,
  skipRef,
  goRef,
  onSkip,
  onGo,
}: TodayActionsProps) => {
  const idle = !loading && action === null;
  return (
    <View
      aria-hidden={idle}
      pointerEvents={loading || idle ? 'none' : 'auto'}
      style={[
        {
          flexDirection: 'row',
          gap: 8,
          paddingHorizontal: phone ? 16 : 0,
          paddingVertical: phone ? 6 : 0,
          paddingTop: phone ? 6 : 24,
          opacity: loading ? 0.4 : idle ? 0 : 1,
        },
        tr('fade', reduced),
      ]}
    >
      <View ref={skipRef}>
        <GdButton kind="quiet" label="Skip" onPress={onSkip} disabled={!canSkip} todayRow={phone} />
      </View>
      <View ref={goRef} style={{ flex: 1 }}>
        <GdButton
          kind="primary"
          label={action ?? 'Start check-in'}
          onPress={onGo}
          todayRow={phone}
        />
      </View>
    </View>
  );
};
