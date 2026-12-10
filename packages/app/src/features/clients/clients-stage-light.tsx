'use client';

import { View, type ViewStyle } from 'react-native';
import {
  GD_MS,
  GD_OPEN_MOVE,
  gdSpringEasing,
  GLASS_DECK_STRENGTH,
  KIND_LIGHT_PCM,
  type GlassDeckMode,
} from '@gymos/ui';
import { CLIENTS_STAGE } from './clients-motion';

type Family = 'flag' | 'overdue' | 'draft' | 'clear';
const LIGHT = { flag: 'flag', overdue: 'over', draft: 'draft', clear: 'clear' } as const;
const FAMILIES = Object.keys(LIGHT) as Family[];

/**
 * The stage light (design.md 5.9): behind the card, one round pool per family from the stage's top to the
 * card's bottom; the selected client's shows at `need-a` (the clear light at .7 of it) and families crossfade
 * over 500 ms `linear` (120 ms under reduced motion).
 */
export const ClientsStageLight = ({
  family,
  height,
  grows,
  mode,
  reduced,
}: {
  family: Family | null;
  height: number;
  /** A page opens or closes over it (client page design.md 3.6): the height moves on the layout spring. */
  grows: boolean;
  mode: GlassDeckMode;
  reduced: boolean;
}) => {
  const strength = GLASS_DECK_STRENGTH[mode].needA;
  return (
    <View
      aria-hidden
      pointerEvents="none"
      style={[
        { position: 'absolute', top: 0, start: 0, end: 0, height },
        grows
          ? ({
              transition: `height ${GD_OPEN_MOVE.moveMs}ms ${gdSpringEasing('layout')}`,
            } as unknown as ViewStyle)
          : null,
      ]}
    >
      {FAMILIES.map((f) => (
        <View
          key={f}
          style={[
            { position: 'absolute', top: '10%', bottom: '-10%', start: 0, end: 0 },
            {
              borderRadius: 9999,
              opacity: family === f ? strength * (f === 'clear' ? 0.7 : 1) : 0,
            },
            {
              backgroundImage: `radial-gradient(closest-side, ${KIND_LIGHT_PCM[mode][LIGHT[f]]}, transparent)`,
              transition: `opacity ${reduced ? GD_MS.reduced : CLIENTS_STAGE.lightMs}ms linear`,
            } as unknown as ViewStyle,
          ]}
        />
      ))}
    </View>
  );
};
