/** The roster's motion values (design.md 7.1, 7.4, shared 10.9), at normal speed. */
export const CLIENTS_MOTION = {
  /** The first rows enter in list order on the layout spring. */
  enter: { rows: 16, stepMs: 28, dy: 8, scale: 0.96 },
  end: { afterRowsMs: 120, fadeMs: 240 },
  /** After the wait, stayers slide on `out` and arrivals fade in; the end line stays hidden for 60% of 420 ms. */
  reflow: {
    waitMs: 70,
    slideMs: 240,
    arriveMs: 260,
    arriveScale: 0.96,
    endMs: 420,
    endHidden: 0.6,
  },
  /** Old rows dim to half when a new answer takes longer than this (7.3). */
  slowAnswer: { afterMs: 400, opacity: 0.5 },
  searchWaitMs: 250,
  announceAfterMs: 600,
} as const;

/** When "End of the list" starts to fade in on the first entrance. */
export const clientsEndDelay = (rows: number): number =>
  Math.min(CLIENTS_MOTION.enter.rows, rows) * CLIENTS_MOTION.enter.stepMs +
  CLIENTS_MOTION.end.afterRowsMs;

export type ClientsRowMove =
  | { id: string; kind: 'slide'; /** Rows it comes from: positive is from below. */ rows: number }
  | { id: string; kind: 'arrive' };

/** A re-flow's moves for the drawn rows: `before` is each drawn client's old place, `after` the new order. */
export const clientsReflow = (
  before: ReadonlyMap<string, number>,
  after: readonly { id: string; index: number }[],
): ClientsRowMove[] => {
  const moves: ClientsRowMove[] = [];
  for (const { id, index } of after) {
    const was = before.get(id);
    if (was === undefined) moves.push({ id, kind: 'arrive' });
    else if (was !== index) moves.push({ id, kind: 'slide', rows: was - index });
  }
  return moves;
};
