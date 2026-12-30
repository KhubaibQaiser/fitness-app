'use client';

import type { RefObject } from 'react';
import { View } from 'react-native';
import type { GdBreakpoint } from '@gymos/ui';
import { GdButton } from '../../../../glass-deck/gd-button/gd-button';
import { tr } from '../../today-motion-style';
import type { ViewHandle } from '../../today-view-handle';

export type TodayActionsProps = {
  /** The primary's words, the top card's action; null with nobody up. */
  action: string | null;
  loading: boolean;
  keySkips: boolean;
  bp: GdBreakpoint;
  reduced: boolean;
  skipRef: RefObject<ViewHandle | null>;
  goRef: RefObject<ViewHandle | null>;
  onSkip: () => void;
  onGo: () => void;
};

/** Skip's width (3.10, 2.5): 84 on the phone, 96 on desktop, 56 and icon only while the card is under 440 (1168 to 1263). */
const SKIP_WIDTH = { phone: 84, compact: 56, desktop: 96 } as const;

/**
 * Skip and the primary under the stack (design.md 3.10). They sit at .4 while the deck loads, leave when
 * nobody is up, and swell with the drag's progress (the drag writes their wrappers' scale). Skip with one
 * client left does nothing (the deck ignores it) and is not dimmed, as in the prototype.
 */
export const TodayActions = ({
  action,
  loading,
  keySkips,
  bp,
  reduced,
  skipRef,
  goRef,
  onSkip,
  onGo,
}: TodayActionsProps) => {
  const idle = !loading && action === null;
  const phone = bp === 'phone';
  return (
    <View
      testID="today-block-actions"
      aria-hidden={idle}
      {...{ inert: idle }}
      pointerEvents={loading || idle ? 'none' : 'auto'}
      style={[
        {
          flexDirection: 'row',
          gap: 8,
          paddingHorizontal: phone ? 16 : 0,
          paddingTop: phone ? 8 : 24,
          paddingBottom: phone ? 8 : 0,
          opacity: loading ? 0.4 : idle ? 0 : 1,
        },
        tr('fade', reduced),
      ]}
    >
      <View ref={skipRef} style={{ width: SKIP_WIDTH[bp] }}>
        <GdButton
          kind="quiet"
          label="Skip"
          name="Skip: send this client to the back of the queue"
          icon="up"
          iconOnly={bp === 'compact'}
          {...(keySkips ? { shortcuts: 'ArrowUp' } : {})}
          onPress={onSkip}
          todayRow={phone}
        />
      </View>
      <View ref={goRef} style={{ flex: 1 }}>
        <GdButton
          kind="primary"
          label={action ?? 'Start check-in'}
          shortcuts="ArrowRight Enter"
          onPress={onGo}
          todayRow={phone}
        />
      </View>
    </View>
  );
};
