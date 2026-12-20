import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import type { EntryExitAnimationFunction } from 'react-native-reanimated';
import type { InboxNotice } from './inbox-copy';
import { INBOX_MOTION } from './inbox-motion';
import { inboxArrive, inboxEnter } from './inbox-native-motion.native';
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

  const onSwipeMark = useCallback((n: InboxNotice) => live.current.onSwipeMark(n), []);
  const onSwiped = useCallback(() => live.current.onSwiped(), []);
  const onDown = useCallback((id: string) => live.current.onRowDown(id, 'touch'), []);
  const onUp = useCallback(() => live.current.onRowUp(), []);

  // The first load and a tab's return play the entrance (7.1); rows that mount later arrive (7.6). A new
  // entrance is a new value of `shown`, which the screen reads in render
  // (https://react.dev/learn/you-might-not-need-an-effect#adjusting-some-state-when-a-prop-changes).
  const [entrance, setEntrance] = useState<{ visit: number; loaded: boolean; at: number }>({
    visit,
    loaded: false,
    at: -1,
  });
  if (!m.loading && (!entrance.loaded || entrance.visit !== visit)) {
    setEntrance({ visit, loaded: true, at: Date.now() });
  }
  const [entering, setEntering] = useState(false);
  useEffect(() => {
    if (entrance.at < 0) return undefined;
    setEntering(true);
    const { stepMs, rows } = INBOX_MOTION.enter;
    const timer = setTimeout(() => setEntering(false), rows * stepMs + 600);
    return () => clearTimeout(timer);
  }, [entrance.at]);
  const enteringOf = (index: number): EntryExitAnimationFunction | null =>
    m.reduced
      ? entering
        ? null
        : inboxArrive(true)
      : entering
        ? index < INBOX_MOTION.enter.rows
          ? inboxEnter(index)
          : null
        : inboxArrive(false);

  // Where each row sits in the tray, for the press lens (5.8).
  const [boxes, setBoxes] = useState<ReadonlyMap<string, { top: number; height: number }>>(
    new Map(),
  );
  const onBox = useCallback((id: string, top: number, height: number) => {
    setBoxes((known) => {
      const at = known.get(id);
      return at?.top === top && at.height === height
        ? known
        : new Map(known).set(id, { top, height });
    });
  }, []);
  const lensBox = m.lens === null ? null : (boxes.get(m.lens) ?? null);

  useEffect(() => {
    if (m.say !== '') AccessibilityInfo.announceForAccessibility(m.say);
  }, [m.say]);
  return {
    m,
    onOpen,
    onMark,
    onSwipeMark,
    onSwiped,
    onDown,
    onUp,
    onBox,
    enteringOf,
    lensBox,
    refreshing,
    refresh,
  };
};
