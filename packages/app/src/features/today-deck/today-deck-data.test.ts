import { describe, expect, it, vi } from 'vitest';
import { daysBetween, parseTodayDeck, shortDate } from './today-deck-data';

const NOW = new Date(2026, 11, 6, 9, 0);

type FixtureWeight = { kg: number; at: string; recordedOn?: string };

const base = (id: string, name: string, reason: Record<string, unknown>) => {
  const weights: FixtureWeight[] = [
    { kg: 82.4, at: '2026-11-08' },
    { kg: 81.9, at: '2026-11-15' },
    { kg: 81.2, at: '2026-11-22' },
  ];
  return {
    clientId: id,
    clientName: name,
    weights,
    notes: [{ id: 'n1', body: 'Sleep is better.', createdAt: '2026-11-22' }],
    livePlan: { version: 3, publishedAt: '2026-10-01' },
    reason,
  };
};

const today = (over: Partial<Record<string, unknown>> = {}) => ({
  groups: {
    redFlags: [base('a', 'Ayesha Khan', { kind: 'RED_FLAG', since: '2026-12-04' })],
    plansBlocked: [],
    overdue: [
      base('b', 'Bilal Ahmed', {
        kind: 'CHECKIN_OVERDUE',
        checkInId: 'c1',
        scheduledFor: '2026-11-29',
        daysOverdue: 7,
      }),
      // The same client in two groups shows once, in the more urgent place.
      base('a', 'Ayesha Khan', {
        kind: 'CHECKIN_OVERDUE',
        checkInId: 'c2',
        scheduledFor: '2026-12-01',
        daysOverdue: 5,
      }),
    ],
    dueToday: [],
    drafts: [
      base('d', 'Dania Raza', {
        kind: 'DRAFT_AWAITING_PUBLISH',
        planId: 'p1',
        planVersion: 2,
        madeAt: '2026-12-03',
      }),
    ],
  },
  nextDueOn: '2026-12-09',
  week: { done: 3, total: 8 },
  ...over,
});

