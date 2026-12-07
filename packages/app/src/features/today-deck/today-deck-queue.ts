import type { DeckClient, DeckKind } from './today-deck-data';

/**
 * The deck's queue (Today 3.4, 3.5, 5.3, 5.9), as the prototype's `queue()`: the visible clients still to
 * do, turned so the current one is first. Done clients stay in the list as done tokens.
 */

export type DeckFilter = 'all' | 'overdue' | 'draft' | 'flag';
export const DECK_FILTERS: readonly DeckFilter[] = ['all', 'overdue', 'draft', 'flag'];

export type DeckState = {
  clients: readonly DeckClient[];
  done: ReadonlySet<string>;
  filter: DeckFilter;
  /** The client who is up; null with nobody up. */
  cur: string | null;
};

export type DeckMode = 'deck' | 'emptyFilter' | 'cleared';

const FILTER_KIND: Record<Exclude<DeckFilter, 'all'>, DeckKind> = {
  overdue: 'overdue',
  draft: 'draft',
  flag: 'flag',
};

/** Due today and blocked plans show under All only (O188, O200). */
export const inFilter = (c: DeckClient, filter: DeckFilter): boolean =>
  filter === 'all' || c.kind === FILTER_KIND[filter];

export const isTodo = (s: DeckState, c: DeckClient): boolean => !s.done.has(c.id);

export const visibleClients = (s: DeckState): DeckClient[] =>
  s.clients.filter((c) => inFilter(c, s.filter));

/** The queue and the current client it settles on (the next one after a client who left, else the first). */
export const deckQueue = (s: DeckState): DeckClient[] => {
  const v = visibleClients(s).filter((c) => isTodo(s, c));
  let i = v.findIndex((c) => c.id === s.cur);
  if (i < 0) {
    const at = s.clients.findIndex((c) => c.id === s.cur);
    i = v.findIndex((c) => s.clients.indexOf(c) > at);
    if (i < 0) i = 0;
  }
  return [...v.slice(i), ...v.slice(0, i)];
};

/** Pins `cur` to the queue's first client, so state and screen agree. */
export const settle = (s: DeckState): DeckState => {
  const cur = deckQueue(s)[0]?.id ?? null;
  return cur === s.cur ? s : { ...s, cur };
};

export type DeckCounts = Record<DeckFilter, number>;

export const deckCounts = (s: DeckState): DeckCounts => {
  const todo = s.clients.filter((c) => isTodo(s, c));
  return {
    all: todo.length,
    overdue: todo.filter((c) => c.kind === 'overdue').length,
    draft: todo.filter((c) => c.kind === 'draft').length,
    flag: todo.filter((c) => c.kind === 'flag').length,
  };
};

export const deckMode = (s: DeckState): DeckMode =>
  deckCounts(s).all === 0 ? 'cleared' : deckQueue(s).length === 0 ? 'emptyFilter' : 'deck';

export type DeckView = {
  visible: DeckClient[];
  queue: DeckClient[];
  mode: DeckMode;
  counts: DeckCounts;
};

/** Everything the screen derives from one deck state, computed together so a render does it once (O227). */
export const deckView = (s: DeckState): DeckView => {
  const counts = deckCounts(s);
  const queue = deckQueue(s);
  return {
    visible: visibleClients(s),
    queue,
    mode: counts.all === 0 ? 'cleared' : queue.length === 0 ? 'emptyFilter' : 'deck',
    counts,
  };
};

export const skipped = (s: DeckState): DeckState => {
  const q = deckQueue(s);
  const next = q[1];
  return next === undefined ? s : { ...s, cur: next.id };
};

export const backed = (s: DeckState): DeckState => {
  const q = deckQueue(s);
  const last = q[q.length - 1];
  return q.length < 2 || last === undefined ? s : { ...s, cur: last.id };
};

export const jumped = (s: DeckState, id: string): DeckState => {
  const c = s.clients.find((x) => x.id === id);
  return c === undefined || s.done.has(id) ? s : { ...s, cur: id };
};

export const filtered = (s: DeckState, filter: DeckFilter): DeckState => settle({ ...s, filter });

/** A client is done: the next one comes up if it was on top. */
export const markedDone = (s: DeckState, id: string): DeckState => {
  const q = deckQueue(s);
  const done = new Set(s.done).add(id);
  const cur = q[0]?.id === id ? (q[1]?.id ?? null) : s.cur;
  return settle({ ...s, done, cur });
};

/**
 * Fresh data arrived. Clients keep their place; one that left the data while still to do is returned in
 * `gone` (the done moment plays for it, O215) and kept until the screen marks it done; a done client that
 * is back in the data is to do again; new clients take their place in the data's order.
 */
export const merged = (
  s: DeckState,
  fresh: readonly DeckClient[],
): { state: DeckState; gone: string[] } => {
  const freshIds = new Set(fresh.map((c) => c.id));
  const out = [...fresh];
  let after = -1;
  for (const old of s.clients) {
    const at = out.findIndex((c) => c.id === old.id);
    if (at >= 0) {
      after = at;
      continue;
    }
    after += 1;
    out.splice(after, 0, old);
  }
  const done = new Set([...s.done].filter((id) => !freshIds.has(id)));
  const gone = s.clients.filter((c) => !freshIds.has(c.id) && !s.done.has(c.id)).map((c) => c.id);
  return { state: settle({ ...s, clients: out, done }), gone };
};

const NEXT_MAX = 50;

/**
 * Where the primary action goes. "Start check-in" tells the check-in it came from Today and passes the
 * overdue and due clients after this one in the queue, at most 50 (screens README, hand-offs).
 */
export const actionHref = (c: DeckClient, queue: readonly DeckClient[]): string => {
  if (!c.startsCheckIn) return c.href;
  const next = queue
    .filter((x) => x.id !== c.id && x.startsCheckIn)
    .slice(0, NEXT_MAX)
    .map((x) => x.id);
  const href = `${c.href}?from=today`;
  return next.length === 0 ? href : `${href}&next=${next.join(',')}`;
};
