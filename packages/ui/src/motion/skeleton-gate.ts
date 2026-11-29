/** `idle`: loading, but too briefly for a skeleton. `skeleton`: shown. `content`: loaded. */
export type SkeletonPhase = 'idle' | 'skeleton' | 'content';

/** motion.md §5.10: no skeleton for waits under 300 ms; once shown, at least 300 ms, so it never flickers. */
export const SKELETON_DELAY_MS = 300;
export const SKELETON_MIN_MS = 300;

/**
 * Decides when the skeleton shows and when the content may replace it. Plain timers, no React, so
 * the rules are testable; `useSkeletonGate` drives it from the `loading` prop.
 */
export const createSkeletonGate = (
  loading: boolean,
  onPhase: (phase: SkeletonPhase, previous: SkeletonPhase) => void,
  now: () => number = Date.now,
) => {
  let phase: SkeletonPhase = loading ? 'idle' : 'content';
  let shownAt = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const go = (next: SkeletonPhase) => {
    if (next === phase) return;
    const previous = phase;
    phase = next;
    onPhase(next, previous);
  };
  const clear = () => {
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
  };
  const showLater = () => {
    timer = setTimeout(() => {
      timer = undefined;
      shownAt = now();
      go('skeleton');
    }, SKELETON_DELAY_MS);
  };

  if (loading) showLater();

  return {
    phase: () => phase,
    setLoading: (next: boolean) => {
      if (next) {
        if (phase === 'content') {
          go('idle');
          showLater();
        }
        // Still showing the skeleton: cancel a pending swap. Idle: the show timer already runs.
        if (phase === 'skeleton') clear();
        return;
      }
      clear();
      if (phase !== 'skeleton') {
        go('content');
        return;
      }
      const wait = shownAt + SKELETON_MIN_MS - now();
      if (wait <= 0) {
        go('content');
        return;
      }
      timer = setTimeout(() => {
        timer = undefined;
        go('content');
      }, wait);
    },
    dispose: clear,
  };
};
