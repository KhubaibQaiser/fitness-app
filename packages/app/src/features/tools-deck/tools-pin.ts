/** The gap under the plate the scroller passes before the results pane pins (shared 9.34). */
const PIN_GAP = 12;

/**
 * Native: whether the results pane takes its pinned state, from the scroll offset and the plate's bottom in the
 * scroll content's coordinates (`onLayout`'s y + height), as web's `toolsPaneStuck` reads the DOM. Never without a
 * plate (the error state). A worklet, so the pinned fill can follow the scroll on the UI thread.
 */
export const toolsPinned = (scrollY: number, plateBottom: number | null): boolean => {
  'worklet';
  return plateBottom !== null && scrollY > plateBottom + PIN_GAP;
};
