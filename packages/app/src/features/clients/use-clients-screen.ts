'use client';

import { useEffect, useRef, useState, type ComponentRef } from 'react';
import type {
  LayoutChangeEvent,
  NativeScrollEvent,
  NativeSyntheticEvent,
  ScrollView,
} from 'react-native';
import { useWindowDimensions } from 'react-native';
import { useRouter } from 'solito/navigation';
import { useGlassAccessibility, useSafeAreaInsets } from '@gymos/platform';
import {
  GD_LIST,
  gdPlatePinned,
  glassDeckLook,
  useGlassDeckMode,
  useReducedMotion,
} from '@gymos/ui';
import type { GdInputInstance } from '../../glass-deck/gd-field-types';
import { useGdListWindow } from '../../glass-deck/use-gd-list-window';
import { clientsAddressRead, clientsAddressWrite } from './clients-address';
import {
  CLIENTS_SORT,
  clientsCountLine,
  clientsSelectedLine,
  type ClientsShow,
  type ClientsSort,
} from './clients-copy';
import { clientsLayout, clientsScrollFor } from './clients-layout';
import { CLIENTS_MOTION } from './clients-motion';
import { clientsRowAt } from './clients-pages';
import { createClientsScrollStore } from './clients-scroll-store';
import { useClientsKeys } from './use-clients-keys';
import { useClientsRoster } from './use-clients-roster';

const localDay = (): string => {
  const d = new Date();
  const two = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
};

