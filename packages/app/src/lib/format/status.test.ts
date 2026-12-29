import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, expectTypeOf, it, vi } from 'vitest';
import type { Verdict } from '@gymos/contracts';
import type { StatusChipIcon, StatusChipTone } from '@gymos/ui';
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
// The kit's chip draws every icon F2 names, and every tone but 'neutral' (F5c): typecheck fails here otherwise.
expectTypeOf<StatusModule.StatusIcon>().toExtend<StatusChipIcon>();
expectTypeOf<Exclude<StatusModule.StatusTone, 'neutral'>>().toExtend<StatusChipTone>();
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

  it.each(['constructor', '__proto__'])('rejects the inherited key %s', (key) => {
    expect(() => f.notificationWords(key)).toThrow(new Error(`Unknown notification kind: ${key}`));
    expect(() => f.planStatusWords(key)).toThrow(new Error(`Unknown plan status: ${key}`));
    expect(() => f.verdictWords(key)).toThrow(new Error(`Unknown check-in verdict: ${key}`));
    expect(() =>
      f.clientStatusWords({ code: key, needsAttention: true, daysOverdue: null }),
    ).toThrow(new Error(`Unknown client status: ${key}`));
    expect(() =>
      f.trackStatusWords({ status: key, weighInsSinceStart: 3, goalStartDate: '2026-08-06' }),
    ).toThrow(new Error(`Unknown track status: ${key}`));
  });

  it('reads the approved samples', () => {
    expect(
      f.clientStatusWords({ code: 'CHECKIN_OVERDUE', needsAttention: true, daysOverdue: 109 }),
    ).toEqual({
      label: `Check${NBH}in 109${NBSP}d overdue`,
      icon: 'Clock',
      tone: 'warning',
    });
    expect(
      f.clientStatusWords({ code: null, needsAttention: false, daysOverdue: null }).label,
    ).toBe('On track');
    expect(f.verdictWords('INSUFFICIENT_DATA').label).toBe('Not enough data yet');
    expect(f.verdictWords('HOLD').label).toBe('On track');
    // The check-in doc's words (check-in design 5.14, O403 "Check-in doc words").
    expect(f.verdictWords('ADHERENCE_FOCUS').label).toBe('Adherence first');
    expect(f.verdictWords('REFER_REVIEW').label).toBe('Red flag');
    // No verdict on a completed check-in (design 5.10, open point 28).
    expect(f.verdictWords(null).label).toBe('Completed');
    expect(f.planStatusWords('DRAFT', 2).label).toBe('Draft v2');
    expect(f.planStatusWords('NEEDS_REVIEW', 2).label).toBe('Plan blocked');
    expect(f.notificationWords('CHECKIN_DUE').label).toBe(`Check${NBH}in due`);
  });

  it("gives each of Today's chips the kit sheet's icon and tone (F5c, O140, O142)", () => {
    const client = (code: string | null) =>
      f.clientStatusWords({ code, needsAttention: code !== null, daysOverdue: null });
    expect(client('RED_FLAG')).toEqual({ label: 'Red flag', icon: 'Flag', tone: 'danger' });
    expect(client('CHECKIN_OVERDUE')).toMatchObject({ icon: 'Clock', tone: 'warning' });
    expect(client('CHECKIN_DUE')).toEqual({
      label: `Check${NBH}in due`,
      icon: 'Calendar',
      tone: 'calm',
    });
    expect(client(null)).toEqual({ label: 'On track', icon: 'Check', tone: 'calm' });
    expect(f.planStatusWords('NEEDS_REVIEW')).toEqual({
      label: 'Plan blocked',
      icon: 'AlertTriangle',
      tone: 'warningSolid',
    });
    expect(f.planStatusWords('DRAFT', 1)).toEqual({
      label: 'Draft v1',
      icon: 'Pencil',
      tone: 'draft',
    });
    expect(f.PLANS_BLOCKED).toBe('Plans blocked');
    // A notification kind wears its client status's chip: one thing, one name on screen.
    for (const kind of ['RED_FLAG', 'CHECKIN_OVERDUE', 'CHECKIN_DUE'] as const) {
      expect(f.notificationWords(kind)).toEqual(client(kind));
    }
    expect(f.notificationWords('PLAN_NEEDS_REVIEW')).toEqual(f.planStatusWords('NEEDS_REVIEW'));
  });

  it("reads an intake draft's step from the draft, and throws on an impossible step", () => {
    expect(f.intakeDraftWords({ step: 3, total: 5 })).toEqual({
      label: 'Intake, step 3 of 5',
      icon: 'Pencil',
      tone: 'draft',
    });
    expect(f.intakeDraftWords({ step: 1, total: 1 }).label).toBe('Intake, step 1 of 1');
    for (const bad of [
      { step: 0, total: 5 },
      { step: 6, total: 5 },
      { step: 2.5, total: 5 },
    ]) {
      expect(() => f.intakeDraftWords(bad)).toThrow(/Invalid intake step/);
    }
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
