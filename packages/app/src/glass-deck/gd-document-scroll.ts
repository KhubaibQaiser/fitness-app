/** What the window shows when the document is the scroller (ADR-0025): its offset, the page and the viewport. */
export type GdDocumentView = {
  scrollX: number;
  scrollY: number;
  innerWidth: number;
  innerHeight: number;
  scrollWidth: number;
  scrollHeight: number;
};

export const gdDocumentView = (win: Window): GdDocumentView => {
  const page = win.document.scrollingElement;
  if (page === null) throw new Error('Document scroll: the page has no scrolling element');
  return {
    scrollX: win.scrollX,
    scrollY: win.scrollY,
    innerWidth: win.innerWidth,
    innerHeight: win.innerHeight,
    scrollWidth: page.scrollWidth,
    scrollHeight: page.scrollHeight,
  };
};

/** The window's scroll as React Native's scroll event, so a screen's `onScroll` reads it unchanged. */
export const gdDocumentScrollEvent = (v: GdDocumentView, timeStamp: number) => ({
  nativeEvent: {
    contentOffset: { x: v.scrollX, y: v.scrollY },
    contentSize: { width: v.scrollWidth, height: v.scrollHeight },
    layoutMeasurement: { width: v.innerWidth, height: v.innerHeight },
  },
  timeStamp,
});

/** The viewport as React Native's layout event: the scroller's box is the window. */
export const gdDocumentLayoutEvent = (v: GdDocumentView, timeStamp: number) => ({
  nativeEvent: { layout: { x: 0, y: 0, width: v.innerWidth, height: v.innerHeight } },
  timeStamp,
});

/**
 * React Native's `scrollTo({ y, animated })` as the window's: animated unless `animated: false`, as React
 * Native Web. The shared scroller is vertical, so `x` is not read.
 */
export const gdDocumentScrollTo = (
  to: { y?: number; animated?: boolean } = {},
): ScrollToOptions => ({
  top: to.y ?? 0,
  behavior: to.animated === false ? 'instant' : 'smooth',
});
