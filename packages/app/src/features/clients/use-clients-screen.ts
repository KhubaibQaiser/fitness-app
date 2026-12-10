'use client';

import { useEffect, useRef, useState, useSyncExternalStore, type ComponentRef } from 'react';
import type {
  LayoutChangeEvent,
  NativeScrollEvent,
  NativeSyntheticEvent,
  ScrollView,
} from 'react-native';
import { useWindowDimensions } from 'react-native';
import { useRouter } from 'solito/navigation';
import type { RosterRow } from '@gymos/contracts';
import { storage, useGlassAccessibility, useSafeAreaInsets } from '@gymos/platform';
import {
  GD_LIST,
  GD_OPEN_MOVE,
  gdMoveLensHoldMs,
  gdPlatePinned,
  glassDeckLook,
  useGlassDeckMode,
  useReducedMotion,
} from '@gymos/ui';
import type { GdInputInstance } from '../../glass-deck/gd-field-types';
import { useGdListWindow } from '../../glass-deck/use-gd-list-window';
import { clientsAddressRead, clientsAddressWrite } from './clients-address';
import { clientsFocusAfterClose, clientsIndexOf } from './clients-card-data';
import {
  CLIENTS_PICK,
  CLIENTS_SORT,
  CLIENTS_WORDS,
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
  clientsMark,
  clientsMarked,
} from './clients-kept';
import { clientsLayout, clientsPaneBox, clientsResetTop, clientsScrollFor } from './clients-layout';
import { CLIENTS_MOTION, CLIENTS_STAGE } from './clients-motion';
import { clientsRowAt } from './clients-pages';
import { createClientsScrollStore } from './clients-scroll-store';
import {
  clientsClosingNow,
  clientsSwitchSet,
  clientsSwitchSettle,
  clientsSwitchSubscribe,
} from './clients-switch';
import { useClientsChipCounts } from './use-clients-chip-counts';
import { CLIENTS_COLUMN_ID, clientsRowDomId, useClientsKeys } from './use-clients-keys';
import { useClientsRoster } from './use-clients-roster';
import { useClientsWheel } from './use-clients-wheel';

/** The open-client move in flight (shared 9.20): which way, and the client's row and place. */
export type ClientsMove = { dir: 'open' | 'back'; index: number; row: RosterRow };

// Two frames: the first lets a scroll move the drawn window, the second finds the row it drew.
const focusRow = (index: number) =>
  requestAnimationFrame(() =>
    requestAnimationFrame(() =>
      document
        .getElementById(clientsRowDomId(index))
        ?.querySelector<HTMLElement>('[role="button"]')
        ?.focus({ preventScroll: true }),
    ),
  );

/**
 * If the client's page has not replaced the list this long after the route was asked for, the navigation did
 * not land: the list comes back. ponytail: a fixed wait; a first visit to a page that compiles slowly in dev
 * can outlast it and show the list again before the page lands.
 */
const LAND_WAIT_MS = 5000;

const PICK_WORDS = `${CLIENTS_PICK.title}. ${CLIENTS_PICK.line}`;

const localDay = (): string => {
  const d = new Date();
  const two = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
};

/**
 * The Clients roster's whole model (design.md 3 to 9): what is asked for, what is drawn, the keys, the words said.
 * `openId` is the client whose page is open beside the list (desktop, client page design.md 3.2, 7.4), else null.
 */
