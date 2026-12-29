import { describe, expect, it } from 'vitest';
import type { ClientDetail, ProgressEvent, ProgressSeries, Vitals } from '@gymos/contracts';
import type { UnitPrefs } from '@gymos/core/units';
import { clientPageFacts, type DetailGroup } from './client-page-facts';

const TODAY = '2026-12-10';
const METRIC: UnitPrefs = { weight: 'kg', height: 'cm', length: 'cm' };
const IMPERIAL: UnitPrefs = { weight: 'lb', height: 'ft_in', length: 'in' };

const goal: NonNullable<ClientDetail['goal']> = {
  id: 'g1',
  preset: 'LOSE',
  rate: 'STANDARD',
  startDate: '2026-10-01',
  startWeightKg: 88,
  targetWeightKg: 78,
  targetDate: '2027-03-01',
  expectedWeeklyDeltaKg: -0.5,
  targetKcal: null,
  initialTargets: null,
  tdeeEstimate: null,
  checkinWeekday: 1,
  status: 'ACTIVE',
};

const detail = (over: Partial<ClientDetail> = {}, client: object = {}): ClientDetail => ({
  client: {
    id: 'c1',
    name: 'Demo client 4',
    sex: 'F',
    dob: '1990-12-11',
    phone: null,
    email: null,
    heightCm: 165,
    activityLevel: 1.55,
    medicalFlags: null,
    intake: null,
    status: 'active',
    createdAt: '2026-09-14T08:00:00Z',
    ...client,
  },
  goal,
  latestWeightKg: 83.1,
  goalProgressPct: 49,
  status: null,
  dietaryProfile: null,
  plans: [
    {
      id: 'p1',
      version: 3,
      title: null,
      status: 'PUBLISHED',
      targets: { kcal: 2100, proteinG: 150, carbsG: 210, fatG: 70, fiberG: 30 },
      publishedAt: '2026-11-10T09:00:00Z',
    },
  ],
  recentCheckIns: [],
  ...over,
});

const checkIn = (date: string, over: object = {}): ProgressEvent => ({
  kind: 'CHECK_IN',
  id: `ci${date}`,
  goalId: 'g1',
  date,
  status: 'COMPLETED',
  completedAt: `${date}T10:00:00Z`,
  weightKg: null,
  changeKg: null,
  adherenceRating: 4,
  verdict: 'HOLD',
  verdictReasons: null,
  coachNotes: null,
  ...over,
});

const series = (events: ProgressEvent[]): ProgressSeries => ({ today: TODAY, goal: null, events });

const reading = (recordedOn: string, over: Partial<Vitals> = {}): Vitals => ({
  id: `v${recordedOn}`,
  recordedAt: `${recordedOn}T09:00:00Z`,
  recordedOn,
  weightKg: null,
  bodyFatPct: null,
  muscleMassKg: null,
  chestCm: null,
  waistCm: null,
  hipCm: null,
  armCm: null,
  armLeftCm: null,
  armRightCm: null,
  thighCm: null,
  thighLeftCm: null,
  thighRightCm: null,
  restingHr: null,
  bpSystolic: null,
  bpDiastolic: null,
  notes: null,
  ...over,
});

const pairs = (groups: DetailGroup[]): [string, string][] =>
  groups.flatMap((g) =>
    g.rows.map((r): [string, string] => [
      r.label,
      // The app's formatters keep a number with its unit by a non-breaking space.
      (r.change ? `${r.value} ${r.change}` : r.value).replace(/\u00a0/g, ' '),
    ]),
  );

