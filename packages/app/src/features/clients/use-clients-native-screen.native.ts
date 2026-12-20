import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, type FlatList } from 'react-native';
import { useAnimatedRef, useAnimatedStyle, useScrollOffset } from 'react-native-reanimated';
import { qk } from '../../api';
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
export const useClientsNativeScreen = (
  onScreenFocus: (listener: () => void) => () => void,
  onScreenBlur: (listener: () => void) => () => void,
  onTabFocus: (listener: () => void) => () => void,
) => {
  // The hub is a system push over the roster (O409 Q9): its client is the model's open page from the moment the
  // push covers the roster (the roster's blur) until the roster is in view again (its focus)
  // (https://reactnavigation.org/docs/navigation-events). The roster is frozen while the hub covers it, so neither
  // its path nor its renders can say when the hub came and went. Between the tap and the blur the model's own
  // landing fallback runs: a push that never lands brings the list back after `LAND_WAIT_MS`.
  const [openId, setOpenId] = useState<string | null>(null);
  const m = useClientsScreen(openId);
  // The client a tap asked for, until the push covers the roster or the roster is in view again.
  const tapped = useRef<string | null>(null);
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
  // Back in view (the tab chosen, or the hub popped), the roster is read again (O409 Q11), as TanStack's React
  // Native guide refreshes a screen on focus (https://tanstack.com/query/latest/docs/framework/react/react-native).
  // Every tab is mounted at start, so the first focus can come long after the first read; a read still running
  // (that first one) is kept rather than cancelled and sent again (`cancelRefetch: false`,
  // https://tanstack.com/query/latest/docs/reference/QueryClient#queryclientrefetchqueries).
  useEffect(
    () =>
      onScreenFocus(() => {
        tapped.current = null;
        setOpenId(null);
        void queryClient.refetchQueries(
          { queryKey: qk.rosterAll, stale: true, type: 'active' },
          { cancelRefetch: false },
        );
      }),
    [onScreenFocus, queryClient],
  );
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
  const live = useRef({ m });
  useLayoutEffect(() => {
    live.current = { m };
  });
  // One open at a time, as the model allows: a tap it turns down (another open under way) records nothing.
  const onRow = useCallback((index: number) => {
    const id = live.current.m.onRow(index);
    if (id !== null) tapped.current = id;
  }, []);
  // The push covers the roster: its client is the open page. React Navigation emits the blur as the push starts,
  // before the roster has rendered the tap (seen on the simulator), so the blur cannot ask the model whether it
  // is still away.
  useEffect(
    () =>
      onScreenBlur(() => {
        const id = tapped.current;
        tapped.current = null;
        if (id !== null) setOpenId(id);
      }),
    [onScreenBlur],
  );
  // The model is back with no open page (its landing fallback ran): a push that lands later is not its open page.
  // A layout effect, so the tap is gone at that commit, before a blur can come in
  // (https://react.dev/reference/react/useLayoutEffect).
  useLayoutEffect(() => {
    if (!m.away) tapped.current = null;
  }, [m.away]);
  const onRetry = useCallback(
    (index: number) => clientsFailedAt(index, live.current.m.roster.failedPages).retry?.(),
    [],
  );
  const onDown = useCallback((index: number) => live.current.m.onRowDown(index), []);
  const onUp = useCallback(() => live.current.m.onRowUp(), []);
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
    refreshing,
    onRefresh,
    getItemLayout: (_data: ArrayLike<number> | null | undefined, index: number) =>
      clientsNativeItem(m.layout, index),
    keyExtractor: (index: number) => clientsNativeKey(index, m.rowAt(index)),
  };
};
