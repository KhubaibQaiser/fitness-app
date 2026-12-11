export const GD_SCREEN_SCROLL_STYLE_HREF = 'gd-screen-scroll';

/** The gutter the `wide` scroller reaches into and pads back (shared 9.43). */
export const GD_SCREEN_SCROLL_GUTTER = 16;

/** The radii of the glass that pins at a scroller's top: the search plate (24, 9.17) and the results pane (28, 9.34). */
export const GD_SCREEN_SCROLL_PIN_RADII = [24, 28] as const;
export type GdScreenScrollPinRadius = (typeof GD_SCREEN_SCROLL_PIN_RADII)[number];

/**
 * Web: the one scroller a Glass Deck screen's column uses (shared 9.33; `GdScreenScroll`). It fills its column,
 * hides its bar, keeps its overscroll to itself and is square at rest, so nothing in a header can be cut by its
 * clip (the clip edge is the padding box; O314). Only while its plate or pane is pinned (`data-gd-pin`) does it
 * take that glass's radius on its top corners, so rows leave under the glass's curve; by then the title row is
 * above the edge. The switch is a cut, not a transition. Its content ends clear of the phone's floating dock
 * (`dock`: safe area + 96, 24 from 1024), of a pinned action bar (`bar`: safe area + 12, 16 from 1024) or at its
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
    GD_SCREEN_SCROLL_PIN_RADII.map(
      (r) => `${S}[data-gd-pin="${r}"]{border-radius:${r}px ${r}px 0 0;}`,
    ).join('') +
    `${S}[data-gd-scroll=dock]>*{padding-bottom:calc(${SAFE} + 96px);}` +
    `${S}[data-gd-scroll=bar]>*{padding-bottom:calc(${SAFE} + 12px);}` +
    `${S}[data-gd-wide]{margin-left:-${G}px;margin-right:-${G}px;}` +
    `${S}[data-gd-wide]>*{padding-left:${G}px;padding-right:${G}px;}` +
    `@media (min-width:1024px){` +
    `${S}[data-gd-scroll=dock]>*{padding-bottom:24px;}` +
    `${S}[data-gd-scroll=bar]>*{padding-bottom:16px;}` +
    `}`
  );
};
