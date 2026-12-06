'use client';

import { forwardRef } from 'react';
import { View } from 'react-native';
import { GLASS_DECK_STRENGTH, KIND_LIGHT_PCM, type GlassDeckMode } from '@gymos/ui';
import { tr, webStyle } from './today-motion-style';
import type { ViewHandle } from './today-view-handle';

type LightKind = 'flag' | 'over' | 'draft' | 'clear';
const KINDS: readonly LightKind[] = ['flag', 'over', 'draft', 'clear'];

export type TodayStageLightProps = {
  /** The top card's light, `clear` for the cleared day, null with nobody up. */
  kind: LightKind | null;
  phone: boolean;
  mode: GlassDeckMode;
  reduced: boolean;
};

/**
 * The light behind the stack (design.md 3.4): one soft pool per kind, crossfading over 500 ms when the top
 * card changes kind. The drag moves the whole light at 60% of the card (5.5).
 */
export const TodayStageLight = forwardRef<ViewHandle, TodayStageLightProps>(
  function TodayStageLight({ kind, phone, mode, reduced }, ref) {
    const strength = GLASS_DECK_STRENGTH[mode].needA;
    const inset = phone
      ? { top: '-14%', bottom: '-24%', start: '-34%', end: '-34%' }
      : { top: '10%', bottom: '-10%', start: 0, end: 0 };
    return (
      <View
        ref={ref}
        aria-hidden
        pointerEvents="none"
        style={[{ position: 'absolute', top: 0, bottom: 0, start: 0, end: 0 }, tr('need', reduced)]}
      >
        {KINDS.map((k) => (
          <View
            key={k}
            style={[
              { position: 'absolute', ...inset, borderRadius: 9999 } as never,
              {
                opacity: kind === k ? (k === 'clear' ? strength * 0.7 : strength) : 0,
              },
              webStyle({
                backgroundImage: `radial-gradient(closest-side, ${KIND_LIGHT_PCM[mode][k]}, transparent)`,
              }),
              tr('light', reduced),
            ]}
          />
        ))}
      </View>
    );
  },
);