describe('parseTodayDeck', () => {
  it('orders red flags, overdue, drafts and shows each client once', () => {
    const r = parseTodayDeck(today(), NOW, 'kg');
    if (!r.ok) throw r.error;
    expect(r.data.clients.map((c) => [c.id, c.kind])).toEqual([
      ['a', 'flag'],
      ['b', 'overdue'],
      ['d', 'draft'],
    ]);
    expect(r.data.week).toEqual({ done: 3, total: 8 });
  });

  it('keeps each weigh-in with its date for the chart axis, oldest first, the last eight (O313)', () => {
    const r = parseTodayDeck(today(), NOW, 'kg');
    if (!r.ok) throw r.error;
    expect(r.data.clients[0]?.weights).toEqual([
      { kg: 82.4, date: '8 Nov' },
      { kg: 81.9, date: '15 Nov' },
      { kg: 81.2, date: '22 Nov' },
    ]);
    const many = today();
    const first = many.groups.redFlags[0];
    if (first === undefined) throw new Error('fixture');
    first.weights = Array.from({ length: 10 }, (_, i) => ({ kg: 80 + i, at: `2025-12-${10 + i}` }));
    const m = parseTodayDeck(many, NOW, 'kg');
    if (!m.ok) throw m.error;
    expect(m.data.clients[0]?.weights.map((w) => w.date)).toEqual(
      Array.from({ length: 8 }, (_, i) => `${12 + i} Dec 2025`),
    );
  });

  it('prints the chart date from the outlet day, as the weigh-in rows do, near midnight UTC', () => {
    const t = today();
    const first = t.groups.redFlags[0];
    if (first === undefined) throw new Error('fixture');
    first.weights = [
      { kg: 82, at: '2026-08-17T10:00:00Z' },
      { kg: 81.5, at: '2026-08-18T23:30:00Z' },
      { kg: 81, at: '2026-08-20T10:00:00Z' },
    ];
    const r = parseTodayDeck(t, new Date(2026, 7, 21, 9, 0), 'kg');
    if (!r.ok) throw r.error;
    const c = r.data.clients[0];
    expect(c?.weighIns[0]?.date).toBe('18 Aug');
    expect(c?.weights[1]?.date).toBe('18 Aug');
  });

  it("prints the outlet's day of a weight when the API sends it, in the chart and the rows", () => {
    const t = today();
    const first = t.groups.redFlags[0];
    if (first === undefined) throw new Error('fixture');
    first.weights = [
      { kg: 82, at: '2026-03-01T23:00:00Z', recordedOn: '2026-03-02' },
      { kg: 81.5, at: '2026-03-08T23:00:00Z', recordedOn: '2026-03-09' },
      { kg: 81, at: '2026-03-15T23:00:00Z', recordedOn: '2026-03-16' },
    ];
    const r = parseTodayDeck(t, new Date(2026, 2, 21, 9, 0), 'kg');
    if (!r.ok) throw r.error;
    const c = r.data.clients[0];
    expect(c?.weights.map((w) => w.date)).toEqual(['2 Mar', '9 Mar', '16 Mar']);
    expect(c?.weighIns[0]?.date).toBe('9 Mar');
  });

  it('sends a check-in to the check-in screen and a draft to the plan', () => {
    const r = parseTodayDeck(today(), NOW, 'kg');
    if (!r.ok) throw r.error;
    const [, overdue, draft] = r.data.clients;
    expect(overdue?.href).toBe('/clients/b/check-in');
    expect(overdue?.startsCheckIn).toBe(true);
    expect(draft?.href).toBe('/clients/d/plan');
    expect(draft?.days).toBe(3);
  });

  it.each([
    [
      'a food rule',
      { conflicts: [], ruleConflicts: [{ foodName: 'Chicken', rule: 'vegan' }] },
      'Plan v2 includes Chicken, which clashes with Vegan.',
    ],
    [
      'an allergy and a food rule',
      {
        conflicts: [{ foodName: 'Peanuts', allergen: 'peanut' }],
        ruleConflicts: [{ foodName: 'Chicken', rule: 'vegan' }],
      },
      'Plan v2 includes Peanuts, which clashes with peanut and 1 more.',
    ],
  ])('names the food of a plan held for %s', (_name, clashes, reason) => {
    const plansBlocked = [
      {
        ...base('e', 'Emaan Ali', { kind: 'PLAN_NEEDS_REVIEW', planId: 'p2', planVersion: 2 }),
        detail: { kind: 'PLAN_NEEDS_REVIEW', ...clashes },
      },
    ];
    const data = today();
    const r = parseTodayDeck({ ...data, groups: { ...data.groups, plansBlocked } }, NOW, 'kg');
    if (!r.ok) throw r.error;
    expect(r.data.clients.find((c) => c.id === 'e')?.reason).toBe(reason);
  });

  it('hides the week when nothing is owed (never "0 of 0", O200)', () => {
    const r = parseTodayDeck(today({ week: { done: 0, total: 0 } }), NOW, 'kg');
    if (!r.ok) throw r.error;
    expect(r.data.week).toBeNull();
  });

  it('refuses bad data at the boundary instead of crashing a part (issue 328)', () => {
    expect(parseTodayDeck(today({ week: { done: 9, total: 8 } }), NOW, 'kg').ok).toBe(false);
    expect(parseTodayDeck({ groups: null }, NOW, 'kg').ok).toBe(false);
    const badWeight = today();
    const first = badWeight.groups.redFlags[0];
    if (first === undefined) throw new Error('fixture');
    first.weights = [{ kg: -1, at: '2026-11-01' }];
    expect(parseTodayDeck(badWeight, NOW, 'kg').ok).toBe(false);
  });

  it('takes a saved name of any shape, so one client never stops Today from opening', () => {
    const named = (name: string) => {
      const data = today();
      const first = data.groups.redFlags[0];
      if (first === undefined) throw new Error('fixture');
      first.clientName = name;
      return parseTodayDeck(data, NOW, 'kg').ok;
    };
    expect(named('007')).toBe(true);
    expect(named('?')).toBe(true);
  });
});

