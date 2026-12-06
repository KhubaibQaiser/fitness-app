import { useAnimatedStyle, withSpring, type SharedValue } from 'react-native-reanimated';
import { GD_SPRINGS } from '@gymos/ui';
import { useTodayFade } from './use-today-fade.native';

/**
 * Native actions' motion (design.md 3.10): .4 while loading, gone with nobody up, and the swells, which
 * follow the drag's progress on the control spring so they trail the finger and settle back.
 */
export const useTodayActions = (
  opacity: number,
  reduced: boolean,
  act: SharedValue<number>,
  skip: SharedValue<number>,
) => ({
  fade: useTodayFade(opacity, reduced),
  skipSwell: useAnimatedStyle(() => ({
    transform: [{ scale: withSpring(1 + 0.07 * skip.value, GD_SPRINGS.control) }],
  })),
  goSwell: useAnimatedStyle(() => ({
    transform: [{ scale: withSpring(1 + 0.035 * act.value, GD_SPRINGS.control) }],
  })),
});
