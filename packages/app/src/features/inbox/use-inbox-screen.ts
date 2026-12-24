'use client';

import { onlineManager } from '@tanstack/react-query';
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ComponentRef,
} from 'react';
import type { NativeScrollEvent, NativeSyntheticEvent, ScrollView } from 'react-native';
import { useWindowDimensions } from 'react-native';
import { useGlassAccessibility, useSafeAreaInsets } from '@gymos/platform';
import {
  GD_LIST,
  gdPlatePinned,
  gdPlateShadowWith,
  glassDeckLook,
  useGdColors,
  useReducedMotion,
} from '@gymos/ui';
import { useMarkNotices, useNotifications, usePulse } from '../../api';
import { useInBrowser } from '../../components/use-in-browser';
import { gdPageNoteBox } from '../../glass-deck/gd-page-note-box';
import { useGdContentStart } from '../../glass-deck/use-gd-sidebar-compact';
import { AlertTimeError } from '../notifications/alert-time';
import { oneHrefPerRoute } from '../shell/route-map';
import { useAppRouter } from '../shell/use-app-router';
import { useRoutePrefetch } from '../shell/use-route-prefetch';
import {
  INBOX_WORDS,
  inboxEntries,
  inboxNotice,
  inboxSay,
  inboxSort,
  type InboxEntry,
  type InboxFilter,
  type InboxNotice,
} from './inbox-copy';
import { inboxLayout, inboxPlateSizing } from './inbox-layout';
import { INBOX_MOTION, inboxLeaveAfter, inboxMarkDelay } from './inbox-motion';
import { useInboxKeys } from './use-inbox-keys';
import { useInboxMotion } from './use-inbox-motion';

/** The pill's own height (shared 9.29: 2 + 20 + 2). */
const PILL = 24;

export const inboxRowDomId = (id: string): string => `inbox-row-${id}`;

const parse = (items: readonly Parameters<typeof inboxNotice>[0][], now: number) => {
  try {
    return { ok: true as const, notices: items.flatMap((n) => inboxNotice(n, now) ?? []) };
  } catch (error) {
    if (!(error instanceof AlertTimeError)) throw error;
    console.warn('[notifications.list] notice time is not ISO 8601 with an offset', {
      operation: 'notifications.list',
      value: error.value,
    });
    return { ok: false as const, notices: [] };
  }
};

const rowsOf = (entries: readonly InboxEntry[]) =>
  entries.flatMap((e) => (e.type === 'row' ? [e.notice] : []));