/** The Clients roster's whole model (design.md 3 to 9): what is asked for, what is drawn, the keys, the words said. */
export const useClientsScreen = () => {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const layout = clientsLayout(width, height, insets.top, insets.bottom);
  const desktop = layout.list === 'desktop';
  const reduced = useReducedMotion();
  const look = glassDeckLook({ ...useGlassAccessibility(), blurUnavailable: false });
  const theme = useGlassDeckMode();
  const router = useRouter();

  // The server knows neither the window nor the day: the screen draws after the first client frame.
  const [mounted, setMounted] = useState(false);
  const [today, setToday] = useState('');
  const [typed, setTyped] = useState('');
  const [q, setQ] = useState('');
  const [view, setView] = useState<{ show: ClientsShow; sort: ClientsSort }>({
    show: 'all',
    sort: 'status',
  });
  useEffect(() => {
    setView(clientsAddressRead(window.location.hash));
    setToday(localDay());
    setMounted(true);
  }, []);
  useEffect(() => {
    if (!mounted) return;
    // Replaced in place: the chip and the order add no Back steps (8.3).
    window.history.replaceState(
      window.history.state,
      '',
      `${window.location.pathname}${window.location.search}${clientsAddressWrite(view)}`,
    );
  }, [mounted, view]);

  // The search runs 250 ms after the last key, at once on Enter or a clear (7.3).
  useEffect(() => {
    const next = typed.trim();
    if (next === q) return undefined;
    const timer = setTimeout(() => setQ(next), CLIENTS_MOTION.searchWaitMs);
    return () => clearTimeout(timer);
  }, [typed, q]);

  const [say, setSay] = useState('');
  const [cursor, setCursor] = useState<number | null>(null);
  const [held, setHeld] = useState(false);
  const [pressed, setPressed] = useState<number | null>(null);
  const [pinned, setPinned] = useState(false);

  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const search = useRef<GdInputInstance>(null);
  const [store] = useState(createClientsScrollStore);
  const scrollTo = (top: number) => scroller.current?.scrollTo({ y: top, animated: false });

  // The window is asked for before the count is known (the count comes with the rows), then held inside it.
  // `useGdListWindow` measures from the tray's top and is handed the scroller's offset, which is further along
  // by the title, the plate and the sort line (three or four rows): its overscan of six covers that.
  const raw = useGdListWindow(Number.MAX_SAFE_INTEGER, layout.list, layout.height);
  const roster = useClientsRoster({ q, ...view }, raw);
  const windowed = {
    start: Math.min(roster.count, raw.start),
    end: Math.min(roster.count, raw.end),
  };

  const key = `${q}|${view.show}|${view.sort}`;
  const settled = !roster.loading && !roster.failed && !roster.stale;
  // The result set on screen: it changes in the very render its rows first draw, so their motion starts with them.
  const shown = useRef<string | null>(null);
  if (settled) shown.current = key;
  const listKey = shown.current;
  // A new result set starts at its top, the plate still pinned (section 4); the selection starts over.
  const reset = useRef<string | null>(null);
  useEffect(() => {
    const first = reset.current === null;
    reset.current = listKey;
    if (first || listKey === null) return;
    if (store.get().top > layout.titleHeight) scrollTo(layout.titleHeight);
    setCursor(null);
    setHeld(false);
    // Only when the answer for a new result set lands.
  }, [listKey]);

  // 600 ms after the search settles on an answer, the count is said (9.2).
  const saidFor = useRef(key);
  useEffect(() => {
    if (!settled || saidFor.current === key) return undefined;
    const timer = setTimeout(() => {
      saidFor.current = key;
      setSay(clientsCountLine(roster.count, q));
    }, CLIENTS_MOTION.announceAfterMs);
    return () => clearTimeout(timer);
  }, [settled, key, roster.count, q]);

  // Old rows dim when the new answer is slow (7.3).
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!roster.stale) {
      setSlow(false);
      return undefined;
    }
    const timer = setTimeout(() => setSlow(true), CLIENTS_MOTION.slowAnswer.afterMs);
    return () => clearTimeout(timer);
  }, [roster.stale]);

  // Phone: an arrow key's lens lets go after 4000 ms.
  useEffect(() => {
    if (!held) return undefined;
    const timer = setTimeout(() => setHeld(false), GD_LIST.hold.arrowKey);
    return () => clearTimeout(timer);
  }, [held, cursor]);

  const pressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const release = () => {
    if (pressTimer.current !== null) clearTimeout(pressTimer.current);
    pressTimer.current = null;
    setPressed(null);
  };
  useEffect(() => release, []);

  const rowAt = (index: number) => clientsRowAt(roster.pages, index);
  const selected = roster.count === 0 ? null : desktop ? (cursor ?? 0) : null;
  const lens = roster.count === 0 ? null : desktop ? selected : (pressed ?? (held ? cursor : null));

  /** The seam for the open-client move: pull request 2 flies the card from here; for now, plain navigation. */
  const open = (index: number) => {
    const row = rowAt(index);
    if (row !== null) router.push(`/clients/${row.id}`);
  };
  const select = (index: number) => {
    setCursor(index);
    const row = rowAt(index);
    if (row !== null) setSay(clientsSelectedLine(row, today));
  };
  const step = (by: 1 | -1) => {
    if (roster.count === 0) return null;
    const from = desktop ? (cursor ?? 0) : held && cursor !== null ? cursor : by === 1 ? -1 : 0;
    const to = Math.min(roster.count - 1, Math.max(0, from + by));
    select(to);
    setHeld(true);
    const { top, client } = store.get();
    const target = clientsScrollFor(to, layout, top, client === 0 ? layout.height : client);
    if (target !== null) scrollTo(target);
    return to;
  };
  const applySearch = (text: string) => {
    setTyped(text);
    setQ(text.trim());
  };

  useClientsKeys({
    enabled: mounted && !roster.failed,
    search,
    onSearch: () => search.current?.focus(),
    onStep: step,
    onOpen: () => {
      if (roster.count === 0) return;
      open(desktop ? (cursor ?? 0) : held && cursor !== null ? cursor : 0);
    },
    onEscape: () => {
      if (typed === '') search.current?.blur();
      else applySearch('');
    },
  });

  return {
    mounted,
    layout,
    desktop,
    reduced,
    look,
    theme,
    today,
    roster,
    // The prototype lifts the note 96 px off the bottom; the note part pads itself by 24 of them.
    noteBottom: insets.bottom + 72,
    /** First run: nobody at all (state 6). */
    firstRun: roster.counts !== null && roster.counts.all === 0 && q === '' && !roster.stale,
    typed,
    q,
    ...view,
    win: windowed,
    slow,
    pinned,
    selected,
    lens,
    say,
    refs: { scroller, search },
    store,
    listKey,
    rowAt,
    scrollTo,
    onScroll: (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
      raw.onScroll(e);
      store.set({
        top: contentOffset.y,
        height: contentSize.height,
        client: layoutMeasurement.height,
      });
      setPinned(gdPlatePinned(contentOffset.y, layout.titleHeight));
      // Any scroll cancels a pending row press (7.5).
      release();
    },
    onLayout: (e: LayoutChangeEvent) => {
      raw.onLayout(e);
      // The scrubber is in the page (hidden) before the first scroll, so its first showing fades like the rest.
      store.set({ ...store.get(), client: e.nativeEvent.layout.height });
    },
    onType: (text: string) => {
      // A clear runs at once and says the count (8.1).
      if (text === '') applySearch('');
      else setTyped(text);
    },
    onSubmit: () => {
      if (typed.trim() !== q) applySearch(typed);
      else if (roster.count > 0)
        open(desktop ? (cursor ?? 0) : held && cursor !== null ? cursor : 0);
    },
    onChip: (id: string) => {
      const show = id as ClientsShow;
      setView((v) => ({ ...v, show }));
      if (roster.counts !== null) setSay(clientsCountLine(roster.counts[show], q));
    },
    onSort: () => {
      const sort: ClientsSort = view.sort === 'status' ? 'name' : 'status';
      setView((v) => ({ ...v, sort }));
      setSay(`Order: ${CLIENTS_SORT[sort]}`);
    },
    onRow: (index: number) => {
      if (!desktop || index === selected) open(index);
      else select(index);
    },
    // Phone: a pressed row brings the lens under it, 70 ms in under a finger (7.2).
    onRowDown: (index: number) => {
      if (desktop) return;
      release();
      pressTimer.current = setTimeout(() => setPressed(index), GD_LIST.touchPressDelayMs);
    },
    onRowUp: release,
    onNew: () => router.push('/clients/new'),
    navigate: (href: string) => router.push(href),
  };
};

export type ClientsScreenModel = ReturnType<typeof useClientsScreen>;
