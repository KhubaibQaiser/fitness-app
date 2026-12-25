import { describe, expect, it } from 'vitest';
import type { DeckClient, DeckKind } from './today-deck-data';
import {
  actionHref,
  backed,
  deckCounts,
  deckMode,
  deckQueue,
  deckView,
  filtered,
  markedDone,
  merged,
  settle,
  skipped,
  visibleClients,
  type DeckState,
} from './today-deck-queue';

const client = (id: string, kind: DeckKind): DeckClient => ({
  id,
  name: `Client ${id}`,
  kind,
  days: 1,
  figure: null,
  reason: '',
  peek: '',
  href: kind === 'draft' ? `/clients/${id}/plan` : `/clients/${id}/check-in`,
  startsCheckIn: kind === 'overdue' || kind === 'due',
  weights: [],
  unit: 'kg',
  lastNote: null,
  earlierNotes: [],
  weighIns: [],
  plan: null,
});

const start = (...clients: DeckClient[]): DeckState =>
  settle({ clients, done: new Set(), filter: 'all', cur: null });

const ids = (s: DeckState) => deckQueue(s).map((c) => c.id);

describe('the derived view, computed once per deck state', () => {
  it('agrees with the queue, mode, counts and visible list on their own', () => {
    const base = start(client('a', 'flag'), client('b', 'overdue'), client('c', 'draft'));
    const states: DeckState[] = [
      base,
      filtered(base, 'draft'),
      markedDone(base, 'a'),
      filtered(markedDone(base, 'a'), 'flag'),
      markedDone(markedDone(markedDone(base, 'a'), 'b'), 'c'),
    ];
    for (const s of states) {
      const v = deckView(s);
      expect(v.queue).toEqual(deckQueue(s));
      expect(v.mode).toBe(deckMode(s));
      expect(v.counts).toEqual(deckCounts(s));
      expect(v.visible).toEqual(visibleClients(s));
    }
  });
});

describe('the queue', () => {
  const s = start(client('a', 'flag'), client('b', 'overdue'), client('c', 'draft'));

  it('skip sends the top to the back, back brings the last to the top', () => {
    expect(ids(skipped(s))).toEqual(['b', 'c', 'a']);
    expect(ids(backed(s))).toEqual(['c', 'a', 'b']);
  });

  it('a filter narrows, and an empty filter is its own state', () => {
    expect(ids(filtered(s, 'draft'))).toEqual(['c']);
    const allDrafts = markedDone(filtered(s, 'draft'), 'c');
    expect(deckMode(allDrafts)).toBe('emptyFilter');
    expect(deckCounts(allDrafts)).toEqual({ all: 2, overdue: 1, draft: 0, flag: 1 });
  });

  it('done clients leave; the last one clears the day', () => {
    const one = markedDone(s, 'a');
    expect(ids(one)).toEqual(['b', 'c']);
    expect(deckMode(markedDone(markedDone(one, 'b'), 'c'))).toBe('cleared');
  });
});

describe('fresh data (O215, O224)', () => {
  it('returns a client who left the data as gone, kept until the screen marks it done', () => {
    const s = start(client('a', 'flag'), client('b', 'overdue'));
    const r = merged(s, [client('b', 'overdue')]);
    expect(r.gone).toEqual(['a']);
    expect(ids(r.state)).toEqual(['a', 'b']);
  });

  it('a done client back in the data is to do again, so a cleared day can return to the deck', () => {
    const cleared = markedDone(start(client('a', 'overdue')), 'a');
    expect(deckMode(cleared)).toBe('cleared');
    const back = merged(cleared, [client('a', 'overdue')]);
    expect(back.gone).toEqual([]);
    expect(deckMode(back.state)).toBe('deck');
  });
});

describe('actionHref', () => {
  it('a check-in carries from=today and the check-ins after it; a draft goes as it is', () => {
    const a = client('a', 'overdue');
    const b = client('b', 'draft');
    const q = [a, b, client('c', 'due')];
    expect(actionHref(a, q)).toBe('/clients/a/check-in?from=today&next=c');
    expect(actionHref(b, q)).toBe('/clients/b/plan');
  });
});
