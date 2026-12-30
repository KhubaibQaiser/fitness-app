export const GD_SCREEN_SCROLL_STYLE_HREF = 'gd-screen-scroll';

/** The gutter the `wide` scroller reaches into and pads back (shared 9.43). */
export const GD_SCREEN_SCROLL_GUTTER = 16;

export const GD_BAR_REST = { bar: 24, 'dock-bar': 108 } as const;

type BarFoot = keyof typeof GD_BAR_REST;

const BAR_HEIGHT = 64;
const BAR_GAP = 12;

const aboveSafeArea = (px: number): string => `calc(env(safe-area-inset-bottom,0px) + ${px}px)`;

export const gdBarRest = (foot: BarFoot): string => aboveSafeArea(GD_BAR_REST[foot]);

export const gdBarClear = (foot: BarFoot): string =>
  aboveSafeArea(GD_BAR_REST[foot] + BAR_HEIGHT + BAR_GAP);

export const gdEdgeScrollWebCss = (column: string): string => {
  const S = `${column} [data-gd-scroll][data-gd-scroll]`;
  return (
    `${S}{margin-left:calc(-1*var(--edge-l));margin-right:calc(-1*var(--edge-r));}` +
    `${S}>*{padding-top:var(--edge-t);padding-left:var(--edge-l);padding-right:var(--edge-r);}`
  );
};

/**
 * Web: the one scroller a Glass Deck screen's column uses (shared 9.33; `GdScreenScroll`). It fills its column,
 * hides its bar, keeps its overscroll to itself and is square at all times, so nothing in a header can be cut by
 * its clip (the clip edge is the padding box; O314). It never changes one of its own styles from a state
 * attribute: a style change on the scroller mid-scroll ends iOS momentum scrolling (B11), so pinned glass inside
 * it does not round it and rows may show square beside the glass's curved corners. Its content ends clear of the
 * phone's floating dock (`dock`: safe area + 96, 24 from 1024), of a pinned action bar (`bar`, or `dock-bar` above the dock) or at its
 * last row (`none`). The `wide` scroller (check-in, 9.43) reaches 16 px into the gutters and pads its content back
 * by the same 16, so card shadows are not cut at the column's sides; it is square too. Doubled attribute
 * selectors outrank React Native Web's one-class atomic styles whatever order the sheets load in.
 */
export const gdScreenScrollWebCss = (): string => {
  const S = '[data-gd-scroll][data-gd-scroll]';
  const G = GD_SCREEN_SCROLL_GUTTER;
  const SAFE = 'env(safe-area-inset-bottom,0px)';
  return (
    `${S}{overscroll-behavior:contain;scrollbar-width:none;border-radius:0;}` +
    `${S}::-webkit-scrollbar{display:none;}` +
    `${S}[data-gd-scroll=dock]{scroll-padding-bottom:calc(${SAFE} + 84px);}` +
    `${S}[data-gd-scroll=dock]>*{padding-bottom:calc(${SAFE} + 96px);}` +
    `${S}[data-gd-scroll=bar]>*{padding-bottom:${gdBarRest('bar')};}` +
    `${S}[data-gd-scroll=dock-bar]>*{padding-bottom:${gdBarRest('dock-bar')};}` +
    `${S}[data-gd-scroll=none]{scroll-padding-bottom:calc(${SAFE} + 84px);}` +
    `${S}[data-gd-wide]{margin-left:-${G}px;margin-right:-${G}px;}` +
    `${S}[data-gd-wide]>*{padding-left:${G}px;padding-right:${G}px;}` +
    `@media (min-width:1024px){` +
    `${S}[data-gd-scroll=dock]{scroll-padding-bottom:0;}` +
    `${S}[data-gd-scroll=dock]>*{padding-bottom:24px;}` +
    `${S}[data-gd-scroll=bar]>*{padding-bottom:16px;}` +
    `${S}[data-gd-scroll=dock-bar]>*{padding-bottom:24px;}` +
    `${S}[data-gd-scroll=none]{scroll-padding-bottom:0;}` +
    `}`
  );
};
