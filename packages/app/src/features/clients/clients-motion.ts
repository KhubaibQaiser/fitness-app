/** The roster's motion values (design.md 7.1, 7.4, shared 10.9), at normal speed. */
export const CLIENTS_MOTION = {
  /** The first rows enter in list order on the layout spring. */
  enter: { rows: 16, stepMs: 28, dy: 8, scale: 0.96 },
  end: { afterRowsMs: 120, fadeMs: 240 },
  /**
   * Leavers go first (opacity over 90 ms, scale to .96 over 140, removed at 160). After the wait, stayers slide
   * and arrivals fade in; the end line stays hidden for 60% of 420 ms.
   */
  reflow: {
    waitMs: 70,
    slideMs: 240,
    arriveMs: 260,
    arriveScale: 0.96,
    endMs: 420,
    endHidden: 0.6,
    leave: { fadeMs: 90, scaleMs: 140, scale: 0.96, removeMs: 160 },
  },
  /** Reduced motion (shared 10.9): no entrance, slide or exit; arriving rows and the end line fade over this. */
  reduced: { fadeMs: 120 },
  /** Old rows dim to half when a new answer takes longer than this (7.3). */
  slowAnswer: { afterMs: 400, opacity: 0.5 },
  searchWaitMs: 250,
  announceAfterMs: 600,
} as const;

/**
 * The easings, by their names in `GD_BEZIER`, as the prototype has them: its script's `OUT` for the end line's
 * entrance and for arrivals, the CSS `out` for a slide and a leaver's scale. The re-flow's end line is linear
 * and a leaver's fade `ease-out`.
 */
export const CLIENTS_EASE = {
  end: 'scriptOut',
  arrive: 'scriptOut',
  slide: 'out',
  leaveScale: 'out',
} as const;

/**
 * Where a row drawn at .96 sits, in px from its place. The prototype places a row by a transform and scales it
 * on top, which also scales its place: it sits 4% of its distance from the list's top nearer the top. True of
 * a row entering, arriving or leaving.
 */
export const clientsScaleDy = (index: number, rowHeight: number): number =>
  -index * rowHeight * (1 - CLIENTS_MOTION.enter.scale);

/** How far down an entering row starts: 8 px, and its place at .96. */
export const clientsEnterDy = (index: number, rowHeight: number): number =>
  CLIENTS_MOTION.enter.dy + clientsScaleDy(index, rowHeight);

/** When "End of the list" starts to fade in on the first entrance. */
export const clientsEndDelay = (rows: number): number =>
  Math.min(CLIENTS_MOTION.enter.rows, rows) * CLIENTS_MOTION.enter.stepMs +
  CLIENTS_MOTION.end.afterRowsMs;

export type ClientsRowMove =
  | {
      id: string;
      kind: 'slide';
      /** Rows it comes from: positive is from below. */
      rows: number;
      /** Where a slide still running had it, in px from its old place: the new slide starts there. */
      offset: number;
    }
  | { id: string; kind: 'arrive' }
  | { id: string; kind: 'leave'; /** The place it leaves from. */ index: number };

/**
 * A re-flow's moves for the drawn rows: `before` is each drawn client's old place, `after` the new order,
 * `offsets` how far a row still sliding is from its old place. A row whose place did not change is left alone,
 * so a slide it is in runs on to the same end.
 */
export const clientsReflow = (
  before: ReadonlyMap<string, number>,
  after: readonly { id: string; index: number }[],
  offsets: ReadonlyMap<string, number> = new Map(),
): ClientsRowMove[] => {
  const stays = new Set(after.map((a) => a.id));
  const moves: ClientsRowMove[] = [];
  for (const [id, index] of before) if (!stays.has(id)) moves.push({ id, kind: 'leave', index });
  for (const { id, index } of after) {
    const was = before.get(id);
    if (was === undefined) moves.push({ id, kind: 'arrive' });
    else if (was !== index)
      moves.push({ id, kind: 'slide', rows: was - index, offset: offsets.get(id) ?? 0 });
  }
  return moves;
};

/** The stage's motion (7.1 step 5, 7.6, 5.9), at normal speed. */
export const CLIENTS_STAGE = {
  /** The card is dealt in on the card spring. */
  deal: { dy: '46%', scale: 0.94, ms: 440 },
  /** "Open client" fades in, and out. */
  open: { fadeMs: 240, afterMs: 200 },
  /** The content fades toward 0 and is replaced `atMs` in; the fade then reverses. */
  swap: { fadeMs: 240, atMs: 120 },
  /** The card dips to `scale` at `at` of `ms`, `ease-out`. */
  dip: { scale: 0.985, at: 0.3, ms: 416 },
  /** The card's height and "Open client"'s place, on the control spring curve. */
  heightMs: 390,
  lightMs: 500,
} as const;

/**
 * "Open client" (5.9): shown on desktop with a client to show, hidden while a page is open or opening. It fades
 * in 200 ms after the card's deal (7.1 step 5); as a back move starts it fades in at once (the prototype's
 * `close()`), and out at once as an open starts. Reduced motion: no delay.
 */
export const clientsOpenFade = (at: {
  desktop: boolean;
  client: boolean;
  away: boolean;
  move: 'open' | 'back' | null;
  reduced: boolean;
}): { shown: boolean; delayMs: number } => {
  const shown = at.desktop && at.client && !at.away && at.move !== 'open';
  return {
    shown,
    delayMs: shown && at.move === null && !at.reduced ? CLIENTS_STAGE.open.afterMs : 0,
  };
};
