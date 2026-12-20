/** The Inbox's motion values (design.md 7, shared 9.28 and 10.12), at normal speed. */
export const INBOX_MOTION = {
  /** First entrance and arriving from another dock item (7.1, shared 10.9). */
  enter: { stepMs: 28, rows: 16, dy: 8, scale: 0.96 },
  /** The re-flow (shared 9.28): leavers fade out, stayers slide, new rows wait 150 ms and fade in. */
  reflow: {
    leaveMs: 90,
    slideMs: 240,
    slideWaitMs: 70,
    arriveWaitMs: 150,
    arriveMs: 260,
    arriveScale: 0.96,
    trayMs: 240,
    trayWaitMs: 70,
    trayFadeMs: 160,
  },
  /** Marking read (7.4, 7.5): colour and weight over 240 ms, each row of "mark all" 28 ms after the last. */
  mark: { ms: 240, stepMs: 28, steps: 15 },
  /** The note arrives 160 ms after the rows start to leave (7.5). */
  noteAfterMs: 160,
  /** Reduced motion (7.10): fades over 120 ms, nothing travels. */
  reducedMs: 120,
  /** A tap within this long after a swipe is ignored (7.7). */
  tapAfterSwipeMs: 400,
} as const;

/** One row's wait before its colour, weight and dot change under "mark all": `min(i, 15) × 28` ms (7.5). */
export const inboxMarkDelay = (i: number): number =>
  Math.min(i, INBOX_MOTION.mark.steps) * INBOX_MOTION.mark.stepMs;

/** When marked rows leave "Needs action": `240 + min(n − 1, 15) × 28` ms after the press (7.4, 7.5). */
export const inboxLeaveAfter = (n: number, reduced: boolean): number =>
  reduced ? INBOX_MOTION.reducedMs : INBOX_MOTION.mark.ms + inboxMarkDelay(Math.max(0, n - 1));

const SWIPE = { dead: 8, ratio: 1.2, free: 96, drag: 0.3, seatFrom: 28, seatSpan: 28, arm: 72 };

/** Whether a press that moved (`dx`, `dy` from its start) is a swipe, a scroll, or not yet either (9.28). */
export const inboxSwipeStart = (dx: number, dy: number): 'swipe' | 'scroll' | 'wait' => {
  const ax = Math.abs(dx);
  const ay = Math.abs(dy);
  if (ay > SWIPE.dead && ay > ax) return 'scroll';
  if (dx < -SWIPE.dead && ax >= SWIPE.ratio * ay) return 'swipe';
  return 'wait';
};

/** How far left the row is pulled, in px (positive): 1 to 1 after the 8 px dead zone up to 96, then a third. */
export const inboxSwipePull = (dx: number): number => {
  'worklet';
  const d = Math.min(0, dx + SWIPE.dead);
  return 0 - (d > -SWIPE.free ? d : -SWIPE.free + (d + SWIPE.free) * SWIPE.drag);
};

const clamp = (v: number, lo: number, hi: number) => {
  'worklet';
  return Math.min(hi, Math.max(lo, v));
};

/** The seat behind the row: shows from 28 px, whole at 56; armed (marks on release) from 72 (9.28). */
export const inboxSwipeSeat = (pull: number) => {
  'worklet';
  return {
    opacity: clamp((pull - SWIPE.seatFrom) / SWIPE.seatSpan, 0, 1),
    scale: clamp(0.6 + (pull - SWIPE.seatFrom) / 70, 0.6, 1),
    armed: pull >= SWIPE.arm,
  };
};
