import { GD_RADIUS } from './radii';
import { GD_PRIMARY_SHADOW } from './shadows';

/**
 * The numbers of the shared controls (shared design.md sections 9.1, 9.2, 9.3, 9.7, 9.8 and 9.33), as data, so
 * the components hold none of their own and `gd-controls-spec.test.ts` can compare each with the doc.
 */

export type GdSegmentedVariant =
  | 'full'
  | 'phoneQuiet'
  | 'dockPhone'
  | 'sidebar'
  | 'chips'
  | 'plate'
  | 'section'
  | 'sectionWide'
  | 'range';

export type GdSegmentedSpec = {
  /** The container's padding, all sides. */
  padding: number;
  /** A larger top padding (the sidebar keeps 84 for the brand, 9.33); else `padding`. */
  padTop?: number;
  /** Gap between buttons. */
  trackGap: number;
  trackRadius: number;
  thumbRadius: number;
  buttonMinHeight: number;
  buttonRadius: number;
  /** Side padding of a button. */
  buttonPadX: number;
  /** Gap inside a button: between icon and label, or label and count. */
  gap: number;
  direction: 'row' | 'column';
  /** Inside a button: centred in a row, an icon stacked over its label (the phone dock), or a row from its start (the sidebar). */
  buttonAlign: 'center' | 'stacked' | 'row';
  /** The last button sits at the container's foot (`margin-top: auto`): the sidebar's Account. */
  lastAtFoot: boolean;
  /** The variant's own label size, line height 1, where it is not the role's (the sidebar's 15). */
  labelSize?: number;
  /** The type role of the label (`gdTextStyle`). */
  role: 'segmentedLabel' | 'filterTabLabel' | 'dockLabel' | 'chipLabel';
  /** Extra touch height above and below a button (the quiet tabs keep 44 px through it). */
  hitSlopY: number;
  /** The container's glass: far, the dock's mid glass wearing the `g1` tint (9.3), or none (the search plate's chips, 9.17). */
  depth: 'far' | 'mid' | 'none';
  /** Each button takes its label's width plus a share of the rest (`flex: 1 1 auto`), as the chips do. */
  grow: boolean;
  tint: 'g1' | undefined;
  /** The phone's quiet tabs have only the inset edge, no outer shadow (today.html line 164). */
  flat: boolean;
  /** With no glass, the control track's own fill: `field` with the `rule` ring (9.23). */
  fill?: 'field';
};