export const useClientsScreen = (openId: string | null = null) => {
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
  // Reached by the browser's Back from a client's page: that client's back move is owed (7.8, open point 17).
  const [owed, setOwed] = useState<string | null>(null);
  const [returning, setReturning] = useState(false);
  // The column is faded out and inert while a client is open (shared 9.20).
  const [away, setAway] = useState(false);
  const [move, setMove] = useState<ClientsMove | null>(null);
  // The client the list came back from: its card is shown drawn, as it was left, until the selection moves (7.8).
  const [backId, setBackId] = useState<string | null>(null);
  // One open at a time: two quick Enters, or a click and an Enter, navigate once.
  const opening = useRef(false);
  const landTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (landTimer.current !== null) clearTimeout(landTimer.current);
    },
    [],
  );
  // Desktop: a page open beside the list (client page design.md 3.2); the client chosen in place, until its route lands (7.4).
  const paged = desktop && openId !== null;
  const [goingTo, setGoingTo] = useState<string | null>(null);
  const switchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (switchTimer.current !== null) clearTimeout(switchTimer.current);
      // Leaving Clients before the switch landed: nothing may say a page is leaving or arrived in place later.
      clientsSwitchSet(null);
    },
    [],
  );
  useEffect(() => {
    const column = document.getElementById(CLIENTS_COLUMN_ID);
    // Desktop: the roster stays visible and usable while a client is open (O207 item 8).
    if (column !== null) column.inert = away && !desktop;
  }, [away, mounted, desktop]);
  useEffect(() => {
    setView(clientsAddressRead(window.location.hash));
    setToday(localDay());
    setLastCounts(clientsCountsRead(storage.getItem(CLIENTS_COUNTS_KEY)));
    // Mounted beside a client's page (an address on desktop): that page's entry and keep are its own.
    if (openId !== null) {
      setMounted(true);
      return;
    }
    // The browser's Back landed on the entry a client was opened from: the back move is owed.
    const marked = clientsMarked(window.history.state);
    if (marked !== null) window.history.replaceState(clientsMark(window.history.state, null), '');
    if (back !== null && marked === back.openId) {
      setOwed(marked);
      setBackId(marked);
      setReturning(true);
      setAway(true);
    }
    clientsForget();
    setMounted(true);
  }, []);
  useEffect(() => {
    // A client's page owns the address while it is open; the list writes its own when the page closes.
    if (!mounted || openId !== null) return;
    // Replaced in place: the chip and the order add no Back steps (8.3).
    window.history.replaceState(
      window.history.state,
      '',
      `${window.location.pathname}${window.location.search}${clientsAddressWrite(view)}`,
    );
  }, [mounted, view, openId]);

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
  // Desktop: the selection is the open client (or the one being opened); on arrival nothing is selected.
  const selected =
    roster.count === 0 || !desktop ? null : clientsIndexOf(roster.pages, goingTo ?? openId);

  // The address moved (client page design.md 7.2 to 7.4): a page landed beside the list, another client's page
  // replaced it, or the page closed. Adjusted while rendering, so the frame the page lands in already has its lens.
  const [openWas, setOpenWas] = useState(openId);
  const [closed, setClosed] = useState<string | null>(null);
  if (openWas !== openId) {
    setOpenWas(openId);
    if (openId !== null) {
      // Only the client that landed ends the lens's trip; a later choice (still pending) keeps it.
      if (goingTo === openId) setGoingTo(null);
      setMove(null);
      setAway(false);
    } else if (desktop) {
      // The page closed within the swap delay: the pending replace must not reopen it.
      if (switchTimer.current !== null) clearTimeout(switchTimer.current);
      switchTimer.current = null;
      setGoingTo(null);
      setClosed(openWas);
    }
  }
  useEffect(() => {
    clientsSwitchSettle(openId, goingTo);
    if (openId === null) return;
    // The open landed: the fallback for a route that never lands is off, and a later open may run.
    if (landTimer.current !== null) clearTimeout(landTimer.current);
    landTimer.current = null;
    opening.current = false;
  }, [openId]);
  // Desktop with no page open (owner, 2026-12-10): the stage says to pick a client. It fades out as a page is
  // chosen, and back in as the open page starts to close.
  const closing = useSyncExternalStore(clientsSwitchSubscribe, clientsClosingNow, () => null);
  // With no rows (an empty list, no result) the list's own note says it all, and the stage stays empty.
  const listed = !roster.loading && !roster.failed && roster.count > 0;
  const pick = desktop && listed && ((!paged && goingTo === null) || (paged && closing === openId));
  // Said once when it first shows, and again when a page closes (below); not after each search.
  const pickSaid = useRef(false);
  useEffect(() => {
    if (!pick || pickSaid.current) return;
    pickSaid.current = true;
    setSay(PICK_WORDS);
  }, [pick]);
  const lens = roster.count === 0 ? null : desktop ? selected : (pressed ?? (held ? cursor : null));

  /** Back on the list: the row is brought into view and focus returns to it; the phone says so (7.8). */
  const land = (index: number, words = true) => {
    const { top, client } = store.get();
    const into = clientsScrollFor(index, layout, top, client === 0 ? layout.height : client);
    if (into !== null) scrollTo(into);
    focusRow(index);
    if (words) setSay(CLIENTS_WORDS.backToClients);
  };
  /** Phone: the lens waits under the row the card lands on (shared 9.20). */
  const holdLens = (index: number) => {
    if (desktop) return;
    release();
    setPressed(index);
    pressTimer.current = setTimeout(release, gdMoveLensHoldMs(layout.list, reduced));
  };
  /** Asks for the client's page; if it has not replaced the list after `LAND_WAIT_MS`, the list comes back. */
  const go = (id: string) => {
    router.push(`/clients/${id}`);
    landTimer.current = setTimeout(() => {
      opening.current = false;
      window.history.replaceState(clientsMark(window.history.state, null), '');
      setMove(null);
      setAway(false);
      setGoingTo(null);
    }, LAND_WAIT_MS);
  };
  /**
   * Desktop, a page open: another client's page replaces it in place (client page design.md 7.4). The lens moves
   * at once, the open page's content fades, and the route is replaced 120 ms in (at once under reduced motion), so
   * Back still closes the page (8.3) and only the last of quick changes is navigated to.
   */
  const switchTo = (index: number) => {
    const row = rowAt(index);
    if (row === null || openId === null || row.id === (goingTo ?? openId)) return;
    if (switchTimer.current !== null) clearTimeout(switchTimer.current);
    switchTimer.current = null;
    setCursor(index);
    if (row.id === openId) {
      // Back to the page still open before its replacement was navigated to: nothing leaves.
      setGoingTo(null);
      clientsSwitchSet(null);
      return;
    }
    setGoingTo(row.id);
    clientsSwitchSet({ from: openId, to: row.id });
    // The coming page marks its own entry from this keep, so its Back button can use the history (7.3).
    clientsKeep({ top: store.get().top, typed, cursor: index, openId: row.id });
    const replace = () => {
      switchTimer.current = null;
      router.replace(`/clients/${row.id}`);
    };
    if (reduced) replace();
    else switchTimer.current = setTimeout(replace, CLIENTS_STAGE.swap.atMs);
  };
  /**
   * Opens a client: on desktop (owner, 2026-12-10) the page comes in beside the list at once, with its own
   * arrival; on the phone the card flies from the row to the page's box first (7.7), then the route changes.
   */
  const open = (index: number) => {
    if (paged) {
      switchTo(index);
      return;
    }
    const row = rowAt(index);
    if (row === null || move !== null || away || opening.current) return;
    opening.current = true;
    window.history.replaceState(clientsMark(window.history.state, row.id), '');
    clientsKeep({ top: store.get().top, typed, cursor: desktop ? index : cursor, openId: row.id });
    if (desktop) {
      setGoingTo(row.id);
      go(row.id);
      return;
    }
    release();
    setAway(true);
    // Reduced motion: no move; the list and the stage fade out over 120 ms, then the route (7.11).
    if (reduced) landTimer.current = setTimeout(() => go(row.id), GD_OPEN_MOVE.reducedOpenFadeMs);
    else setMove({ dir: 'open', index, row });
  };
  /** The stage calls this when a move has run (or could not, and is a cut). */
  const onMoved = () => {
    if (move === null) return;
    // The opened card holds the page's box until the route swaps.
    if (move.dir === 'open') go(move.row.id);
    else {
      setMove(null);
      land(move.index);
    }
  };
  // Back by the browser, once the list is as it was left: the card flies back to its place (7.8).
  useEffect(() => {
    const id = owed;
    if (!mounted || id === null || !(settled || roster.failed)) return;
    setOwed(null);
    setReturning(false);
    setAway(false);
    // The roster could not be read: the list shows its own error, with no move.
    const index = roster.failed ? null : clientsIndexOf(roster.pages, id);
    const row = index === null ? null : rowAt(index);
    if (index === null || row === null) return;
    holdLens(index);
    // Reduced motion: a cut (7.11).
    if (reduced) land(index);
    else setMove({ dir: 'back', index, row });
  }, [mounted, settled, roster.failed, owed]);
  // Desktop, the page closed: the list's entry and keep are done with, and focus returns to the row that was open.
  useEffect(() => {
    if (closed === null) return;
    setClosed(null);
    window.history.replaceState(clientsMark(window.history.state, null), '');
    clientsForget();
    const focus = clientsFocusAfterClose(roster.pages, closed);
    if (focus === 'search') search.current?.focus();
    else land(focus.row, false);
    pickSaid.current = true;
    setSay(PICK_WORDS);
  }, [closed]);
  const select = (index: number) => {
    setCursor(index);
    setBackId(null);
    const row = rowAt(index);
    if (row !== null) setSay(clientsSelectedLine(row, today));
  };
  const step = (by: 1 | -1, fromRow: number | null) => {
    if (roster.count === 0) return null;
    const from =
      fromRow ??
      (desktop
        ? (selected ?? (by === 1 ? -1 : 0))
        : held && cursor !== null
          ? cursor
          : by === 1
            ? -1
            : 0);
    const to = Math.min(roster.count - 1, Math.max(0, from + by));
    // Desktop (owner, 2026-12-10): an arrow moves focus only; Enter, Space or a click opens the focused row.
    if (!desktop) {
      select(to);
      setHeld(true);
    }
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
    enabled: mounted && !roster.failed && move === null && !away,
    // With a page open the list's keys act only while focus is in the list; elsewhere the page's keys do.
    inColumnOnly: paged,
    focusRows: desktop,
    search,
    onSearch: () => search.current?.focus(),
    onStep: step,
    onOpen: () => {
      // Desktop: nothing is selected to open; a row opens by its own Enter, Space or click.
      if (roster.count === 0 || desktop) return;
      open(held && cursor !== null ? cursor : 0);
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
    move,
    away,
    /** Desktop: a client's page is open beside the list. */
    paged,
    /** Desktop: no page open, so the stage shows "No client selected". */
    pick,
    /** Desktop: the box the client's page takes beside the column. */
    pane: clientsPaneBox(layout, width, height),
    backId,
    returning,
    onMoved,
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
      else if (roster.count > 0 && !desktop) open(held && cursor !== null ? cursor : 0);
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
    onRow: open,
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
