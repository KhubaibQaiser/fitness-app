import { useEffect } from 'react';
import { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { GD_FORM } from '@gymos/ui';

/**
 * Native: the old content's exit (9.10): 100 ms `linear`, fading out while sliding 16 px away; then
 * `onLeft(key)`, which clears it only if it is still that content. The clear is a timer of the same length
 * (no worklets package in this one), cancelled if the content goes first.
 */
export const useGdPanelLeaving = (
  contentKey: string,
  outTo: number,
  onLeft: (key: string) => void,
) => {
  const progress = useSharedValue(0);
  useEffect(() => {
    const { outMs } = GD_FORM.panel.exchange;
    progress.value = withTiming(1, { duration: outMs, easing: Easing.linear });
    const timer = setTimeout(() => onLeft(contentKey), outMs);
    return () => clearTimeout(timer);
    // One exit per leaving content (it is keyed).
  }, []);
  return useAnimatedStyle(() => ({
    opacity: 1 - progress.value,
    transform: [{ translateX: outTo * progress.value }],
  }));
};
