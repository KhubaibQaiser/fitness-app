import Animated, { type SharedValue } from 'react-native-reanimated';
import { GdButton } from '../../../../glass-deck/gd-button/gd-button';
import { SKIP_NAME } from '../../today-deck-copy';
import { useTodayActions } from '../../use-today-actions.native';

export type TodayActionsProps = {
  /** The primary's words, the top card's action; null with nobody up. */
  action: string | null;
  loading: boolean;
  reduced: boolean;
  /** The drag's act and skip progress, 0 to 1 (3.10 swells). */
  act: SharedValue<number>;
  skip: SharedValue<number>;
  onSkip: () => void;
  onGo: () => void;
};

/**
 * Native Skip and primary under the stack (design.md 3.10): .4 while loading, gone with nobody up (240 ms),
 * swelling with the drag. Web: `today-actions.tsx`.
 */
export const TodayActions = ({
  action,
  loading,
  reduced,
  act,
  skip,
  onSkip,
  onGo,
}: TodayActionsProps) => {
  const idle = !loading && action === null;
  const a = useTodayActions(loading ? 0.4 : idle ? 0 : 1, reduced, act, skip);
  return (
    <Animated.View
      accessibilityElementsHidden={idle}
      importantForAccessibility={idle ? 'no-hide-descendants' : 'auto'}
      pointerEvents={loading || idle ? 'none' : 'auto'}
      style={[{ flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingVertical: 8 }, a.fade]}
    >
      <Animated.View style={[{ width: 84 }, a.skipSwell]}>
        <GdButton kind="quiet" label="Skip" name={SKIP_NAME} icon="up" onPress={onSkip} todayRow />
      </Animated.View>
      <Animated.View style={[{ flex: 1 }, a.goSwell]}>
        <GdButton kind="primary" label={action ?? 'Start check-in'} onPress={onGo} todayRow />
      </Animated.View>
    </Animated.View>
  );
};
