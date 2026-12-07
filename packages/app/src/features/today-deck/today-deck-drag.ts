/**
 * The card's drag and throw (Today 5.5, 5.6, 6.1), as numbers: the prototype's pointer handlers without
 * the DOM. Right acts, up skips; left and down rubber-band.
 */

export const DRAG = {
  /** Under this travel a press is still a tap. */
  tapPx: 8,
  /** A tap that lifts within this turns the card (phone). */
  tapMs: 400,
  /** A press that started a drag but lifts this fast, having travelled under `shortPx`, also turns it. */
  shortMs: 300,
  shortPx: 24,
  /** Progress 1 is this far. */
  thresholdPx: 96,
  /** A flick commits above this speed along the throw, past `flickProgress`. */
  flickSpeed: 0.55,
  flickProgress: 0.25,
  rubber: 0.22,
  tiltPerPx: 1 / 16,
  tiltMax: 11,
  /** The press started in the card's bottom 40%: the tilt turns the other way. */
  lowShare: 0.6,
  grow: 1.02,
  /** Speed is measured over the last five pointer samples. */
  samples: 5,
  /** The stage light follows the card at this share. */
  light: 0.6,
  /** The skip throw: to 60% of the window above, rotated 4°, the release slope clamped to ±.6. */
  flingY: -0.6,
  flingRotate: 4,
  slopeMax: 0.6,
  /** Fling timing. */
  flingMs: 300,
  flingMinMs: 110,
  flingSlowSpeed: 0.05,
  removeAfterMs: 30,
} as const;

export type Intent = { kind: 'act' | 'skip' | null; progress: number };

// The three functions below are marked 'worklet' so the native drag runs them on the UI thread every
// frame (Reanimated's Babel plugin); on the web the directive is an unused string.

/** Left and down are not actions: they move at 22% of the finger. */
export const rubberBand = (dx: number, dy: number): { dx: number; dy: number } => {
  'worklet';
  return { dx: dx < 0 ? dx * DRAG.rubber : dx, dy: dy > 0 ? dy * DRAG.rubber : dy };
};

export const intentOf = (dx: number, dy: number): Intent => {
  'worklet';
  const raw =
    Math.abs(dx) >= Math.abs(dy)
      ? dx > 0
        ? { kind: 'act' as const, p: dx / DRAG.thresholdPx }
        : { kind: null, p: 0 }
      : dy < 0
        ? { kind: 'skip' as const, p: -dy / DRAG.thresholdPx }
        : { kind: null, p: 0 };
  return { kind: raw.kind, progress: Math.min(1, Math.max(0, raw.p)) };
};

export const tiltDeg = (dx: number, low: boolean): number => {
  'worklet';
  return Math.max(-DRAG.tiltMax, Math.min(DRAG.tiltMax, dx * DRAG.tiltPerPx * (low ? -1 : 1)));
};

export type Sample = { x: number; y: number; t: number };

export const velocity = (pts: readonly Sample[]): { vx: number; vy: number } => {
  const a = pts[0];
  const b = pts[pts.length - 1];
  if (a === undefined || b === undefined) return { vx: 0, vy: 0 };
  const dt = Math.max(1, b.t - a.t);
  return { vx: (b.x - a.x) / dt, vy: (b.y - a.y) / dt };
};

export type Release =
  | { kind: 'turn' }
  | { kind: 'act' }
  | { kind: 'skip'; speed: number; slope: number }
  | { kind: 'snap' };

/**
 * What a lifted finger does. `moved`: the press passed 8 px. A cancelled pointer never commits. A skip
 * with one client left snaps back (Today 5.5).
 */
export const release = (r: {
  moved: boolean;
  cancelled: boolean;
  heldMs: number;
  dx: number;
  dy: number;
  pts: readonly Sample[];
  canTurn: boolean;
  canSkip: boolean;
}): Release => {
  if (!r.moved)
    return !r.cancelled && r.canTurn && r.heldMs < DRAG.tapMs ? { kind: 'turn' } : { kind: 'snap' };
  if (!r.cancelled && r.canTurn && r.heldMs < DRAG.shortMs && Math.hypot(r.dx, r.dy) < DRAG.shortPx)
    return { kind: 'turn' };
  const { vx, vy } = velocity(r.pts);
  const intent = intentOf(r.dx, r.dy);
  const speed = intent.kind === 'act' ? vx : intent.kind === 'skip' ? -vy : 0;
  const go =
    !r.cancelled &&
    intent.kind !== null &&
    (intent.progress >= 1 || (speed > DRAG.flickSpeed && intent.progress > DRAG.flickProgress));
  if (go && intent.kind === 'act') return { kind: 'act' };
  if (go && intent.kind === 'skip' && r.canSkip)
    return { kind: 'skip', speed: Math.max(0, speed), slope: vx / Math.max(0.05, Math.abs(vy)) };
  return { kind: 'snap' };
};

/**
 * The fling's duration and curve (Today 5.5): 300 ms accelerating from rest; a release faster than the
 * default average speed leaves at the finger's speed, a slower one starts at it and accelerates.
 */
export type FlingCurve = readonly [number, number, number, number] | null;

/** `curve` is the same bezier as numbers, for native `Easing.bezier`; null is linear. */
export const flingTiming = (
  dist: number,
  v: number,
): { ms: number; easing: string; curve: FlingCurve } => {
  if (v <= DRAG.flingSlowSpeed || dist <= 0)
    return { ms: DRAG.flingMs, easing: 'cubic-bezier(.4,0,.9,.6)', curve: [0.4, 0, 0.9, 0.6] };
  const s = (v * DRAG.flingMs) / dist;
  if (s >= 1) return { ms: Math.max(DRAG.flingMinMs, dist / v), easing: 'linear', curve: null };
  const y1 = (0.4 * s).toFixed(3);
  return {
    ms: DRAG.flingMs,
    easing: `cubic-bezier(.4,${y1},.9,.6)`,
    curve: [0.4, Number(y1), 0.9, 0.6],
  };
};

/** Where a skipped card flies: up to 60% of the window, carrying its sideways drift. */
export const flingTarget = (
  from: { x: number; y: number },
  windowHeight: number,
  v: number,
  slope: number,
): { x: number; y: number; r: number } => {
  const y = windowHeight * DRAG.flingY;
  const drift = v > 0 ? Math.max(-DRAG.slopeMax, Math.min(DRAG.slopeMax, slope)) * (from.y - y) : 0;
  return { x: from.x + drift, y, r: DRAG.flingRotate };
};
