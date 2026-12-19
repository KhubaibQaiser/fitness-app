import { useEffect, useMemo } from 'react';
import { AccessibilityInfo, type FlatList } from 'react-native';
import { useAnimatedRef, useAnimatedStyle, useScrollOffset } from 'react-native-reanimated';
import { clientsNativeItem, clientsNativeKey, clientsPlateShift } from './clients-native-list';
import { useClientsScreen } from './use-clients-screen';

/**
 * The native roster: the shared model (`useClientsScreen`), the list's fixed-height rows (O409 Q13), and the
 * plate's place driven by the scroll on the UI thread (Reanimated `useScrollOffset`,
 * https://docs.swmansion.com/react-native-reanimated/docs/scroll/useScrollOffset). What the web says through its
 * live region, iOS says through VoiceOver (https://reactnative.dev/docs/accessibilityinfo#announceforaccessibility).
 */
export const useClientsNativeScreen = () => {
  const m = useClientsScreen();
  const listRef = useAnimatedRef<FlatList<number>>();
  const offset = useScrollOffset(listRef);
  const { titleHeight } = m.layout;
  const plateStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: clientsPlateShift(offset.value, titleHeight) }],
  }));
  const count = m.roster.loading ? 0 : m.roster.count;
  const data = useMemo(() => Array.from({ length: count }, (_, i) => i), [count]);
  useEffect(() => {
    if (m.say !== '') AccessibilityInfo.announceForAccessibility(m.say);
  }, [m.say]);
  return {
    m,
    listRef,
    plateStyle,
    data,
    getItemLayout: (_data: ArrayLike<number> | null | undefined, index: number) =>
      clientsNativeItem(m.layout, index),
    keyExtractor: (index: number) => clientsNativeKey(index, m.rowAt(index)),
  };
};
