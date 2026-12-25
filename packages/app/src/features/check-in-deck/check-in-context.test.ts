import { describe, expect, it } from 'vitest';
import type { CheckIn } from '@gymos/contracts';
import { checkInAround, dueWords, goalPaceFor, plannedPace, weightParts } from './check-in-context';

const row = (
  id: string,
  scheduledFor: string,
  status: CheckIn['status'],
  weightKg: number | null = null,
) =>
  ({
    id,
    clientId: 'c',
    goalId: 'g',
    scheduledFor,
    completedAt: null,
    vitalsId: null,
    adherenceRating: 4,
    coachNotes: null,
    engineOutput: null,
    status,
    weightKg,
  }) as CheckIn;

// Newest first, as GET /v1/clients/{id}/check-ins lists them.
const items = [
  row('due', '2026-12-07', 'DUE'),
  row('k4', '2026-11-30', 'COMPLETED', 83.1),
  row('s3', '2026-11-23', 'SKIPPED'),
  row('k2', '2026-11-16', 'COMPLETED', 83.7),
  row('k1', '2026-11-09', 'COMPLETED', 84.2),
];

describe('what the check-in shows around it (design 5.2 to 5.4, 5.18)', () => {
  it('on the form: the due check-in, the last completed one and the weigh-ins before it', () => {
    const a = checkInAround(items, null);
    expect(a.due?.id).toBe('due');
    expect(a.before?.id).toBe('k4');
    expect(a.weighIns.map((w) => w.kg)).toEqual([84.2, 83.7, 83.1]);
    expect(a.latest).toBe(false);
  });

  it('on a finished check-in: the one before it, its neighbours and the next due date', () => {
    const a = checkInAround(items, items[1] ?? null);
    expect(a.before?.id).toBe('k2');
    expect(a.earlier?.id).toBe('s3');
    expect(a.later).toBeNull();
    expect(a.nextDue).toBe('2026-12-07');
    expect(a.latest).toBe(true);
    expect(a.weighIns.at(-1)).toEqual({ date: '2026-11-30', kg: 83.1, isNew: true });
  });

  it('on an earlier check-in: not the latest, with a later one', () => {
    const a = checkInAround(items, items[3] ?? null);
    expect(a.latest).toBe(false);
    expect(a.later?.id).toBe('s3');
    expect(a.earlier?.id).toBe('k1');
  });
});

describe('the due line and the planned pace', () => {
  it('says how late a due check-in is, and only the date when it is not late', () => {
    const now = new Date(2026, 11, 10, 12);
    expect(dueWords('2026-12-07', now)).toEqual({
      words: 'Due Mon 7 Dec, 3 days overdue',
      late: true,
    });
    expect(dueWords('2026-12-09', now).words).toBe('Due Wed 9 Dec, 1 day overdue');
    expect(dueWords('2026-12-14', now)).toEqual({ words: 'Due Mon 14 Dec', late: false });
  });

  it('takes the planned pace from the goal only for a check-in of that goal', () => {
    const goal = { id: 'g', expectedWeeklyDeltaKg: 0.24 };
    expect(goalPaceFor(goal, { goalId: 'g' })).toBe(0.24);
    expect(goalPaceFor(goal, undefined)).toBe(0.24);
    expect(goalPaceFor(goal, { goalId: 'before' })).toBeNull();
    expect(goalPaceFor(null, { goalId: 'g' })).toBeNull();
  });

  it('prints the planned pace with two decimals and a real minus', () => {
    expect(plannedPace(-0.5, 'kg')).toBe('−0.50\u00a0kg a week');
    expect(plannedPace(-0.5, 'lb')).toBe('−1.10\u00a0lb a week');
  });
});

describe('the hero weight', () => {
  it('splits the number from its unit, for the two sizes', () => {
    expect(weightParts(83.1, 'kg')).toEqual({ n: '83.1', u: 'kg' });
    expect(weightParts(83.1, 'lb')).toEqual({ n: '183.2', u: 'lb' });
  });
});
