import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, type FlatList } from 'react-native';
import { useAnimatedRef, useAnimatedStyle, useScrollOffset } from 'react-native-reanimated';
import { usePathname } from '@gymos/platform';
import { qk } from '../../api';
import {
  clientsNativeItem,
  clientsNativeKey,
  clientsNativeOpenId,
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
export const useClientsNativeScreen = () => {
  const pathname = usePathname();
  if (pathname === null) throw new Error('useClientsNativeScreen: no PathnameProvider');
  // The hub is a system push over the roster (O409 Q9): its client is the model's open page.
  const m = useClientsScreen(clientsNativeOpenId(pathname));
  // Pull to refresh, with no haptic (O409 Q11): every page of the roster is read again; changed rows move.
  const queryClient = useQueryClient();
  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(() => {
    setRefreshing(true);
    // A failed read shows in the list (its note or its failed page), so the spinner only has to stop.
    void queryClient
      .invalidateQueries({ queryKey: qk.rosterAll })
      .finally(() => setRefreshing(false));
  }, [queryClient]);
  // Back on the roster (another tab, or the hub popped), the roster is read again (O409 Q11).
  const shown = pathname === '/clients';
  const wasShown = useRef(shown);
  useEffect(() => {
    if (shown && !wasShown.current) void queryClient.invalidateQueries({ queryKey: qk.rosterAll });
    wasShown.current = shown;
  }, [shown, queryClient]);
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
  const motion = useClientsNativeMotion(m);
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
    refreshing,
    onRefresh,
    getItemLayout: (_data: ArrayLike<number> | null | undefined, index: number) =>
      clientsNativeItem(m.layout, index),
    keyExtractor: (index: number) => clientsNativeKey(index, m.rowAt(index)),
  };
};
