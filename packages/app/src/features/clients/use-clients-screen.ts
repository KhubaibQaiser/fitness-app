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
import { storage, useGlassAccessibility, useSafeAreaInsets } from '@gymos/platform';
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
import {
  CLIENTS_COUNTS_KEY,
  clientsCountsRead,
  clientsCountsWrite,
  clientsForget,
  clientsKeep,
  clientsKept,
} from './clients-kept';
import { clientsLayout, clientsResetTop, clientsScrollFor } from './clients-layout';
import { CLIENTS_MOTION } from './clients-motion';
import { clientsRowAt } from './clients-pages';
import { createClientsScrollStore } from './clients-scroll-store';
import { useClientsChipCounts } from './use-clients-chip-counts';
import { useClientsKeys } from './use-clients-keys';
import { useClientsRoster } from './use-clients-roster';
import { useClientsWheel } from './use-clients-wheel';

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
  // Back from a client's page the list starts as it was left: the search, the cursor, and (once its rows are
  // drawn) where it was scrolled (section 4). Nothing is drawn before `mounted`, so the server's markup agrees.
  const [back] = useState(clientsKept);
  const [typed, setTyped] = useState(back?.typed ?? '');
  const [q, setQ] = useState(back?.typed.trim() ?? '');
  const [view, setView] = useState<{ show: ClientsShow; sort: ClientsSort }>({
    show: 'all',
    sort: 'status',
  });
  const [lastCounts, setLastCounts] = useState<Record<ClientsShow, number> | null>(null);
  const [cursor, setCursor] = useState<number | null>(back?.cursor ?? null);
  const backTo = useRef<number | null>(back?.top ?? null);
  useEffect(() => {
    setView(clientsAddressRead(window.location.hash));
    setToday(localDay());
    setLastCounts(clientsCountsRead(storage.getItem(CLIENTS_COUNTS_KEY)));
    clientsForget();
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
  const [held, setHeld] = useState(false);
  const [pressed, setPressed] = useState<number | null>(null);
  const [pinned, setPinned] = useState(false);

  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const search = useRef<GdInputInstance>(null);
  // Desktop: the title row, the plate and the sort line, fixed over the tray's own scroller.
  const head = useRef<unknown>(null);
  useClientsWheel(head, scroller, mounted && desktop);
  const [store] = useState(createClientsScrollStore);

  // The window is asked for before the count is known (the count comes with the rows), then held inside it.
  // `useGdListWindow` measures from the tray's top and is handed the scroller's offset. On desktop that is the
  // tray's own scroller, so the two agree; on the phone the column's offset is further along by the title, the
  // plate and the sort line (three or four rows): its overscan of six covers that.
  const raw = useGdListWindow(Number.MAX_SAFE_INTEGER, layout.list, layout.height);
  // A jump moves the window with it, so the rows (or waiting rows) at the new place are there at once.
  const scrollTo = (top: number) => {
    raw.moveTo(top);
    scroller.current?.scrollTo({ y: top, animated: false });
  };
  const roster = useClientsRoster({ q, ...view }, raw);
  const windowed = {
    start: Math.min(roster.count, raw.start),
    end: Math.min(roster.count, raw.end),
  };

  const key = `${q}|${view.show}|${view.sort}`;
  // The count is said for a new search or chip; a new order says its own name and not the count again (9.2).
  const countKey = `${q}|${view.show}`;
  const settled = !roster.loading && !roster.failed && !roster.stale;
  // The result set on screen: it changes in the very render its rows first draw, so their motion starts with them.
  const shown = useRef<string | null>(null);
  if (settled) shown.current = key;
  const listKey = shown.current;
  // Crossing 1024 swaps the scroller (the column's for the tray's own): the new one starts at its top.
  useEffect(() => {
    raw.moveTo(0);
    store.set({ ...store.get(), top: 0 });
    setPinned(false);
  }, [desktop]);
  // A new result set starts at its top (on the phone the plate still pinned, section 4); the selection starts over.
  const reset = useRef<string | null>(null);
  useEffect(() => {
    const first = reset.current === null;
    reset.current = listKey;
    if (first || listKey === null) return;
    const top = clientsResetTop(layout);
    if (store.get().top > top) scrollTo(top);
    setCursor(null);
    setHeld(false);
    // Only when the answer for a new result set lands.
  }, [listKey]);
  useEffect(() => {
    if (!mounted || !settled || backTo.current === null) return;
    scrollTo(backTo.current);
    backTo.current = null;
  }, [mounted, settled]);
  // The whole roster's counts are remembered, so the next load's hidden counts take their width (state 1).
  const counts = roster.stale ? null : roster.counts;
  useEffect(() => {
    if (counts !== null && q === '')
      storage.setItem(CLIENTS_COUNTS_KEY, clientsCountsWrite(counts));
  }, [counts, q]);

  // 600 ms after the search settles on an answer, the count is said (9.2).
  const saidFor = useRef(countKey);
  useEffect(() => {
    if (!settled || saidFor.current === countKey) return undefined;
    const timer = setTimeout(() => {
      saidFor.current = countKey;
      setSay(clientsCountLine(roster.count, q));
    }, CLIENTS_MOTION.announceAfterMs);
    return () => clearTimeout(timer);
  }, [settled, countKey, roster.count, q]);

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
    if (row === null) return;
    clientsKeep({ top: store.get().top, typed, cursor });
    router.push(`/clients/${row.id}`);
  };
  const select = (index: number) => {
    setCursor(index);
    const row = rowAt(index);
    if (row !== null) setSay(clientsSelectedLine(row, today));
  };
  const step = (by: 1 | -1, fromRow: number | null) => {
    if (roster.count === 0) return null;
    const from =
      fromRow ?? (desktop ? (cursor ?? 0) : held && cursor !== null ? cursor : by === 1 ? -1 : 0);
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

  const chips = useClientsChipCounts(roster.counts, lastCounts);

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
    /** The chips' counts, and whether they are hidden (loading). */
    chips,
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
    refs: { scroller, search, head },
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
      // Desktop: nothing passes under the plate, so it stays at rest.
      setPinned(!desktop && gdPlatePinned(contentOffset.y, layout.titleHeight));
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
