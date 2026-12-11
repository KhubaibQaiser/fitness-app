import { describe, expect, it } from 'vitest';
import type { ProgressEvent, ProgressSeries } from '@gymos/contracts';
import { historyEmptyLine, historyRows } from './client-page-history';

const TODAY = '2026-12-10';
const KG = { weight: 'kg', height: 'cm', length: 'cm' } as const;
const LB = { weight: 'lb', height: 'cm', length: 'cm' } as const;

const checkIn = (date: string, over: Partial<ProgressEvent> = {}): ProgressEvent =>
  ({
    kind: 'CHECK_IN',
    id: `ci${date}`,
    goalId: 'g1',
    date,
    status: 'COMPLETED',
    completedAt: `${date}T10:00:00Z`,
    weightKg: null,
    changeKg: null,
    adherenceRating: null,
    verdict: 'HOLD',
    verdictReasons: null,
    coachNotes: null,
    ...over,
  }) as ProgressEvent;
const vitals = (date: string): ProgressEvent =>
  ({ kind: 'VITALS', id: `v${date}`, date, weightKg: 80 }) as unknown as ProgressEvent;
const series = (events: ProgressEvent[], goal: ProgressSeries['goal'] = null): ProgressSeries => ({
  today: TODAY,
  goal,
  events,
});

describe('historyRows (design 5.10)', () => {
  it('the owed check-in first, then the rest newest first; future and other events left out', () => {
    const rows = historyRows(
      series([
        checkIn('2026-11-20'),
        vitals('2026-11-22'),
        checkIn('2026-11-27', { status: 'SKIPPED', verdict: null }),
        checkIn('2026-12-04', { status: 'DUE', completedAt: null, verdict: null }),
        checkIn('2026-12-17', { status: 'DUE', completedAt: null, verdict: null }),
      ]),
      'c1',
      KG,
    );
    expect(rows.map((r) => [r.date, r.state])).toEqual([
      ['Fri 4 Dec', 'Overdue by 6 days'],
      ['Fri 27 Nov', 'Skipped'],
      ['Fri 20 Nov', 'On track'],
    ]);
    expect(rows[0]).toMatchObject({ tone: 'over', icon: 'clock', href: '/clients/c1/check-in' });
    expect(rows[1]?.href).toBe('/clients/c1/check-ins/ci2026-11-27');
  });

  it('a check-in due today says so; one day overdue is singular', () => {
    const due = (d: string) =>
      historyRows(series([checkIn(d, { status: 'DUE', verdict: null })]), 'c1', KG)[0]?.state;
    expect(due(TODAY)).toBe('Due today');
    expect(due('2026-12-09')).toBe('Overdue by 1 day');
  });

  it('the verdict in words, the adherence in lower case, a red flag in flag', () => {
    const rows = historyRows(
      series([
        checkIn('2026-11-06', { verdict: 'PLATEAU_PROTOCOL', adherenceRating: 2 }),
        checkIn('2026-11-13', { verdict: 'REFER_REVIEW', adherenceRating: 4 }),
      ]),
      'c1',
      KG,
    );
    expect(rows[0]).toMatchObject({
      state: 'Needs review, mostly on plan',
      tone: 'flag',
      icon: 'flag',
    });
    expect(rows[1]).toMatchObject({ state: 'Plateau, mostly off plan', tone: null, icon: null });
  });

  it('every verdict has its words; a completed check-in without one says "Completed"', () => {
    const words = (verdict: string | null) =>
      historyRows(series([checkIn('2026-12-01', { verdict } as never)]), 'c1', KG)[0]?.state;
    expect(
      [
        'HOLD',
        'INSUFFICIENT_DATA',
        'ADHERENCE_FOCUS',
        'PLATEAU_PROTOCOL',
        'ADJUST_TARGETS',
        null,
      ].map(words),
    ).toEqual([
      'On track',
      'Need more data',
      'Adherence focus',
      'Plateau',
      'Targets adjusted',
      'Completed',
    ]);
  });

  it("the weight and its change in the coach's unit, one decimal; none without a weight", () => {
    const one = (units: typeof KG | typeof LB, changeKg: number | null) =>
      historyRows(series([checkIn('2026-12-01', { weightKg: 83.14, changeKg })]), 'c1', units)[0];
    expect(one(KG, -0.46)).toMatchObject({ weight: '83.1 kg', change: '−0.5' });
    expect(one(KG, 0.2)?.change).toBe('+0.2');
    expect(one(KG, 0)?.change).toBe('0.0');
    expect(one(KG, null)?.change).toBeNull();
    expect(one(LB, -1)).toMatchObject({ weight: '183.3 lb', change: '−2.2' });
    expect(historyRows(series([checkIn('2026-12-01')]), 'c1', KG)[0]).toMatchObject({
      weight: null,
      change: null,
    });
  });
});

describe('historyRows order does not depend on the series order', () => {
  it('sorts newest first by date with the id as the tie-break, whatever order the events come in', () => {
    const evs = [
      checkIn('2026-11-20'),
      checkIn('2026-11-27'),
      checkIn('2026-11-27', { id: 'zz' }),
      checkIn('2026-11-13'),
    ];
    const keys = (e: ProgressEvent[]) => historyRows(series(e), 'c1', KG).map((r) => r.key);
    const want = ['zz', 'ci2026-11-27', 'ci2026-11-20', 'ci2026-11-13'];
    expect(keys(evs)).toEqual(want);
    expect(keys([...evs].reverse())).toEqual(want);
  });
});

describe('historyEmptyLine (design 5.10)', () => {
  const goal = { startDate: '2026-10-01' } as unknown as ProgressSeries['goal'];
  it('names the first due date when one is set', () => {
    expect(
      historyEmptyLine(series([checkIn('2026-12-17', { status: 'DUE', verdict: null })], goal)),
    ).toBe('The first is due Thu 17 Dec.');
  });
  it('with a goal and nothing scheduled, the first one starts the record', () => {
    expect(historyEmptyLine(series([], goal))).toBe('The first one starts the record.');
  });
  it('without a goal, check-ins begin once one is set', () => {
    expect(historyEmptyLine(series([]))).toBe('Check-ins begin once a goal is set.');
  });
});
