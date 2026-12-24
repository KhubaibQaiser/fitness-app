import { describe, expect, it } from 'vitest';
import { isNetworkFailure } from '../home/today-queue';
import { parseTodayDeck } from './today-deck-data';
import { TODAY_FIXTURE_NAMES, todayFixture, type TodayFixture } from './today-fixtures';
import { fixtureAnswer } from './use-today-source';

const NOW = new Date(2026, 11, 7, 9, 0);
const dev = (name: string) => todayFixture(name, 'development', NOW);
const parsed = (f: TodayFixture, step = 0) =>
  parseTodayDeck(fixtureAnswer(f, step).data, NOW, 'kg');

describe("Today's dev fixtures fail closed", () => {
  it.each(['production', undefined, 'staging'])('throw in a %s build', (env) => {
    expect(() => todayFixture('populated', env, NOW)).toThrow('dev-only');
  });
  it('throw on a name that is not a fixture, listing the real ones', () => {
    expect(() => dev('populatd')).toThrow(/one of: loading, populated/);
  });
});

describe("Today's dev fixtures", () => {
  it.each(TODAY_FIXTURE_NAMES.filter((n) => n !== 'bad-data'))(
    '%s is data the real parser accepts, or a designed no-data state',
    (name) => {
      const f = dev(name);
      if (f.kind !== 'data') return;
      for (let step = 0; step < f.steps.length; step += 1) expect(parsed(f, step).ok).toBe(true);
    },
  );

  it('sparse puts a new client on top: one weigh-in, no earlier notes, no plan', () => {
    const r = parsed(dev('sparse'));
    if (!r.ok) throw r.error;
    const top = r.data.clients[0];
    expect(top?.name).toBe('Demo client 3');
    expect(top?.weighIns).toEqual([]);
    expect(top?.earlierNotes).toEqual([]);
    expect(top?.plan).toBeNull();
  });

  it("populated is the prototype's eight clients in the ruled order, with its numbers", () => {
    const r = parsed(dev('populated'));
    if (!r.ok) throw r.error;
    expect(r.data.clients.map((c) => [c.name, c.kind, c.days])).toEqual([
      ['Demo client 1', 'flag', 19],
      ['Demo client 4', 'overdue', 109],
      ['Demo client 5', 'overdue', 47],
      ['Demo client 6', 'overdue', 33],
      ['Demo client 8', 'overdue', 14],
      ['Demo client 10', 'overdue', 6],
      ['Demo client 12', 'overdue', 2],
      ['Demo client 2', 'draft', 3],
    ]);
    expect(r.data.week).toEqual({ done: 3, total: 9 });
    expect(r.data.clients[0]?.figure).toEqual({ num: '−3.1', unit: 'kg', caption: 'in 7 days' });
    expect(r.data.clients[0]?.weights.map((w) => w.kg)).toEqual([
      84.2, 84, 83.9, 83.6, 83.8, 83.4, 83.1, 80,
    ]);
  });

  it('bad data fails the parser (the designed error, never a crash)', () => {
    expect(parsed(dev('bad-data')).ok).toBe(false);
  });

  it('done and clearing take the top client away on a later answer', () => {
    const done = dev('done');
    if (done.kind !== 'data') throw new Error('done is data');
    const after = parsed(done, 1);
    if (!after.ok) throw after.error;
    expect(after.data.clients.map((c) => c.id)).not.toContain('demo-1');
    const clearing = parsed(dev('clearing'), 1);
    if (!clearing.ok) throw clearing.error;
    expect(clearing.data.clients).toEqual([]);
    expect(clearing.data.week).toEqual({ done: 9, total: 9 });
  });

  it('many is 500 clients; empty-filter opens on a filter with nobody in it', () => {
    const many = parsed(dev('many'));
    if (!many.ok) throw many.error;
    expect(many.data.clients).toHaveLength(500);
    const empty = dev('empty-filter');
    if (empty.kind !== 'data') throw new Error('empty-filter is data');
    expect(empty.filter).toBe('flag');
    const r = parsed(empty);
    if (!r.ok) throw r.error;
    expect(r.data.clients.some((c) => c.kind === 'flag')).toBe(false);
  });

  it('loading never answers; the two errors read as a lost connection and a server fault', () => {
    expect(fixtureAnswer(dev('loading'), 0)).toMatchObject({ data: undefined, isError: false });
    const network = fixtureAnswer(dev('error-network'), 0);
    const server = fixtureAnswer(dev('error'), 0);
    expect(network.isError && server.isError).toBe(true);
    expect(isNetworkFailure(network.error)).toBe(true);
    expect(isNetworkFailure(server.error)).toBe(false);
    expect(fixtureAnswer(dev('offline'), 0)).toMatchObject({ isError: true });
  });
});
