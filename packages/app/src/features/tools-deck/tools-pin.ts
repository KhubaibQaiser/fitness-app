/** The gap under the plate the scroller passes before the results pane pins (shared 9.34). */
const PIN_GAP = 12;

/**
 * Native: whether the results pane takes its pinned state, from the scroll offset and the plate's bottom in the
 * scroll content's coordinates (`onLayout`'s y + height), as web's `toolsPaneStuck` reads the DOM. Never without a
 * plate (the error state). The screen calls it from the scroll view's `onScroll`, on the JS thread.
 */
export const toolsPinned = (scrollY: number, plateBottom: number | null): boolean => {
  return plateBottom !== null && scrollY > plateBottom + PIN_GAP;
};