export const GD_SEGMENTED: Record<GdSegmentedVariant, GdSegmentedSpec> = {
  full: {
    padding: 4,
    trackRadius: GD_RADIUS.segmented.track,
    thumbRadius: GD_RADIUS.segmented.thumb,
    buttonMinHeight: 44,
    buttonRadius: GD_RADIUS.segmented.thumb,
    buttonPadX: 14,
    gap: 6,
    direction: 'row',
    buttonAlign: 'center',
    lastAtFoot: false,
    trackGap: 0,
    role: 'segmentedLabel',
    hitSlopY: 0,
    depth: 'far',
    tint: undefined,
    flat: false,
    grow: false,
  },
  phoneQuiet: {
    padding: 3,
    trackRadius: GD_RADIUS.filterTabs.track,
    thumbRadius: GD_RADIUS.filterTabs.thumb,
    buttonMinHeight: 34,
    buttonRadius: GD_RADIUS.filterTabs.thumb,
    buttonPadX: 6,
    gap: 6,
    direction: 'row',
    buttonAlign: 'center',
    lastAtFoot: false,
    trackGap: 0,
    role: 'filterTabLabel',
    hitSlopY: 6,
    depth: 'far',
    tint: undefined,
    flat: true,
    grow: false,
  },
  dockPhone: {
    padding: 4,
    trackRadius: GD_RADIUS.dockPhone.track,
    thumbRadius: GD_RADIUS.dockPhone.thumb,
    buttonMinHeight: 56,
    buttonRadius: GD_RADIUS.dockPhone.thumb,
    buttonPadX: 0,
    gap: 4,
    direction: 'row',
    buttonAlign: 'stacked',
    lastAtFoot: false,
    trackGap: 0,
    role: 'dockLabel',
    hitSlopY: 0,
    depth: 'mid',
    tint: 'g1',
    flat: false,
    grow: false,
  },
  /** The desktop sidebar (9.33): the dock's own element as a column of rows with words. */
  sidebar: {
    padding: 12,
    padTop: 84,
    trackGap: 4,
    trackRadius: GD_RADIUS.sidebar.track,
    thumbRadius: GD_RADIUS.sidebar.thumb,
    buttonMinHeight: 48,
    buttonRadius: GD_RADIUS.sidebar.thumb,
    buttonPadX: 14,
    gap: 12,
    direction: 'column',
    buttonAlign: 'row',
    lastAtFoot: true,
    labelSize: 15,
    role: 'dockLabel',
    hitSlopY: 0,
    depth: 'mid',
    tint: 'g1',
    flat: false,
    grow: false,
  },
  /** The search plate's chips (9.17): the plate is their glass; the thumb is concentric with its 24 radius at 4 px. */
  chips: {
    padding: 0,
    trackRadius: 20,
    thumbRadius: 20,
    buttonMinHeight: 36,
    buttonRadius: 20,
    buttonPadX: 6,
    gap: 6,
    direction: 'row',
    buttonAlign: 'center',
    lastAtFoot: false,
    trackGap: 0,
    role: 'chipLabel',
    hitSlopY: 4,
    depth: 'none',
    tint: undefined,
    flat: false,
    grow: true,
  },
  /** The filter plate holding the control (Tools 5.2, the Inbox's): far glass `g1` with no drop shadow, radius 24. */
  plate: {
    padding: 4,
    trackRadius: 24,
    thumbRadius: 20,
    buttonMinHeight: 44,
    buttonRadius: 20,
    buttonPadX: 6,
    gap: 6,
    direction: 'row',
    buttonAlign: 'center',
    lastAtFoot: false,
    trackGap: 0,
    role: 'segmentedLabel',
    hitSlopY: 0,
    depth: 'far',
    tint: undefined,
    flat: true,
    grow: false,
  },
  /** The section control inside a pane (9.23, Tools' choices): the `field` track, 34 tall, a 44 px touch area. */
  section: {
    padding: 3,
    trackRadius: GD_RADIUS.filterTabs.track,
    thumbRadius: GD_RADIUS.filterTabs.thumb,
    buttonMinHeight: 34,
    buttonRadius: GD_RADIUS.filterTabs.thumb,
    buttonPadX: 12,
    gap: 6,
    direction: 'row',
    buttonAlign: 'center',
    lastAtFoot: false,
    trackGap: 0,
    // Drawn at every width: Tools passes 13 on the phone and 14 from 1024 (9.23).
    role: 'segmentedLabel',
    hitSlopY: 5,
    depth: 'none',
    tint: undefined,
    flat: false,
    grow: false,
    fill: 'field',
  },
  /** The section control inside a pane from 1024 (9.23, the client page): as wide as its labels, 40 tall, 44 to touch. */
  sectionWide: {
    padding: 4,
    trackRadius: GD_RADIUS.segmented.track,
    thumbRadius: GD_RADIUS.segmented.thumb,
    buttonMinHeight: 40,
    buttonRadius: GD_RADIUS.segmented.thumb,
    buttonPadX: 18,
    gap: 6,
    direction: 'row',
    buttonAlign: 'center',
    lastAtFoot: false,
    trackGap: 0,
    role: 'segmentedLabel',
    labelSize: 14,
    hitSlopY: 2,
    depth: 'none',
    tint: undefined,
    flat: false,
    grow: false,
    fill: 'field',
  },
  /** The client page chart's range control (shared 9.18): 24 tall to look at, a 10 px overhang to 44 to touch, 12 px. */
  range: {
    padding: 2,
    trackRadius: 12,
    thumbRadius: 10,
    buttonMinHeight: 24,
    buttonRadius: 10,
    buttonPadX: 10,
    gap: 0,
    direction: 'row',
    buttonAlign: 'center',
    lastAtFoot: false,
    trackGap: 0,
    role: 'segmentedLabel',
    labelSize: 12,
    hitSlopY: 10,
    depth: 'none',
    tint: undefined,
    flat: false,
    grow: false,
    fill: 'field',
  },
};

