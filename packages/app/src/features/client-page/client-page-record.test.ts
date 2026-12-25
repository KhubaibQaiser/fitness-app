import { describe, expect, it } from 'vitest';
import type { Goal, ProgressEvent, ProgressSeries } from '@gymos/contracts';
import type { UnitPrefs } from '@gymos/core/units';
import { progressRecord, RECORD_CUT, type RecordRow } from './client-page-record';

const TODAY = '2026-12-10';
const KG: UnitPrefs = { weight: 'kg', height: 'cm', length: 'cm' };
const LB: UnitPrefs = { weight: 'lb', height: 'ft_in', length: 'in' };

const goal = (over: Partial<Goal> = {}): Goal =>
  ({
    id: 'g1',
    preset: 'LOSE',
    rate: 'STANDARD',
    startDate: '2026-10-01',
    startWeightKg: 88,
    targetWeightKg: 78,
    targetDate: null,
    expectedWeeklyDeltaKg: -0.5,
    checkinWeekday: 1,
    status: 'ACTIVE',
    ...over,
  }) as Goal;
const ci = (date: string, w: number | null, over: Record<string, unknown> = {}): ProgressEvent =>
  ({
    kind: 'CHECK_IN',
    id: `ci${date}`,
    goalId: 'g1',
    date,
    status: w === null ? 'SKIPPED' : 'COMPLETED',
    completedAt: null,
    weightKg: w,
    changeKg: w === null ? null : -0.5,
    adherenceRating: null,
    verdict: null,
    verdictReasons: null,
    coachNotes: null,
    ...over,
  }) as unknown as ProgressEvent;
const vit = (date: string, over: Record<string, unknown> = {}): ProgressEvent =>
  ({ kind: 'VITALS', id: `v${date}`, date, weightKg: 85, ...over }) as unknown as ProgressEvent;
const pub = (date: string, version: number): ProgressEvent => ({
  kind: 'PLAN_PUBLISHED',
  id: `p${version}`,
  version,
  status: 'PUBLISHED',
  publishedAt: '',
  date,
});
const series = (events: ProgressEvent[], g: Goal | null = goal()): ProgressSeries => ({
  today: TODAY,
  goal: g,
  events,
});
const day = (i: number) => new Date(Date.UTC(2026, 9, 1 + i * 7)).toISOString().slice(0, 10);
const kinds = (rows: readonly RecordRow[]) => rows.map((r) => r.kind);

