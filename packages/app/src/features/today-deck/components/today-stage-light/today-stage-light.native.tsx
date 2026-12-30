import Animated, { type SharedValue } from 'react-native-reanimated';
import { GLASS_DECK_STRENGTH, KIND_LIGHT_PCM, type GlassDeckMode } from '@gymos/ui';
import { useOffsetStyle } from '../../use-offset-style.native';
import { TodayLightPool } from '../today-light-pool.native';

type LightKind = 'flag' | 'over' | 'draft' | 'clear';
const KINDS: readonly LightKind[] = ['flag', 'over', 'draft', 'clear'];

export type TodayStageLightProps = {
  /** The top card's light, `clear` for the cleared day, null with nobody up. */
  kind: LightKind | null;
  mode: GlassDeckMode;
  reduced: boolean;
  /** Where the drag has moved the light (60% of the card's travel, 5.5). */
  x: SharedValue<number>;
  y: SharedValue<number>;
};

/**
 * Native light behind the stack (design.md 3.5): one pool per kind, the top card's at `need-a` (the clear
 * light at 70% of it), the rest at 0. The drag moves the whole light. Web: `today-stage-light.tsx`.
 */
export const TodayStageLight = ({ kind, mode, reduced, x, y }: TodayStageLightProps) => {
  const strength = GLASS_DECK_STRENGTH[mode].needA;
  const follow = useOffsetStyle(x, y);
  return (
    <Animated.View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[{ position: 'absolute', top: 0, bottom: 0, start: 0, end: 0 }, follow]}
    >
      {KINDS.map((k) => (
        <TodayLightPool
          key={k}
          id={`today-light-${k}`}
          color={KIND_LIGHT_PCM[mode][k]}
          opacity={kind === k ? (k === 'clear' ? strength * 0.7 : strength) : 0}
          reduced={reduced}
        />
      ))}
    </Animated.View>
  );
};