/** The whole Inbox (docs/revamp/design/inbox/design.md 3 to 9): what is drawn, the marks, the keys, the words. */
export const useInboxScreen = () => {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const layout = inboxLayout(width, insets.top, insets.bottom, useGdContentStart());
  const desktop = layout.list === 'desktop';
  const reduced = useReducedMotion();
  const look = glassDeckLook({ ...useGlassAccessibility(), blurUnavailable: false });
  const c = useGdColors();
  const router = useAppRouter();

  // The server knows neither the window nor the clock: the screen draws after hydration on a hard load, and on the first commit of a client navigation.
  const mounted = useInBrowser();

  const list = useNotifications();
  const pulse = usePulse();
  // A failed mark is said with the corrected count (the cache has already put the failed notices back).
  const marks = useMarkNotices((unread) => setSay(inboxSay.markFailed(unread)));

  // The times are read against the clock when the list lands (no ticking clock is specified).
  // No list, no clock read: the static prerender has no data and must not read the clock (ADR-0028 W4).
  const parsed = useMemo(() => {
    if (list.data === undefined) return null;
    const now = Date.now();
    return { now, ...parse(list.data.items, now) };
  }, [list.data]);
  const now = parsed?.now ?? 0;
  const notices = parsed?.ok ? parsed.notices : [];

  // Offline with the last data on screen (state 8); with nothing loaded the error note stands (open point 3,
  // as Clients' O200), so a paused first load never waits forever.
  const noData = list.data === undefined;
  // The browser's own word counts too: no fetch need fail first for the pill to show.
  const online = useSyncExternalStore(
    (on) => onlineManager.subscribe(on),
    () => onlineManager.isOnline(),
    () => true,
  );
  const offline = !noData && (!online || list.isError || list.fetchStatus === 'paused');
  const failed =
    parsed?.ok === false || (noData && (list.isError || list.fetchStatus === 'paused'));
  const loading = noData && !failed;

  const [filter, setFilter] = useState<InboxFilter>('action');
  // Just marked, still under "Needs action" until it leaves (7.4); each row's colour wait for "mark all" (7.5).
  const [keep, setKeep] = useState<ReadonlySet<string>>(new Set());
  const [delays, setDelays] = useState<ReadonlyMap<string, number>>(new Map());
  const entries = inboxEntries(notices, filter, now, keep);
  const rows = rowsOf(entries);
  useRoutePrefetch(oneHrefPerRoute(rows.flatMap((r) => r.href ?? [])));

  const unreadInList = notices.filter((n) => n.unread).length;
  // The chip's count is the dock's, every unread notice (O259, O262); with the pulse away, the list's.
  const pulseUnread = pulse.isError ? undefined : pulse.data?.pulse.unreadCount;
  const counts = { action: pulseUnread ?? unreadInList, all: notices.length };

  // 7.1 step 2: every count is set to 0 and then to its value, so it rolls up once the list lands.
  const [rolled, setRolled] = useState(false);
  useEffect(() => {
    if (loading || rolled) return undefined;
    const frame = requestAnimationFrame(() => setRolled(true));
    return () => cancelAnimationFrame(frame);
  }, [loading, rolled]);

  // When the last rows leave, the tray fades with them for 160 ms before the note comes (7.3, 7.5).
  const sig = entries.map((e) => e.key).join('|');
  const [seen, setSeen] = useState<{ sig: string; entries: InboxEntry[] }>({ sig, entries });
  const [fading, setFading] = useState<InboxEntry[] | null>(null);
  if (sig !== seen.sig) {
    if (entries.length === 0 && seen.entries.length > 0 && !reduced && !failed)
      setFading(seen.entries);
    else if (entries.length > 0 && fading !== null) setFading(null);
    setSeen({ sig, entries });
  }
  useEffect(() => {
    if (fading === null) return undefined;
    const timer = setTimeout(() => setFading(null), INBOX_MOTION.reflow.trayFadeMs);
    return () => clearTimeout(timer);
  }, [fading]);
  const drawn = fading ?? entries;

  const note = failed
    ? ('error' as const)
    : loading || fading !== null
      ? null
      : notices.length === 0
        ? ('clear' as const)
        : rows.length === 0
          ? ('nothing' as const)
          : null;
  const plate = !failed && (loading || notices.length > 0);

  const [say, setSay] = useState('');
  const [pinned, setPinned] = useState(false);
  const [pressed, setPressed] = useState<string | null>(null);
  const [held, setHeld] = useState<string | null>(null);
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const column = useRef<HTMLElement | null>(null);
  const scrollTop = useRef(0);
  const offlineHeight = offline ? PILL + layout.offlineGap : 0;
  const headTop = layout.headHeight + offlineHeight;

  // Offline and back (9.2): said on the change, not on arrival.
  const wasOffline = useRef(offline);
  useEffect(() => {
    if (wasOffline.current === offline) return;
    wasOffline.current = offline;
    setSay(offline ? INBOX_WORDS.offline : INBOX_WORDS.online);
  }, [offline]);

  // A new notice (7.6): the pulse moved, the list was fetched again; the newest unread newcomer is said.
  const known = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (!parsed?.ok) return;
    const before = known.current;
    known.current = new Set(parsed.notices.map((n) => n.id));
    if (before === null) return;
    const fresh = inboxSort(parsed.notices).find((n) => n.unread && !before.has(n.id));
    if (fresh !== undefined) setSay(inboxSay.arrived(fresh));
  }, [parsed]);

  // Phone: an arrow key's lens lets go after 4000 ms (5.8).
  useEffect(() => {
    if (held === null) return undefined;
    const timer = setTimeout(() => setHeld(null), GD_LIST.hold.arrowKey);
    return () => clearTimeout(timer);
  }, [held]);

  const pressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const release = () => {
    if (pressTimer.current !== null) clearTimeout(pressTimer.current);
    pressTimer.current = null;
    setPressed(null);
  };
  useEffect(() => release, []);

  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const later = (ms: number, run: () => void) => {
    const timer = setTimeout(() => {
      timers.current.delete(timer);
      run();
    }, ms);
    timers.current.add(timer);
  };

  const focusById = (id: string): boolean => {
    const el = document.getElementById(id);
    el?.focus();
    return el !== null;
  };
  const focusChip = () =>
    column.current?.querySelector<HTMLElement>('[role=group] [aria-pressed=true]')?.focus();

  /**
   * Rows `ids` leave "Needs action" now (7.4). If focus was in one of them it goes to the row that took its
   * place, else the last row, else the note's button, else the pressed chip (9.3).
   */
  const leave = (ids: ReadonlySet<string>) => {
    const active = document.activeElement;
    const inLeaving = [...ids].some((id) => active?.closest(`[data-ibx-id="${CSS.escape(id)}"]`));
    const order = rows.map((r) => r.id);
    const firstAt = order.findIndex((id) => ids.has(id));
    setKeep((k) => new Set([...k].filter((id) => !ids.has(id))));
    if (!inLeaving) return;
    const left = order.filter((id) => !ids.has(id));
    requestAnimationFrame(() => {
      const next = left[Math.min(firstAt, left.length - 1)];
      if (next !== undefined && focusById(inboxRowDomId(next))) return;
      const button = column.current?.querySelector<HTMLElement>('[role=status] [role=button]');
      if (button) button.focus();
      else focusChip();
    });
  };

  const markOne = (n: InboxNotice, focusRow: boolean) => {
    if (offline || !n.unread) return;
    setDelays((d) => {
      const out = new Map(d);
      out.delete(n.id);
      return out;
    });
    marks.mutate({ id: n.id });
    setSay(inboxSay.marked(Math.max(0, counts.action - 1)));
    if (focusRow) focusById(inboxRowDomId(n.id));
    if (filter !== 'action') return;
    setKeep((k) => new Set(k).add(n.id));
    later(inboxLeaveAfter(1, reduced), () => leave(new Set([n.id])));
  };

  const markAll = () => {
    if (offline || counts.action === 0) return;
    const unread = rows.filter((r) => r.unread);
    const ids = new Set(unread.map((r) => r.id));
    setDelays(new Map(unread.map((r, i) => [r.id, reduced ? 0 : inboxMarkDelay(i)])));
    const onButton = document.activeElement?.getAttribute('aria-label') === INBOX_WORDS.markAll;
    marks.mutate('all');
    setSay(inboxSay.markedAll(counts.action));
    if (onButton) focusChip();
    const after = inboxLeaveAfter(unread.length, reduced);
    if (filter === 'action') {
      setKeep(ids);
      later(after, () => {
        leave(ids);
        setDelays(new Map());
      });
    } else later(after, () => setDelays(new Map()));
  };

  const scrollTo = (top: number) => scroller.current?.scrollTo({ y: top, animated: false });

  const tapAfterSwipe = useRef(0);
  const open = (n: InboxNotice) => {
    if (Date.now() - tapAfterSwipe.current < INBOX_MOTION.tapAfterSwipeMs) return;
    if (n.href === null) {
      markOne(n, false);
      return;
    }
    // Opening marks it read and leaves (5.14); offline it opens and stays unread (open point 4, the file).
    if (n.unread && !offline) marks.mutate({ id: n.id });
    router.push(n.href);
  };

  useInboxKeys({
    enabled: mounted && !loading && !failed,
    ids: rows.map((r) => r.id),
    onRow: (id) => {
      if (!desktop) setHeld(id);
    },
  });

  const lens = desktop ? null : (pressed ?? held);
  const motion = useInboxMotion(
    loading ? [] : drawn.map((e) => e.key),
    !loading && !failed,
    reduced,
  );

  return {
    mounted,
    layout,
    noteBox: gdPageNoteBox(layout.bp === 'phone' ? null : layout.start, insets.bottom),
    desktop,
    reduced,
    look,
    c,
    loading,
    failed,
    offline,
    filter,
    counts: rolled ? counts : { action: 0, all: 0 },
    markAllShown: !loading && counts.action > 0,
    drawn,
    fading: fading !== null,
    rowCount: rows.length,
    delays,
    note,
    plate,
    end: !loading && fading === null && rows.length === 50,
    pinned,
    plateShadow: gdPlateShadowWith(c.shadow, pinned, reduced),
    sizing: inboxPlateSizing(width),
    offlineHeight,
    lens,
    lensBox: lens === null ? null : motion.box(lens),
    motion,
    say,
    refs: { scroller, column },
    retry: () => void list.refetch(),
    onScroll: (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const y = e.nativeEvent.contentOffset.y;
      scrollTop.current = y;
      setPinned(gdPlatePinned(y, headTop));
      // A scroll cancels a pending row press (5.8).
      release();
    },
    onChip: (id: string) => {
      const next = id as InboxFilter;
      if (next === filter) return;
      setFilter(next);
      setKeep(new Set());
      // A scrolled list returns to its top with the plate still pinned (4).
      if (scrollTop.current > headTop) scrollTo(headTop);
      setSay(inboxSay.count(rowsOf(inboxEntries(notices, next, now)).length));
    },
    onMarkAll: markAll,
    onMark: (n: InboxNotice) => markOne(n, true),
    onSwipeMark: (n: InboxNotice) => markOne(n, false),
    onSwiped: () => {
      tapAfterSwipe.current = Date.now();
      release();
    },
    onOpen: open,
    // Phone: a pressed row brings the lens under it, 70 ms in under a finger (7.2).
    onRowDown: (id: string, pointerType: string) => {
      if (desktop || pointerType !== 'touch') return;
      release();
      pressTimer.current = setTimeout(() => setPressed(id), GD_LIST.touchPressDelayMs);
    },
    onRowUp: release,
    onToday: () => router.push('/'),
    onShowAll: () => {
      setFilter('all');
      setSay(inboxSay.count(notices.length));
    },
  };
};

export type InboxScreenModel = ReturnType<typeof useInboxScreen>;
