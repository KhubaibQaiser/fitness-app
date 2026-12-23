/**
 * Web: calls `act` once what was just committed is laid out and the panel has finished resizing to it (9.10).
 * `useGdPanelResize` starts that resize from a `ResizeObserver`, which runs after a frame's layout, so the next
 * frame sees it running (HTML, "update the rendering"). Returns the cancel.
 */
export const onGdPanelSettled = (panel: HTMLElement, act: () => void): (() => void) => {
  let isCancelled = false;
  let frame = 0;
  const check = () => {
    const running = panel.getAnimations();
    if (running.length === 0) {
      act();
      return;
    }
    void Promise.allSettled(running.map((animation) => animation.finished)).then(() => {
      if (!isCancelled) check();
    });
  };
  frame = requestAnimationFrame(() => {
    frame = requestAnimationFrame(check);
  });
  return () => {
    isCancelled = true;
    cancelAnimationFrame(frame);
  };
};
