import { GD_PRESS_REDUCED_OPACITY } from './gd-motion';

/** The list tray, row, focus lens and waiting row, Clients' version (shared design.md section 9.16, ruling O200). */
export const GD_LIST = {
  /** `gapBelowPlate`: the space between a search or filter plate (or a header) and the tray under it. */
  tray: { radius: 28, padY: 8, padX: 8, gapBelowPlate: 12 },
  row: { phone: 68, desktop: 56, radius: 20, padStart: 12, padEnd: 16, gap: 12, disc: 40 },
  /** The status line: icon 14 px, gap 6. */
  status: { iconGap: 6 },
  /** The row's press is the shared press, but to .98; a touch waits this long before it shows. */
  pressScale: 0.98,
  touchPressDelayMs: 70,
  lens: {
    radius: 20,
    transformMs: 390,
    fadeMs: 240,
    reducedFadeMs: 120,
    lift: { x: 0, y: 10, blur: 24, spread: -14 },
  },
  /** How long a lens started by a timer stays, in ms. */
  hold: { arrowKey: 4000, flownBack: 700, closeReduced: 900 },
  waiting: {
    nameWidth: 0.58,
    nameHeight: 14,
    nameGap: 3,
    statusWidth: 0.36,
    statusHeight: 12,
    statusTop: 5,
    statusBottom: 3,
    radius: 7,
    fadeFrom: 0.3,
    fadeMs: 240,
  },
} as const;

export type GdListLayout = 'phone' | 'desktop';

export const gdRowHeight = (layout: GdListLayout): number => GD_LIST.row[layout];

/** The tray's height is known from the count: rows plus the 16 px of padding. No rows, no tray. */
export const gdTrayHeight = (count: number, layout: GdListLayout): number => {
  if (!Number.isInteger(count) || count < 0) throw new Error(`gdTrayHeight: bad count ${count}`);
  return count === 0 ? 0 : count * gdRowHeight(layout) + 2 * GD_LIST.tray.padY;
};

/** Row `i` sits at `i x row height` in the rows' container (the lens uses the same number as its `translateY`). */
export const gdRowOffset = (index: number, layout: GdListLayout): number => {
  if (!Number.isInteger(index) || index < 0) throw new Error(`gdRowOffset: bad index ${index}`);
  return index * gdRowHeight(layout);
};

/** Rows drawn beyond each edge of the view, so a fast scroll or a Tab to the next row finds it drawn. */
export const GD_LIST_OVERSCAN = 6;

/**
 * The rows a scrolled tray draws (O227): those in view plus `overscan` beyond each edge, `start` inclusive and
 * `end` exclusive. `trayScroll` is how far the tray's top has scrolled above the view; the rows begin under its
 * top padding. Fixed row heights make this pure arithmetic, the same on web and native.
 */
export const gdListWindow = (
  count: number,
  layout: GdListLayout,
  trayScroll: number,
  viewportHeight: number,
  overscan: number = GD_LIST_OVERSCAN,
): { start: number; end: number } => {
  if (!Number.isInteger(count) || count < 0) throw new Error(`gdListWindow: bad count ${count}`);
  if (!(viewportHeight >= 0)) throw new Error(`gdListWindow: bad viewport ${viewportHeight}`);
  const h = gdRowHeight(layout);
  const top = Math.max(0, trayScroll - GD_LIST.tray.padY);
  const first = Math.floor(top / h);
  const last = Math.ceil((top + viewportHeight) / h);
  return {
    start: Math.min(count, Math.max(0, first - overscan)),
    end: Math.min(count, last + overscan),
  };
};

/**
 * The row indexes to draw, in order: the window, plus rows pinned outside it (the selected row, the focused
 * row's neighbours). Pins that are null or past either end are dropped.
 */
export const gdDrawnRows = (
  win: { start: number; end: number },
  count: number,
  pinned: readonly (number | null)[],
): number[] => {
  const rows = new Set<number>();
  for (let i = win.start; i < win.end; i += 1) rows.add(i);
  for (const p of pinned) if (p !== null && Number.isInteger(p) && p >= 0 && p < count) rows.add(p);
  return [...rows].sort((a, b) => a - b);
};