describe('clientPageFacts: the details well at a glance (owner, 2026-12-11)', () => {
  // The vitals list comes newest first, as GET /v1/clients/{clientId}/vitals sends it.
  const VITALS = [
    reading('2026-12-08', { waistCm: 81.5, bodyFatPct: 24.1, armLeftCm: 30 }),
    reading('2026-11-12', { waistCm: 83, hipCm: 101.2 }),
    reading('2026-10-02', { waistCm: 84, bodyFatPct: 26 }),
    reading('2026-09-20', { waistCm: 90 }),
  ];
  // On one time axis, oldest first, as the progress series sends it.
  const EVENTS = [
    checkIn('2026-09-01', { goalId: 'old', adherenceRating: 1 }),
    checkIn('2026-10-12', { adherenceRating: 5 }),
    checkIn('2026-10-19', { status: 'SKIPPED', completedAt: null, adherenceRating: null }),
    checkIn('2026-11-02', { adherenceRating: 4 }),
    checkIn('2026-12-06', { adherenceRating: 4 }),
    checkIn('2026-12-13', { status: 'DUE', completedAt: null, adherenceRating: null }),
  ];

  it('every group in order, measurements from the goal start to the latest reading', () => {
    const groups = clientPageFacts(detail(), series(EVENTS), VITALS, METRIC, true);
    expect(groups.map((g) => g.label)).toEqual([undefined, 'Measurements', undefined]);
    expect(pairs(groups)).toEqual([
      ['Goal', 'Lose weight, 0.5 kg a week'],
      ['Started on', 'Thu 1 Oct'],
      ['Starting weight', '88.0 kg'],
      ['Current weight', '83.1 kg'],
      ['Target', '78.0 kg by Mon 1 Mar 2027'],
      ['Waist', '84 → 81.5 cm −2.5'],
      ['Hip', '101.2 cm'],
      ['Left arm', '30 cm'],
      ['Body fat, estimated', 'about 36%'],
      // The old goal's check-in (rating 1) does not count: (5 + 4 + 4) / 3.
      ['Adherence', 'Most days, 4.3 of 5'],
      ['Check-ins', '3 of 4 done'],
      ['Last check-in', 'Sun 6 Dec'],
      ['Next check-in', 'Sun 13 Dec'],
      // O414, question 1: the unit after a non-breaking space (`pairs` reads it as a space).
      ['Age', '35 yr'],
      ['Height', '165 cm'],
      ['Sex', 'Female'],
      ['Activity', 'Moderate'],
      ['Client since', 'Sep 2026'],
      ['Plan', 'Version 3'],
    ]);
    expect(groups.at(-1)?.rows.at(-1)?.chip).toEqual({ label: 'Published', dot: 'filled' });
  });

  it("reads a change's sign in words", () => {
    const rows = clientPageFacts(detail(), series([]), VITALS, METRIC, false)[1]?.rows ?? [];
    expect(rows[0]?.spoken?.replace(/\u00a0/g, ' ')).toBe('84 to 81.5 cm, down 2.5');
    expect(rows[1]?.spoken).toBeUndefined();
    const up = clientPageFacts(
      detail(),
      series([]),
      [reading('2026-12-01', { chestCm: 96.4 }), reading('2026-10-05', { chestCm: 96 })],
      METRIC,
      false,
    )[1]?.rows[0];
    expect([up?.change, up?.spoken?.replace(/\u00a0/g, ' ')]).toEqual([
      '+0.4',
      '96 to 96.4 cm, up 0.4',
    ]);
  });

  it("in the coach's units, the change worked out on the shown values", () => {
    const groups = clientPageFacts(detail(), series([]), VITALS, IMPERIAL, false);
    const all = Object.fromEntries(pairs(groups));
    expect(all.Goal).toBe('Lose weight, 1.1 lb a week');
    expect(all['Starting weight']).toBe('194.0 lb');
    expect(all['Current weight']).toBe('183.2 lb');
    expect(all.Waist).toBe('33.1 → 32.1 in −1');
    expect(all.Height).toBe('5 ft 5 in');
  });

  it('no body fat row for a client who has a typed value but no estimate', () => {
    const typed = [reading('2026-12-08', { waistCm: 81.5, bodyFatPct: 24.1 })];
    const labels = (client: object, vitals = typed) =>
      pairs(clientPageFacts(detail({}, client), series([]), vitals, METRIC, false)).map(
        ([label]) => label,
      );
    expect(labels({})).toContain('Body fat, estimated');
    expect(labels({ dob: '2007-01-01' })).not.toContain('Body fat, estimated');
    expect(labels({ dob: null })).not.toContain('Body fat, estimated');
    expect(labels({ medicalFlags: { pregnant: true } })).not.toContain('Body fat, estimated');
    expect(labels({ heightCm: null })).not.toContain('Body fat, estimated');
    expect(labels({}, [reading('2026-12-08', { bodyFatPct: 24.1 })])).not.toContain(
      'Body fat, estimated',
    );
    expect(labels({ dob: null })).not.toContain('Body fat');
  });

  it('a new client with almost nothing: no empty rows, no measurements group', () => {
    const groups = clientPageFacts(
      detail(
        { goal: null, latestWeightKg: null, plans: [] },
        { dob: null, heightCm: null, activityLevel: null },
      ),
      series([]),
      [],
      METRIC,
      true,
    );
    expect(pairs(groups)).toEqual([
      ['Sex', 'Female'],
      ['Client since', 'Sep 2026'],
    ]);
    expect(groups.every((g) => g.rows.length > 0)).toBe(true);
  });

  it('a goal with no completed check-in says so; no target weight, no Target row', () => {
    const all = Object.fromEntries(
      pairs(
        clientPageFacts(
          detail({ goal: { ...goal, targetWeightKg: null, targetDate: null } }),
          series([]),
          [],
          METRIC,
          false,
        ),
      ),
    );
    expect(all.Adherence).toBe('No check-ins yet');
    expect(all.Target).toBeUndefined();
    expect(all['Check-ins']).toBeUndefined();
  });

  it('the next check-in only while a step waits (the calm line says it otherwise)', () => {
    const labels = pairs(clientPageFacts(detail(), series(EVENTS), [], METRIC, false)).map(
      (p) => p[0],
    );
    expect(labels).not.toContain('Next check-in');
  });

  it('no invented age: a malformed or future date of birth has no Age row', () => {
    for (const dob of ['1990-02-30', 'not a date', '2030-01-01']) {
      const labels = pairs(clientPageFacts(detail({}, { dob }), series([]), [], METRIC, false)).map(
        (p) => p[0],
      );
      expect(labels).not.toContain('Age');
    }
    const born = pairs(
      clientPageFacts(detail({}, { dob: '1990-12-10' }), series([]), [], METRIC, false),
    );
    expect(Object.fromEntries(born).Age).toBe('36 yr');
  });
});