/** The dock's place and size (9.3), and the sidebar it becomes from 1024 (9.33). */
export const GD_DOCK = {
  phone: { maxWidth: 360, sideMargin: 16, aboveSafeArea: 12, height: 64 },
  /** 216 wide, 16 from the window's left, top and bottom; the brand over its top padding. */
  sidebar: {
    width: 216,
    /** The compact sidebar (9.33, added): icons only. */
    compactWidth: 64,
    inset: 16,
    brand: { start: 42, top: 44, zIndex: 21 },
  },
  zIndex: 20,
  /** The phone screen keeps this much clear under its content, plus the bottom safe area. */
  clearBelowPhone: 84,
  /** The entrance starts this long after the screen's own (ms). */
  entranceDelayMs: 120,
  entranceOffsetPx: 24,
} as const;

/**
 * The gap every phone screen header keeps below the top safe area, so it clears the status bar's glass (shared 11;
 * owner ruling, 2026-12-11). Apple gives no number for it.
 */
export const GD_STATUS_BAR_GAP = 18;

/**
 * Web: the phone header's whole top clearance (safe area plus the gap), published once as `--gd-top-clear` on every
 * Glass Deck surface (`web-vars.ts`). Native and JS layouts get the same sum from `useGdTopClear`.
 */
export const GD_TOP_CLEAR_CSS = `calc(env(safe-area-inset-top,0px) + ${GD_STATUS_BAR_GAP}px)`;

/** The desktop shell's content edges (9.33): the page padding, the header block, the gutter between columns. */
export const GD_SHELL = {
  pad: { top: 24, end: 16, bottom: 24, start: 248 },
  headerHeight: 76,
  gutter: 16,
  gutterWide: 24,
  wideMinPx: 1440,
} as const;

/**
 * Where the content starts (9.33): the sidebar's inset, width and the 16 px gap past it. 248 with the full
 * sidebar, 96 with the compact one.
 */
export const gdContentStart = (compact: boolean): number =>
  GD_DOCK.sidebar.inset +
  (compact ? GD_DOCK.sidebar.compactWidth : GD_DOCK.sidebar.width) +
  GD_SHELL.gutter;

/** The sidebar toggle's touch target: the 44 pt rule, with the 28 px disc inside it. */
export const GD_SIDEBAR_TOGGLE_TARGET = 44;

/**
 * Where the sidebar toggle sits (9.33), inside the sidebar's top row: beside the brand at the row's end when
 * open, centred over the icon column when compact. Its centre is the brand's (its top plus half its 24 line).
 */
export const gdSidebarTogglePlace = (compact: boolean): { start: number; top: number } => {
  const { inset, width, compactWidth, brand } = GD_DOCK.sidebar;
  return {
    start: compact
      ? inset + (compactWidth - GD_SIDEBAR_TOGGLE_TARGET) / 2
      : inset + width - 12 - GD_SIDEBAR_TOGGLE_TARGET,
    top: brand.top + 12 - GD_SIDEBAR_TOGGLE_TARGET / 2,
  };
};

export const gdShellGutter = (windowWidth: number): number =>
  windowWidth >= GD_SHELL.wideMinPx ? GD_SHELL.gutterWide : GD_SHELL.gutter;

