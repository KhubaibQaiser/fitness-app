/** motion.md §5.11: a toast leaves after 4 s, or 6 s when it offers an action such as Undo. */
export const TOAST_MS = 4000;
export const TOAST_WITH_ACTION_MS = 6000;

/** A countdown that pauses while the toast is hovered or focused and resumes with the time left. */
export const createDismissTimer = (
  ms: number,
  onDone: () => void,
  now: () => number = Date.now,
) => {
  let left = ms;
  let startedAt = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const resume = () => {
    if (timer !== undefined) return;
    startedAt = now();
    timer = setTimeout(() => {
      timer = undefined;
      onDone();
    }, left);
  };
  const pause = () => {
    if (timer === undefined) return;
    clearTimeout(timer);
    timer = undefined;
    left = Math.max(0, left - (now() - startedAt));
  };

  resume();
  return { pause, resume, cancel: pause };
};