describe("Today in the coach's unit (O696)", () => {
  const flagged = (changeKg: number) =>
    today({
      groups: {
        ...today().groups,
        redFlags: [
          {
            ...base('a', 'Ayesha Khan', { kind: 'RED_FLAG', since: '2026-12-04' }),
            detail: {
              kind: 'RED_FLAG',
              checkInId: 'c9',
              scheduledFor: '2026-12-04',
              flags: ['RAPID_LOSS'],
              reading: { flag: 'RAPID_LOSS', changeKg, days: 7 },
              moreFlags: 0,
            },
          },
        ],
        dueToday: [
          base('t', 'Tariq Mir', {
            kind: 'CHECKIN_DUE',
            checkInId: 'c3',
            scheduledFor: '2026-12-06',
          }),
        ],
      },
    });
  const deck = (changeKg: number, unit: 'kg' | 'lb') => {
    const r = parseTodayDeck(flagged(changeKg), NOW, unit);
    if (!r.ok) throw r.error;
    return r.data.clients;
  };

  it.each([
    [-3.1, 'kg', '−3.1'],
    [-3.1, 'lb', '−6.8'],
    [-12.5, 'lb', '−27.6'],
    [-45.3, 'lb', '−99.9'],
    [-50, 'lb', '−110'],
    [-50.1, 'lb', '−110'],
    [-110.2, 'kg', '−110'],
    [2, 'lb', '+4.4'],
  ] as const)('a change of %s kg in %s is "%s", five characters at most', (change, unit, num) => {
    const figure = deck(change, unit)[0]?.figure;
    expect(figure).toEqual({ num, unit, caption: 'in 7 days' });
    expect(num.length).toBeLessThanOrEqual(5);
  });

  it('the latest weight, the earlier weigh-ins and the graph unit', () => {
    const due = (unit: 'kg' | 'lb') => deck(-3.1, unit).find((c) => c.kind === 'due');
    expect(due('kg')?.figure).toEqual({ num: '81.2', unit: 'kg', caption: 'latest weigh-in' });
    expect(due('lb')?.figure).toEqual({ num: '179.0', unit: 'lb', caption: 'latest weigh-in' });
    expect(due('kg')?.weighIns.map((w) => w.weight)).toEqual(['81.9 kg']);
    expect(due('lb')?.weighIns.map((w) => w.weight)).toEqual(['180.6 lb']);
    expect(due('lb')?.unit).toBe('lb');
  });

  it('a change of a tenth of a pound is a change', () => {
    const data = flagged(-3.1);
    const first = data.groups.redFlags[0];
    if (first === undefined) throw new Error('fixture');
    first.weights = [
      { kg: 82.1, at: '2026-11-08' },
      { kg: 82.14, at: '2026-11-15' },
      { kg: 82, at: '2026-11-22' },
    ];
    const dir = (unit: 'kg' | 'lb') => {
      const r = parseTodayDeck(data, NOW, unit);
      if (!r.ok) throw r.error;
      return r.data.clients[0]?.weighIns[0]?.dir;
    };
    expect(dir('kg')).toBe('flat');
    expect(dir('lb')).toBe('up');
  });
});

describe("a red flag's link with no check-in (review of #537, finding 2)", () => {
  const href = (r: ReturnType<typeof parseTodayDeck>) => {
    if (!r.ok) throw r.error;
    return r.data.clients[0]?.href;
  };
  it('web: Progress', () => {
    expect(href(parseTodayDeck(today(), NOW, 'kg'))).toBe('/clients/a/progress');
  });
  it('native: History, until native Progress lands in PR D (O407)', async () => {
    vi.resetModules();
    vi.doMock('../shell/route-on-web', () => ({ ROUTES_ON_WEB: false }));
    const native = await import('./today-deck-data');
    expect(href(native.parseTodayDeck(today(), NOW, 'kg'))).toBe('/clients/a/history');
    vi.doUnmock('../shell/route-on-web');
  });
});

describe('dates', () => {
  it('writes "18 Aug" and counts whole days, never below zero', () => {
    expect(shortDate('2026-08-18')).toBe('18 Aug');
    expect(shortDate('2026-08-18T23:30:00Z')).toBe('18 Aug');
    expect(() => shortDate('soon')).toThrow();
    expect(daysBetween('2026-12-01', '2026-12-06')).toBe(5);
    expect(daysBetween('2026-12-07', '2026-12-06')).toBe(0);
  });
});
