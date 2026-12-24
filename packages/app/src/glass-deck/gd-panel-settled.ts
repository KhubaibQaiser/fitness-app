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
