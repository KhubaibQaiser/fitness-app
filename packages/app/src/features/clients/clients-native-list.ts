import { GD_LIST, gdRowHeight } from '@gymos/ui';
import {
  clientsListTop,
  clientsTitleHeight,
  clientsTrayTop,
  type ClientsLayout,
} from './clients-layout';

/**
 * The native roster's list geometry (design.md 3.1, 4). The list fills the screen and starts its content at the
 * column's top, so its scroll offset is the web column's: what `useClientsScreen` measures and asks for holds
 * unchanged. The head is the title row, the room the floating plate takes, the gap under it and the tray's top
 * padding; the rows follow at fixed heights (O409 Q13).
 */
export const clientsNativeHead = (l: ClientsLayout): { height: number; trayTop: number } => ({
  height: clientsListTop(l),
  trayTop: clientsTrayTop(l),
});

/**
 * The tray's top from the list's foot (the end line's box), which follows the last row: the foot is drawn behind
 * the rows while the head, which holds the plate, is drawn over them.
 */
export const clientsNativeTrayFromEnd = (l: ClientsLayout, count: number): number =>
  -(GD_LIST.tray.padY + count * gdRowHeight(l.list));

/** A row's place for `FlatList`'s `getItemLayout`: from the content's top, the column's top padding included. */
export const clientsNativeItem = (
  l: ClientsLayout,
  index: number,
): { length: number; offset: number; index: number } => {
  const length = gdRowHeight(l.list);
  return { length, offset: l.top + clientsListTop(l) + index * length, index };
};

/**
 * The plate sits in the list's head under the title row and scrolls with it; once the title row has gone it is
 * held at the column's top by moving it down as far as the content moved past that (the web plate's
 * `position: sticky`, design.md 4). A pull past the top takes it along.
 */
export const clientsPlateHold = (offset: number, titleHeight: number): number => {
  'worklet';
  return Math.max(0, offset - titleHeight);
};

/** A client keeps its row by id; a place still waiting for its page is keyed by where it is. */
export const clientsNativeKey = (index: number, row: { id: string } | null): string =>
  row === null ? `waiting-${index}` : row.id;

/** The tray's side padding: the rows sit inside it edge to edge (shared 9.16). */
export const CLIENTS_NATIVE_ROW_INSET = GD_LIST.tray.padX;

/** The fade's height under the safe area. */
const CLIENTS_STATUS_VEIL_FADE = 12;

/**
 * The soft veil over the status bar (owner, 2026-12-20, "Add a soft veil"; design.md 3.6, O409 Q7): rows that
 * scroll under the status bar sit under it. Solid over the safe area, then clear 12 pt below it, at the column's
 * top, where the pinned plate starts, so it never covers the plate. `solidTo` is where the fade begins, as a share
 * of the height.
 */
export const clientsNativeStatusVeil = (l: ClientsLayout): { height: number; solidTo: number } => ({
  height: l.top,
  solidTo: (l.top - CLIENTS_STATUS_VEIL_FADE) / l.top,
});

/** What the native roster draws (design.md 6), in the web's order (`clients-screen-browser.tsx`, `clients-column.tsx`). */
export type ClientsNativeShows = 'note' | 'loading' | 'chipNote' | 'rows';

/**
 * A failed first load or a first run: the full-screen note over a bare column (states 6, 7). Loading: the
 * roster's own waiting rows (state 1). Nobody in the answer: the note under the plate (states 8 to 10). Else the
 * rows. `rows` is how many places the list holds.
 */
export const clientsNativeShows = (s: {
  failed: boolean;
  firstRun: boolean;
  loading: boolean;
  count: number;
  loadingRows: number;
}): { shows: ClientsNativeShows; rows: number } => {
  if (s.failed || s.firstRun) return { shows: 'note', rows: 0 };
  if (s.loading) return { shows: 'loading', rows: s.loadingRows };
  if (s.count === 0) return { shows: 'chipNote', rows: 0 };
  return { shows: 'rows', rows: s.count };
};

/**
 * The full-screen note's box (states 6, 7): the web centres it on the whole screen less `noteBottom`. Here it
 * starts under the title row, so the row's "New client" (kept on a failed load) is not covered, and the same
 * height is taken off its bottom, so its middle stays where the web's is.
 */
export const clientsNativeNoteBox = (
  l: ClientsLayout,
  firstRun: boolean,
  noteBottom: number,
): { top: number; paddingBottom: number } => {
  const top = l.top + clientsTitleHeight(l, !firstRun);
  return { top, paddingBottom: noteBottom + top };
};

/**
 * The client whose hub is pushed over the roster, from the path (O409 Q9), at any depth of the hub's stack; null
 * on the roster itself and on intake. The shared model takes it as its `openId`: the open lands when it appears,
 * and the way back (the row brought into view, the lens under it, "Back to clients.") runs when it goes.
 */
export const clientsNativeOpenId = (pathname: string): string | null => {
  const id = /^\/clients\/([^/]+)/.exec(pathname)?.[1];
  return id === undefined || id === 'new' ? null : id;
};