/** The Inbox count on the dock (9.3): the token badge's lens holding a number. */
export const GD_DOCK_BADGE = {
  height: 18,
  minWidth: 18,
  padX: 5,
  radius: 9,
  fontSize: 11,
  lineHeight: 18,
  weight: 650,
  /** On the phone dock: from the 22 px icon's top left. In the sidebar it sits at the row's end. */
  onIcon: { start: 13, top: -6 },
  /** It arrives from this scale, and pops to `pop.scale` at `pop.at` of `pop.ms` when the number rises. */
  scaleFrom: 0.4,
  pop: { scale: 1.16, at: 0.35, ms: 420 },
} as const;

/** The count's words (9.3): the number, "99+" above 99; none at 0 or while the pulse has not answered. */
export const gdDockBadge = (unread: number | undefined): string | null =>
  unread === undefined || unread <= 0 ? null : unread > 99 ? '99+' : String(unread);

/** Whether the count's words went up (9.3: it pops then); "99+" stands above every number. */
export const gdDockBadgeRose = (before: string | null, after: string | null): boolean => {
  if (before === null || after === null) return false;
  const n = (words: string) => (words === '99+' ? 100 : Number(words));
  return n(after) > n(before);
};

/** The Inbox item's accessible name (9.3). */
export const gdInboxName = (unread: number | undefined): string =>
  unread === undefined || unread <= 0
    ? 'Inbox'
    : unread > 99
      ? 'Inbox, more than 99 unread'
      : `Inbox, ${unread} unread`;

/** Buttons (9.2). */
export const GD_BUTTON = {
  actHeight: 56,
  actRadius: GD_RADIUS.well,
  actGap: 8,
  /** The phone Today row's action buttons. */
  todayRowHeight: 46,
  todayRowRadius: GD_RADIUS.phoneAction,
  disabledOpacity: 0.4,
  btn2: { minHeight: 48, padX: 24, radius: GD_RADIUS.well },
  /**
   * Today's cleared-day "Open Clients": `0 20px` (today.html `.hero-go`), 56 tall as both drawings draw it
   * (their `.act` height comes after `.hero-go`'s 48 and wins).
   */
  hero: { height: 56, padX: 20 },
  /** A screen's primary in its header ("New client"): 40 tall (a 44 px touch area through the caller's overhang). */
  header: {
    height: 40,
    radius: 14,
    padStart: 10,
    padEnd: 14,
    gap: 6,
    type: { size: 14, line: 20 },
  },
  /** The primary's two shadow layers (`shadows.ts`: literal colours live in the token files). */
  primaryShadow: GD_PRIMARY_SHADOW,
  /** The primary's arrow moves this far on hover (pointer devices), over 240 ms on `out`. */
  arrowHoverPx: 3,
} as const;

/** The empty-state note (9.7). */
export const GD_EMPTY_NOTE = {
  padding: { phone: 24, desktop: 32 },
  discSize: 56,
  discToTitle: 16,
  titleToLine: 4,
  lineToButton: 20,
  /** `max-width` of the line, in characters (web; native has no `ch`). */
  lineMaxChars: 30,
  /** Entrance: scale from this to 1. */
  scaleFrom: 0.96,
  /** In the flow of a pane (9.27, the client page's `.mt`): its padding and a 32-character line. */
  inFlow: { paddingTop: 32, paddingHorizontal: 16, paddingBottom: 24, lineMaxChars: 32 },
} as const;

/** Skeletons (9.8). */
export const GD_SKELETON = {
  radius: GD_RADIUS.skeletonBar,
  /** The breath: opacity to this and back, 1.3 s `ease-in-out`, alternating, forever. */
  breathOpacity: 0.35,
  breathMs: 1300,
  /** A control that needs data sits at this opacity with no pointer events while loading. */
  loadingControlOpacity: 0.4,
} as const;

/**
 * The round icon button (not in the doc as such; shared 9.21 is the header button with a 28 px seat). The touch
 * target is never under 44; the glass disc inside it is `seat`, which a caller passes (44 for the auth theme
 * toggle, 28 is 9.21's).
 */
export const GD_ICON_BUTTON = { target: 44 } as const;
