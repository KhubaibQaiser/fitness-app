import { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';

/** A view moved by two shared values on the UI thread (the stage light following the drag, 5.5). */
export const useOffsetStyle = (x: SharedValue<number>, y: SharedValue<number>) =>
  useAnimatedStyle(() => ({ transform: [{ translateX: x.value }, { translateY: y.value }] }));
