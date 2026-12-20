import { useEffect } from 'react';
import type { LayoutChangeEvent } from 'react-native';
import { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { inboxTrayFade, inboxTrayHeight } from './inbox-native-motion.native';

/**
 * The tray's box (design.md 7.3, 7.5): its height follows its rows once they lay out (the first height is set
 * at once), and it fades with its last rows.
 */
export const useInboxNativeTray = (reduced: boolean, fading: boolean) => {
  const height = useSharedValue(-1);
  const opacity = useSharedValue(1);
  useEffect(() => {
    opacity.value = inboxTrayFade(fading ? 0 : 1, reduced);
  }, [fading, reduced, opacity]);
  const onLayout = (e: LayoutChangeEvent) => {
    const next = e.nativeEvent.layout.height;
    height.value = height.value < 0 ? next : inboxTrayHeight(next, reduced);
  };
  const style = useAnimatedStyle(() => ({
    opacity: opacity.value,
    ...(height.value < 0 ? {} : { height: height.value }),
  }));
  return { style, onLayout };
};