/**
 * How the lens gets to its next row: it springs, unless it was off or the row is more than one viewport away,
 * when it cuts (only its opacity changes) so it never crosses a thousand rows on a spring.
 */
export const gdLensMove = (
  from: number | null,
  to: number,
  layout: GdListLayout,
  viewportHeight: number,
): 'spring' | 'cut' =>
  from === null || Math.abs(gdRowOffset(to, layout) - gdRowOffset(from, layout)) > viewportHeight
    ? 'cut'
    : 'spring';

export type GdLensHoldKind = keyof typeof GD_LIST.hold;

/** The lens state on a phone: pressed now, and a timer's hold until a time. */
export type GdLensState = { pressed: boolean; holdUntil: number };
export const GD_LENS_OFF: GdLensState = { pressed: false, holdUntil: 0 };

export type GdLensEvent =
  | { type: 'press' }
  | { type: 'release' }
  | { type: 'cancel' }
  | { type: 'scroll' }
  | { type: 'hold'; kind: GdLensHoldKind; now: number };

/** A press, release, cancel or scroll changes the press only; a timer's hold is not dropped by any of them. */
export const gdLensReduce = (state: GdLensState, event: GdLensEvent): GdLensState => {
  switch (event.type) {
    case 'press':
      return { ...state, pressed: true };
    case 'release':
    case 'cancel':
    case 'scroll':
      return state.pressed ? { ...state, pressed: false } : state;
    case 'hold':
      return { ...state, holdUntil: event.now + GD_LIST.hold[event.kind] };
    default: {
      const never: never = event;
      throw new Error(`gdLensReduce: unknown event ${JSON.stringify(never)}`);
    }
  }
};

/**
 * Whether the lens shows. Desktop: always, under the selected row, while the list shows clients.
 * Phone: while pressed, or until a timer's hold ends.
 */
export const gdLensOn = (
  layout: GdListLayout,
  state: GdLensState,
  now: number,
  hasSelection: boolean,
): boolean => (layout === 'desktop' ? hasSelection : state.pressed || now < state.holdUntil);

export type GdRowKind = 'flag' | 'overdue' | 'off' | 'due' | 'new' | 'ok';
type Color = 'flag' | 'over' | 'ink' | 'ink2' | 'inkSky';

/**
 * The status line of a row (9.16): its icon and colours, off and on the lens, light and dark. Icons: `flag`,
 * `clock` (overdue, due), `se` (off track); new and on track have none. Weight 500 for red flag, overdue
 * and off track.
 */
export const gdRowStatusLook = (kind: GdRowKind, onLens: boolean, dark: boolean) => {
  const icon = (
    { flag: 'flag', overdue: 'clock', off: 'se', due: 'clock', new: null, ok: null } as const
  )[kind];
  const own: Color =
    kind === 'flag' ? 'flag' : kind === 'overdue' || kind === 'off' ? 'over' : 'ink2';
  const strong = kind === 'flag' || kind === 'overdue' || kind === 'off';
  const keepsKind = strong && !dark;
  const base: Color = onLens ? 'ink' : 'ink2';
  return {
    icon,
    bold: strong,
    // Off the lens a status in a kind colour wears it; on the lens only light keeps it (dark words fall under 4.5:1).
    text: strong ? (onLens ? (keepsKind ? own : 'ink') : own) : base,
    iconColor: strong ? own : onLens ? 'ink' : 'ink2',
    // The trailing figure is `ink-sky` off the lens (O200), `ink` on it.
    figure: onLens ? 'ink' : 'inkSky',
  } as const;
};

/** A row's press: the shared press (9.2) but to .98, a wide row's 2%; reduced motion dims to .8 and never scales. */
export const gdRowPressLook = (pressed: boolean, reduced: boolean) =>
  reduced
    ? { scale: 1, opacity: pressed ? GD_PRESS_REDUCED_OPACITY : 1 }
    : { scale: pressed ? GD_LIST.pressScale : 1, opacity: 1 };
