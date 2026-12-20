import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, type FlatList } from 'react-native';
import { useAnimatedRef, useAnimatedStyle, useScrollOffset } from 'react-native-reanimated';
import {
  clientsNativeItem,
  clientsNativeKey,
  clientsNativeShows,
  clientsPlateHold,
} from './clients-native-list';
import { clientsFailedAt } from './clients-pages';
import { useClientsNativeMotion } from './use-clients-native-motion.native';
import { useClientsScreen } from './use-clients-screen';

/**
 * The native roster: the shared model (`useClientsScreen`), the list's fixed-height rows (O409 Q13), and the
 * plate's place driven by the scroll on the UI thread (Reanimated `useScrollOffset`,
 * https://docs.swmansion.com/react-native-reanimated/docs/scroll/useScrollOffset). What the web says through its
 * live region, iOS says through VoiceOver (https://reactnative.dev/docs/accessibilityinfo#announceforaccessibility).
 */
export const useClientsNativeScreen = (onTabFocus: (listener: () => void) => () => void) => {
  const m = useClientsScreen();
  const listRef = useAnimatedRef<FlatList<number>>();
  const offset = useScrollOffset(listRef);
  const { titleHeight } = m.layout;
  const plateStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: clientsPlateHold(offset.value, titleHeight) }],
  }));
  const { shows, rows } = clientsNativeShows({
    failed: m.roster.failed,
    firstRun: m.firstRun,
    loading: m.roster.loading,
    count: m.roster.count,
    loadingRows: m.layout.loadingRows,
  });
  // While loading no page has arrived, so every place is a waiting row (`ClientsNativeRow`).
  const data = useMemo(() => Array.from({ length: rows }, (_, i) => i), [rows]);
  // The rows' handlers read the latest model when they run, so they keep one identity and `memo` holds
  // (https://react.dev/reference/react/useRef: refs are read in handlers, written after render).
  const live = useRef(m);
  useLayoutEffect(() => {
    live.current = m;
  });
  const onRow = useCallback((index: number) => live.current.onRow(index), []);
  const onRetry = useCallback(
    (index: number) => clientsFailedAt(index, live.current.roster.failedPages).retry?.(),
    [],
  );
  const onDown = useCallback((index: number) => live.current.onRowDown(index), []);
  const onUp = useCallback(() => live.current.onRowUp(), []);
  // How many times the tab has come into view: the entrance plays again on each (design.md 7.1, O423).
  const [shown, setShown] = useState(0);
  useEffect(() => onTabFocus(() => setShown((n) => n + 1)), [onTabFocus]);
  const motion = useClientsNativeMotion(m, shown);
  useEffect(() => {
    if (m.say !== '') AccessibilityInfo.announceForAccessibility(m.say);
  }, [m.say]);
  return {
    m,
    shows,
    listRef,
    plateStyle,
    data,
    onRow,
    onRetry,
    onDown,
    onUp,
    motion,
    getItemLayout: (_data: ArrayLike<number> | null | undefined, index: number) =>
      clientsNativeItem(m.layout, index),
    keyExtractor: (index: number) => clientsNativeKey(index, m.rowAt(index)),
  };
};
