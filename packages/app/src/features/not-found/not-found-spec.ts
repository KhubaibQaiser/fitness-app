import {
  cssBezier,
  GD_BEZIER,
  GD_MS,
  gdSpringCurve,
  gdSpringEasing,
  type GdBreakpoint,
  type GdKeyframe,
} from '@gymos/ui';

/** The 404's words (inbox design.md 5.12, 5.13). */
export const NOT_FOUND_COPY = {
  title: "This screen isn't on the roster",
  line: "The page doesn't exist, or it was moved.",
  wordmark: 'GymOS',
} as const;

/** The deck with its top card missing (5.12): two far-glass cards clipped to a strip, and the dashed place. */
export const NOT_FOUND_DECK = {
  radius: 24,
  back: { y: -20, scale: 0.89, strip: 11.2 },
  middle: { y: -10, scale: 0.945, strip: 10.6 },
  dash: { width: 1.5, opacity: 0.45 },
} as const;

/** The area's padding on its other sides, and the gap between the buttons. */
export const NOT_FOUND_PAD = 24;
export const NOT_FOUND_BUTTON_GAP = 8;
/** The phone dock's height above the bottom safe area (5.12: `safe-b + 84px`). */
const DOCK_CLEARANCE = 84;

export type NotFoundAction = {
  label: string;
  kind: 'btn2' | 'btnq';
  href: '/' | '/clients' | '/login';
};

/** The ways back (5.12 to 5.14): Today and Clients signed in; only sign in signed out (v1 choice 12, O257). */
export const notFoundActions = (signedIn: boolean): readonly NotFoundAction[] =>
  signedIn
    ? [
        { label: 'Back to Today', kind: 'btn2', href: '/' },
        { label: 'View clients', kind: 'btnq', href: '/clients' },
      ]
    : [{ label: 'Go to sign in', kind: 'btn2', href: '/login' }];

type Insets = { top: number; bottom: number };

/** Where the 404 is drawn: the whole window's frame (the default), or inside the old panel's `main` (O365). */
export type NotFoundPlacement = 'window' | 'panel';

/**
 * Where the area sits (5.12, 5.13): signed in, between the safe area and the phone dock, or right of the
 * sidebar from 1024; signed out, down to the bottom with 76 above the content (from 1024 the whole window, 92).
 */
export const notFoundArea = (breakpoint: GdBreakpoint, signedIn: boolean, insets: Insets) => {
  if (breakpoint === 'phone')
    return {
      top: insets.top,
      bottom: signedIn ? insets.bottom + DOCK_CLEARANCE : 0,
      start: 0,
      end: 0,
      paddingTop: signedIn ? NOT_FOUND_PAD : 76,
    };
  if (!signedIn) return { top: 0, bottom: 0, start: 0, end: 0, paddingTop: 92 };
  return breakpoint === 'desktop'
    ? { top: 0, bottom: 0, start: 136, end: 32, paddingTop: NOT_FOUND_PAD }
    : { top: 0, bottom: 0, start: 116, end: 24, paddingTop: NOT_FOUND_PAD };
};

/**
 * Where the area sits inside the old panel's `main` (O365). The panel frame already clears the sidebar and the phone
 * dock, but its `main` runs under the top bar (the bar overlays it), so the area starts below the bar and its safe-area
 * inset and clears nothing else. `topBarPx` is the bar's height at this width (`shell-styles`).
 */
export const notFoundPanelArea = (topBarPx: number, insets: Insets) => ({
  top: insets.top + topBarPx,
  bottom: 0,
  start: 0,
  end: 0,
  paddingTop: NOT_FOUND_PAD,
});

/** The signed-out wordmark (5.13): 24, `safe-t + 24` on the phone; 32, 42 from 1024. */
export const notFoundWordmarkPlace = (breakpoint: GdBreakpoint, insets: Insets) =>
  breakpoint === 'phone' ? { start: 24, top: insets.top + 24 } : { start: 32, top: 42 };

/** The sizes (5.12): the phone's, and from 1024 up the larger deck and type. */
export const notFoundSizes = (breakpoint: GdBreakpoint) =>
  breakpoint === 'phone'
    ? {
        deck: { width: 200, height: 128, above: 20, below: 28 },
        figure: { size: 48, line: 48 },
        title: { size: 22, line: 28 },
        line: { size: 15, line: 22, above: 4, maxCh: 30 },
        buttonsAbove: 20,
      }
    : {
        deck: { width: 264, height: 168, above: 24, below: 36 },
        figure: { size: 56, line: 56 },
        title: { size: 32, line: 36 },
        line: { size: 16, line: 24, above: 8, maxCh: 36 },
        buttonsAbove: 24,
      };

export type NotFoundPart =
  'back' | 'middle' | 'slot' | 'title' | 'line' | 'buttons' | 'wordmark' | 'theme';

export type NotFoundStep = {
  part: NotFoundPart;
  keyframes: GdKeyframe[];
  dur: number;
  ease: string;
  delay: number;
};

const cardAt = ({ y, scale }: { y: number; scale: number }) => `translateY(${y}px) scale(${scale})`;

/**
 * The entrance (7.9): the cards deal in from below on the card curve, opacity on the same curve (one Web
 * Animation each); then the words and buttons rise 12 px on the layout spring. Signed out the wordmark and
 * the theme button rise first.
 */
export const notFoundEntrance = (signedIn: boolean): NotFoundStep[] => {
  const card = cssBezier(GD_BEZIER.card);
  const deal = (part: NotFoundPart, to: string, delay: number): NotFoundStep => ({
    part,
    keyframes: [
      { transform: 'translateY(46%) scale(.94)', opacity: 0 },
      { transform: to, opacity: 1 },
    ],
    dur: GD_MS.card,
    ease: card,
    delay,
  });
  const rise = (part: NotFoundPart, delay: number): NotFoundStep => ({
    part,
    keyframes: [
      { opacity: 0, transform: 'translateY(12px)' },
      { opacity: 1, transform: 'none' },
    ],
    dur: gdSpringCurve('layout').durationMs,
    ease: gdSpringEasing('layout'),
    delay,
  });
  return [
    ...(signedIn ? [] : [rise('wordmark', 0), rise('theme', 60)]),
    deal('back', cardAt(NOT_FOUND_DECK.back), 80),
    deal('middle', cardAt(NOT_FOUND_DECK.middle), 150),
    deal('slot', 'none', 220),
    rise('title', 300),
    rise('line', 340),
    rise('buttons', 380),
  ];
};
