export const GD_SCREEN_SCROLL_STYLE_HREF = 'gd-screen-scroll';

/** The gutter the `wide` scroller reaches into and pads back (shared 9.43). */
export const GD_SCREEN_SCROLL_GUTTER = 16;

/**
 * Web: the one scroller a Glass Deck screen's column uses (shared 9.33; `GdScreenScroll`). It fills its column,
 * hides its bar, keeps its overscroll to itself, and is never rounded: a rounded top corner cuts a header control
 * at the column's edge (O314). Its content ends clear of the phone's floating dock (`dock`: safe area + 96, 24
 * from 1024), of a pinned action bar (`bar`: safe area + 12, 16 from 1024) or at its last row (`none`). The `wide`
 * scroller (check-in, 9.43) is the only rounded one: it reaches 16 px into the gutters and pads its content back
 * by the same 16, so nothing inside can reach its 44 px top corners. Doubled attribute selectors outrank React
 * Native Web's one-class atomic styles whatever order the sheets load in.
 */
export const gdScreenScrollWebCss = (): string => {
  const S = '[data-gd-scroll][data-gd-scroll]';
  const G = GD_SCREEN_SCROLL_GUTTER;
  const SAFE = 'env(safe-area-inset-bottom,0px)';
  return (
    `${S}{overscroll-behavior:contain;scrollbar-width:none;border-radius:0;}` +
    `${S}::-webkit-scrollbar{display:none;}` +
    `${S}[data-gd-scroll=dock]>*{padding-bottom:calc(${SAFE} + 96px);}` +
    `${S}[data-gd-scroll=bar]>*{padding-bottom:calc(${SAFE} + 12px);}` +
    `${S}[data-gd-wide]{margin-left:-${G}px;margin-right:-${G}px;border-radius:44px 44px 0 0;}` +
    `${S}[data-gd-wide]>*{padding-left:${G}px;padding-right:${G}px;}` +
    `@media (min-width:1024px){` +
    `${S}[data-gd-scroll=dock]>*{padding-bottom:24px;}` +
    `${S}[data-gd-scroll=bar]>*{padding-bottom:16px;}` +
    `}`
  );
};
