/** The Tools results pane's corner radius (Tools 5.3, shared 9.34); its scroller takes it while the pane is pinned. */
export const TOOLS_PANE_RADIUS = 28;

type Box = { getBoundingClientRect: () => { top: number; bottom: number } };

/**
 * The pane takes the pinned state once the scroller has passed the plate and the 12 px gap under it (shared 9.34),
 * the plate's bottom counted in the scroller's own coordinates (its `offsetTop` would count from the deck and fire
 * a head's height early). Never without a plate (the error state).
 */
export const toolsPaneStuck = (scroller: Box & { scrollTop: number }, plate: Box | null): boolean =>
  plate !== null &&
  scroller.scrollTop >
    plate.getBoundingClientRect().bottom -
      scroller.getBoundingClientRect().top +
      scroller.scrollTop +
      12;
