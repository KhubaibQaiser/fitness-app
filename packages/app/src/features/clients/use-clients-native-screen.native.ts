import { useEffect, useMemo } from 'react';
import { AccessibilityInfo, type FlatList } from 'react-native';
import { useAnimatedRef, useAnimatedStyle, useScrollOffset } from 'react-native-reanimated';
import {
  clientsNativeItem,
  clientsNativeKey,
  clientsNativeShows,
  clientsPlateShift,
} from './clients-native-list';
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
  const { shows, rows } = clientsNativeShows({
    failed: m.roster.failed,
    firstRun: m.firstRun,
    loading: m.roster.loading,
    count: m.roster.count,
    loadingRows: m.layout.loadingRows,
  });
  // While loading no page has arrived, so every place is a waiting row (`ClientsRow`).
  const data = useMemo(() => Array.from({ length: rows }, (_, i) => i), [rows]);
  useEffect(() => {
    if (m.say !== '') AccessibilityInfo.announceForAccessibility(m.say);
  }, [m.say]);
  return {
    m,
    shows,
    listRef,
    plateStyle,
    data,
    getItemLayout: (_data: ArrayLike<number> | null | undefined, index: number) =>
      clientsNativeItem(m.layout, index),
    keyExtractor: (index: number) => clientsNativeKey(index, m.rowAt(index)),
  };
};
