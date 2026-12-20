import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import type { InboxNotice } from './inbox-copy';
import { useInboxScreen } from './use-inbox-screen';

/**
 * The native Inbox: the shared model (`useInboxScreen`), pull to refresh with no haptic and a refetch when the tab
 * comes back into focus (O460, as Clients), and VoiceOver saying what the web's live region says
 * (https://reactnative.dev/docs/accessibilityinfo#announceforaccessibility). `visit` counts the times the route
 * has come into focus (the route file's `useFocusEffect`); the first is the screen's own load.
 */
export const useInboxNativeScreen = (visit: number) => {
  const m = useInboxScreen();
  // The rows' handlers read the latest model when they run, so they keep one identity and `memo` holds
  // (https://react.dev/reference/react/useRef: refs are read in handlers, written after render).
  const live = useRef(m);
  const [refreshing, setRefreshing] = useState(false);
  const refresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await live.current.refresh();
    } finally {
      setRefreshing(false);
    }
  }, []);
  useLayoutEffect(() => {
    live.current = m;
  });
  const onOpen = useCallback((n: InboxNotice) => live.current.onOpen(n), []);
  const onMark = useCallback((n: InboxNotice) => live.current.onMark(n), []);

  // A return to the tab asks again; the query's own error state shows if it fails (the model's `failed`).
  const seen = useRef(visit);
  useEffect(() => {
    if (seen.current === visit) return;
    seen.current = visit;
    if (visit > 1) void live.current.refresh();
  }, [visit]);

  useEffect(() => {
    if (m.say !== '') AccessibilityInfo.announceForAccessibility(m.say);
  }, [m.say]);
  return { m, onOpen, onMark, refreshing, refresh };
};
