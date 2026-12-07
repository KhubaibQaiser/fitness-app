import { GD_RADIUS } from './radii';
import { GD_PRIMARY_SHADOW } from './shadows';

/**
 * The numbers of the shared controls (shared design.md sections 9.1, 9.2, 9.3, 9.7 and 9.8), as data, so
 * the components hold none of their own and `gd-controls-spec.test.ts` can compare each with the doc.
 */

export type GdSegmentedVariant = 'full' | 'switch' | 'phoneQuiet' | 'dockPhone' | 'dockDesktop';

export type GdSegmentedSpec = {
  /** The container's padding, all sides. */
  padding: number;
  trackRadius: number;
  thumbRadius: number;
  buttonMinHeight: number;
  buttonRadius: number;
  /** Side padding of a button. */
  buttonPadX: number;
  /** Gap inside a button: between icon and label, or label and count. */
  gap: number;
  direction: 'row' | 'column';
  /** The type role of the label (`gdTextStyle`). */
  role: 'segmentedLabel' | 'switchLabel' | 'filterTabLabel' | 'dockLabel';
  /** Extra touch height above and below a button (the quiet tabs keep 44 px through it). */
  hitSlopY: number;
  /** The container's glass: far, or the dock's mid glass wearing the `g1` tint (9.3). */
  depth: 'far' | 'mid';
  tint: 'g1' | undefined;
  /** The phone's quiet tabs have only the inset edge, no outer shadow (today.html line 164). */
  flat: boolean;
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
    role: 'segmentedLabel',
    hitSlopY: 0,
    depth: 'far',
    tint: undefined,
    flat: false,
  },
  /** Auth's light and dark switch (auth 5.6): the full control with its own label role, 14 px at every width. */
  switch: {
    padding: 4,
    trackRadius: GD_RADIUS.segmented.track,
    thumbRadius: GD_RADIUS.segmented.thumb,
    buttonMinHeight: 44,
    buttonRadius: GD_RADIUS.segmented.thumb,
    buttonPadX: 14,
    gap: 6,
    direction: 'row',
    role: 'switchLabel',
    hitSlopY: 0,
    depth: 'far',
    tint: undefined,
    flat: false,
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
    role: 'filterTabLabel',
    hitSlopY: 6,
    depth: 'far',
    tint: undefined,
    flat: true,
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
    role: 'dockLabel',
    hitSlopY: 0,
    depth: 'mid',
    tint: 'g1',
    flat: false,
  },
  dockDesktop: {
    padding: 4,
    trackRadius: GD_RADIUS.dockDesktop.track,
    thumbRadius: GD_RADIUS.dockDesktop.thumb,
    buttonMinHeight: 72,
    buttonRadius: 24,
    buttonPadX: 0,
    gap: 4,
    direction: 'column',
    role: 'dockLabel',
    hitSlopY: 0,
    depth: 'mid',
    tint: 'g1',
    flat: false,
  },
};

/** The dock's place and size (9.3). */
export const GD_DOCK = {
  phone: { maxWidth: 360, sideMargin: 16, aboveSafeArea: 12, height: 64 },
  desktop: { width: 84, edge: 28, edgeCompact: 16, height: 296 },
  zIndex: 20,
  /** The phone screen keeps this much clear under its content, plus the bottom safe area. */
  clearBelowPhone: 84,
  /** The entrance starts this long after the screen's own (ms). */
  entranceDelayMs: 120,
  entranceOffsetPx: 24,
} as const;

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
  /** Today's cleared-day "Open Clients": 48 tall, `0 20px` (today.html `.hero-go`). */
  hero: { height: 48, padX: 20 },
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
