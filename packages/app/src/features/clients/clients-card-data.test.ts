import { describe, expect, it } from 'vitest';
import type { ProgressSeries, RosterRow } from '@gymos/contracts';
import { clientsIndexOf, clientsWeights } from './clients-card-data';

const vitals = (weightKg: number | null, date: string) =>
  ({ kind: 'VITALS', id: date, date, weightKg }) as unknown as ProgressSeries['events'][number];
const series = (events: ProgressSeries['events']): ProgressSeries => ({
  today: '2026-12-10',
  goal: null,
  events,
});

describe('clientsWeights (design.md 5.6: the last 8 weights of the progress series)', () => {
  it('keeps weigh-ins only, oldest first, the latest eight', () => {
    const events = [
      ...Array.from({ length: 10 }, (_, i) => vitals(80 + i, `2026-11-${10 + i}`)),
      vitals(null, '2026-11-25'),
      { kind: 'CHECK_IN', date: '2026-11-26' } as unknown as ProgressSeries['events'][number],
    ];
    expect(clientsWeights(series(events))).toEqual([82, 83, 84, 85, 86, 87, 88, 89]);
  });
  it('is empty with no weigh-ins', () => {
    expect(clientsWeights(series([]))).toEqual([]);
  });
});

describe('clientsIndexOf (design.md 7.4: the selection is kept while the client is still in the list)', () => {
  const row = (id: string) => ({ id }) as RosterRow;
  const pages = new Map([
    [0, [row('a'), row('b')]],
    [2, [row('x'), null, row('z')]],
  ]);
  it('finds the client by its place across pages of 50', () => {
    expect(clientsIndexOf(pages, 'b')).toBe(1);
    expect(clientsIndexOf(pages, 'z')).toBe(102);
  });
  it('is null when the client left the list, and with nobody selected', () => {
    expect(clientsIndexOf(pages, 'gone')).toBeNull();
    expect(clientsIndexOf(pages, null)).toBeNull();
  });
});
