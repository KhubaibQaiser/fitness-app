import { describe, expect, it } from 'vitest';
import type { ProgressSeries, RosterRow } from '@gymos/contracts';
import { clientsFocusAfterClose, clientsIndexOf, clientsWeights } from './clients-card-data';

const vitals = (weightKg: number | null, date: string) =>
  ({ kind: 'VITALS', id: date, date, weightKg }) as unknown as ProgressSeries['events'][number];
const series = (events: ProgressSeries['events']): ProgressSeries => ({
  today: '2026-12-10',
  goal: null,
  events,
});

describe('clientsWeights (design.md 5.6: the last 8 weights of the progress series, vitals and check-ins)', () => {
  it('takes weights from vitals and check-ins in the API order, skips nulls, keeps the latest eight', () => {
    const checkIn = (weightKg: number | null, date: string) =>
      ({
        kind: 'CHECK_IN',
        id: date,
        date,
        weightKg,
      }) as unknown as ProgressSeries['events'][number];
    const events = [
      ...Array.from({ length: 10 }, (_, i) =>
        i % 2 === 0 ? vitals(80 + i, `2026-11-${10 + i}`) : checkIn(80 + i, `2026-11-${10 + i}`),
      ),
      vitals(null, '2026-11-25'),
      checkIn(null, '2026-11-26'),
      { kind: 'PLAN_PUBLISHED', date: '2026-11-27' } as unknown as ProgressSeries['events'][number],
      checkIn(95, '2026-11-28'),
    ];
    expect(clientsWeights(series(events))).toEqual([
      ...[83, 84, 85, 86, 87, 88, 89].map((kg, i) => ({ kg, date: `${13 + i} Nov` })),
      { kg: 95, date: '28 Nov' },
    ]);
  });
  it("dates each weigh-in for the chart axis, the year only outside the series' year (O313)", () => {
    expect(clientsWeights(series([vitals(81, '2025-12-20'), vitals(80.5, '2026-01-03')]))).toEqual([
      { kg: 81, date: '20 Dec 2025' },
      { kg: 80.5, date: '3 Jan' },
    ]);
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

describe('clientsFocusAfterClose', () => {
  const pages = new Map([[0, [{ id: 'a' }, { id: 'b' }]]]) as unknown as Parameters<
    typeof clientsIndexOf
  >[0];
  it('goes to the row of the client that was open', () => {
    expect(clientsFocusAfterClose(pages, 'b')).toEqual({ row: 1 });
  });
  it('goes to the search field when the row is gone from the list', () => {
    expect(clientsFocusAfterClose(pages, 'gone')).toBe('search');
  });
});
