import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, expectTypeOf, it, vi } from 'vitest';
import type { Verdict } from '@gymos/contracts';
import type * as StatusModule from './status';

type Status = typeof StatusModule;
const NBH = '‑';
const NBSP = ' ';
const initialTz = process.env.TZ;

// The engine's enums, read from their source so a new value fails this test until it has words.
const dbEnum = (name: string): string[] => {
  const source = readFileSync(
    new URL('../../../../db/src/schema/enums.ts', import.meta.url),
    'utf8',
  );
  const body = new RegExp(`pgEnum\\('${name}', \\[([^\\]]*)\\]`).exec(source)?.[1];
  if (body === undefined) throw new Error(`enum ${name} not found`);
  return [...body.matchAll(/'([A-Z_]+)'/g)].map((m) => String(m[1]));
};
// The contract's verdict union: typecheck fails here until a new verdict type is listed (and so has words).
const VERDICTS = [
  'INSUFFICIENT_DATA',
  'HOLD',
  'ADHERENCE_FOCUS',
  'PLATEAU_PROTOCOL',
  'ADJUST_TARGETS',
  'REFER_REVIEW',
] as const satisfies readonly Verdict['type'][];
expectTypeOf<(typeof VERDICTS)[number]>().toEqualTypeOf<Verdict['type']>();
// The roster's reason codes have no typed source: the contract types `RosterStatus.code` as a string.
const ROSTER_CODES = ['RED_FLAG', 'CHECKIN_OVERDUE', 'OFF_TRACK', 'CHECKIN_DUE', 'NEW_CLIENT'];

describe.each(['Asia/Karachi', 'UTC'])('status words under TZ=%s', (tz) => {
  let f: Status;
  beforeAll(async () => {
    process.env.TZ = tz;
    vi.resetModules();
    f = await import('./status');
  });
  afterAll(() => {
    process.env.TZ = initialTz;
  });

  it('has words, an icon and a tone for every value of every enum', () => {
    const all = [
      ...dbEnum('notification_type').map(f.notificationWords),
      ...dbEnum('plan_status').map((s) => f.planStatusWords(s)),
      ...VERDICTS.map(f.verdictWords),
      ...ROSTER_CODES.map((code) =>
        f.clientStatusWords({ code, needsAttention: true, daysOverdue: null }),
      ),
    ];
    expect(dbEnum('notification_type')).toEqual([...f.NOTIFICATION_KINDS]);
    for (const words of all) {
      expect(words.label).not.toMatch(/[A-Z]{2,}|_/);
      expect(words.icon).toBeTruthy();
      expect(words.tone).toBeTruthy();
    }
  });

  it('throws on an unknown value', () => {
    expect(() => f.notificationWords('PAYMENT_DUE')).toThrow(/Unknown notification kind/);
    expect(() => f.planStatusWords('LIVE')).toThrow(/Unknown plan status/);
    expect(() => f.verdictWords('PANIC')).toThrow(/Unknown check-in verdict/);
    expect(() =>
      f.clientStatusWords({ code: 'LOST', needsAttention: true, daysOverdue: null }),
    ).toThrow(/Unknown client status/);
    expect(() =>
      f.trackStatusWords({
        status: 'sideways',
        weighInsSinceStart: 3,
        goalStartDate: '2026-08-06',
      }),
    ).toThrow(/Unknown track status/);
  });

  it('reads the approved samples', () => {
    expect(
      f.clientStatusWords({ code: 'CHECKIN_OVERDUE', needsAttention: true, daysOverdue: 109 }),
    ).toEqual({
      label: `Check${NBH}in 109${NBSP}d overdue`,
      icon: 'AlertTriangle',
      tone: 'danger',
    });
    expect(
      f.clientStatusWords({ code: null, needsAttention: false, daysOverdue: null }).label,
    ).toBe('On track');
    expect(f.verdictWords('INSUFFICIENT_DATA').label).toBe('Not enough data yet');
    expect(f.verdictWords('HOLD').label).toBe('On track');
    expect(f.planStatusWords('DRAFT', 2).label).toBe('Draft v2');
    expect(f.planStatusWords('NEEDS_REVIEW', 2).label).toBe('Needs review');
    expect(f.notificationWords('CHECKIN_DUE').label).toBe(`Check${NBH}in due`);
  });

  it('says "No weigh-ins since" a goal start with no weigh-in, not "Needs focus" (bug 13)', () => {
    expect(
      f.trackStatusWords({ status: 'behind', weighInsSinceStart: 0, goalStartDate: '2026-08-06' }),
    ).toEqual({ label: `No weigh${NBH}ins since 6 Aug`, icon: 'Scale', tone: 'neutral' });
    expect(
      f.trackStatusWords({ status: 'behind', weighInsSinceStart: 2, goalStartDate: '2026-08-06' })
        .label,
    ).toBe('Behind');
  });
});