describe('Progress: the record (design 5.10)', () => {
  it('orders the future, today, the owed check-in and the check-ins newest first', () => {
    const r = progressRecord(
      series([ci(day(1), 87.5), ci(day(2), 87), ci('2026-12-07', null, { status: 'DUE' })]),
      'c1',
      KG,
      false,
      false,
    );
    expect(kinds(r.rows)).toEqual(['future', 'today', 'owed', 'check', 'check']);
    const [future, today, owed, first] = r.rows;
    expect(future).toMatchObject({ weight: '78.0 kg', line: 'Goal. Estimated; it can move.' });
    expect(today).toMatchObject({ date: 'Today, Thu 10 Dec' });
    expect(today?.kind === 'today' && today.planned).toMatch(/^\d+\.\d kg$/);
    expect(owed).toMatchObject({ line: 'Overdue by 3 days', href: '/clients/c1/check-in' });
    expect(first).toMatchObject({ id: `ci${day(2)}`, weight: '87.0 kg', change: '−0.5 kg' });
    expect(r.count).toBe('2 check-ins');
  });

  it('adds the next check-in ahead as a future row, and says "Due today" for one due today', () => {
    const ahead = progressRecord(
      series([ci(day(1), 87.5), ci('2026-12-14', null, { status: 'DUE' })]),
      'c1',
      KG,
      false,
      false,
    );
    expect(ahead.rows.find((x) => x.kind === 'future' && x.line === 'Next check-in')).toBeDefined();
    const due = progressRecord(
      series([ci(TODAY, null, { status: 'DUE' })]),
      'c1',
      KG,
      false,
      false,
    );
    expect(due.rows.find((x) => x.kind === 'owed')).toMatchObject({
      date: 'Check-in',
      line: 'Due today',
    });
    expect(due.count).toBe('No check-ins yet');
    expect(due.empty).toBeNull();
  });

  it('words the verdict, the adherence, a red flag, a skip and a check-in with no verdict', () => {
    const r = progressRecord(
      series([
        ci(day(1), 87.5, { verdict: 'ADHERENCE_FOCUS', adherenceRating: 4 }),
        ci(day(2), null),
        ci(day(3), 86.5, { verdict: 'REFER_REVIEW', coachNotes: 'Called her.' }),
        ci(day(4), 86, { changeKg: 0.01 }),
      ]),
      'c1',
      KG,
      false,
      false,
    );
    const checks = r.rows.filter((x) => x.kind === 'check');
    expect(checks.map((x) => x.line)).toEqual([
      'Completed',
      'Red flag',
      'Skipped',
      'Adherence first, most days',
    ]);
    const [none, flag, skip] = checks;
    expect(none).toMatchObject({ change: 'no change', flagged: false });
    expect(none?.kind === 'check' && none.body.none).toBe(true);
    expect(flag).toMatchObject({ flagged: true });
    expect(flag?.kind === 'check' && flag.body.note).toBe('Called her.');
    expect(skip).toMatchObject({ weight: null, change: null });
    expect(skip?.kind === 'check' && skip.body.skipped).toBe(
      'No weight or adherence was recorded for the week of Thu 15 Oct.',
    );
    expect(r.count).toBe('3 check-ins, 1 skipped');
  });

  it('opens on the twelve newest check-ins, with "Show n more" counting completed and skipped alike', () => {
    const evs = Array.from({ length: 15 }, (_, i) => ci(day(i), i % 5 === 0 ? null : 88 - i * 0.2));
    const cut = progressRecord(series(evs), 'c1', KG, false, false);
    expect(cut.rows.filter((x) => x.kind === 'check')).toHaveLength(RECORD_CUT);
    expect(cut.hidden).toBe(3);
    const all = progressRecord(series(evs), 'c1', KG, false, true);
    expect(all.rows.filter((x) => x.kind === 'check')).toHaveLength(15);
    expect(all.hidden).toBe(0);
  });

  it('with Everything, places other weigh-ins and plan versions by date and counts them', () => {
    const evs = [ci(day(1), 87.5), vit(day(2), { waistCm: 92, bodyFatPct: 24.1 }), pub(day(3), 3)];
    const r = progressRecord(series(evs), 'c1', KG, true, false);
    expect(kinds(r.rows).slice(-3)).toEqual(['plan', 'weigh', 'check']);
    expect(r.rows.find((x) => x.kind === 'weigh')).toMatchObject({
      weight: '85.0 kg',
      line: 'Weigh-in logged, waist 92\u00a0cm, body fat 24.1%, measured',
    });
    expect(r.rows.find((x) => x.kind === 'plan')).toMatchObject({
      line: 'Plan version 3 published',
    });
    expect(r.count).toBe('1 check-in, 2 other entries');
    expect(kinds(progressRecord(series(evs), 'c1', KG, false, false).rows)).not.toContain('weigh');
  });

  it('puts every weight in the coach unit and leaves the goal row out without a target', () => {
    const r = progressRecord(
      series([ci(day(1), 87.5)], goal({ targetWeightKg: null })),
      'c1',
      LB,
      false,
      false,
    );
    expect(kinds(r.rows)).toEqual(['today', 'check']);
    expect(r.rows[0]).toMatchObject({ planned: null });
    expect(r.rows[1]).toMatchObject({ weight: '192.9 lb', change: '−1.1 lb' });
  });

  it("words an open row's reason in the coach unit (review of #537, finding 1)", () => {
    const words = (units: UnitPrefs, over: Record<string, unknown>) => {
      const row = progressRecord(
        series([ci(day(1), 87.5, over)]),
        'c1',
        units,
        false,
        false,
      ).rows.find((r) => r.kind === 'check');
      if (row?.kind !== 'check') throw new Error('no check-in row');
      return row.body.reason?.map((w) => w.t).join('');
    };
    const hold = {
      verdict: 'HOLD',
      verdictReasons: [{ code: 'ON_TRACK', actualKgPerWeek: -0.52, expectedKgPerWeek: -0.5 }],
    };
    expect(words(LB, hold)).toBe(
      'Losing 1.15\u00a0lb a week against a planned 1.10\u00a0lb a week.',
    );
    expect(words(KG, hold)).toBe(
      'Losing 0.52\u00a0kg a week against a planned 0.50\u00a0kg a week.',
    );
    const plateau = {
      verdict: 'PLATEAU_PROTOCOL',
      verdictReasons: [{ code: 'PLATEAU', trendChangeKg: 0.3, spanDays: 21.4, meanAdherence: 4.2 }],
    };
    expect(words(LB, plateau)).toBe(
      'The trend moved 0.7\u00a0lb in 21 days with adherence at 4.2 of 5.',
    );
  });

  it("says too early to tell in the check-in's own words (check-in 5.14.3)", () => {
    const row = progressRecord(
      series([
        ci('2026-12-08', 80.6, {
          verdict: 'INSUFFICIENT_DATA',
          verdictReasons: [
            {
              code: 'TOO_EARLY_TO_TELL',
              lowKgPerWeek: -0.5,
              highKgPerWeek: 0.1,
              expectedKgPerWeek: -0.25,
            },
          ],
        }),
      ]),
      'c1',
      KG,
      false,
      false,
    ).rows.find((r) => r.kind === 'check');
    expect(row).toMatchObject({ line: 'Too early to tell' });
  });

  it('gives the empty line with no check-ins and none owed', () => {
    expect(progressRecord(series([]), 'c1', KG, false, false).empty).toBe(
      'The first one starts the record.',
    );
    expect(
      progressRecord(series([ci('2026-12-14', null, { status: 'DUE' })]), 'c1', KG, false, false)
        .empty,
    ).toBe('The first is due Mon 14 Dec. Each one adds a point to this path.');
  });
});
