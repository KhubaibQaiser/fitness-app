import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  ADAPTIVE,
  evaluateProgress,
  netTrendChangeKg,
  retargetMacros,
  trendWeights,
  weeklySlope,
  type AdaptiveInput,
  type VerdictReason,
  type WeighIn,
} from './adaptive';
import { CALORIE_FLOOR_KCAL, MAX_DEFICIT_FRACTION } from './floors';
import { type MacroTargets } from './types';

const DAY = 86_400_000;
const NOW = 1_750_000_000_000;

/** Daily weigh-ins ending at NOW: weight drifts by deltaPerDay each day. */
const daily = (startKg: number, deltaPerDay: number, days: number): WeighIn[] =>
  Array.from({ length: days }, (_, i) => ({
    t: NOW - (days - 1 - i) * DAY,
    weightKg: startKg + i * deltaPerDay,
  }));

const TARGETS: MacroTargets = { kcal: 2400, proteinG: 176, fatG: 72, carbsG: 262, fiberG: 34 };

const baseInput = (over: Partial<AdaptiveInput> = {}): AdaptiveInput => ({
  sex: 'M',
  weightKg: 80,
  goal: { preset: 'LOSE', rate: 'STANDARD', expectedWeeklyDeltaKg: -0.5 },
  currentTargets: TARGETS,
  tdeeEstimate: 2900,
  weighIns: daily(80, -0.5 / 7, 21),
  adherenceRatings: [4, 5, 4],
  hasMedicalFlags: false,
  now: NOW,
  ...over,
});

describe('trendWeights', () => {
  it('starts at the first weight and smooths subsequent points', () => {
    const trend = trendWeights(
      [
        { t: 0, weightKg: 100 },
        { t: DAY, weightKg: 90 },
      ],
      0.25,
    );
    expect(trend.map((p) => p.weightKg)).toEqual([100, 97.5]);
  });

  it('sorts chronologically before smoothing', () => {
    const trend = trendWeights(
      [
        { t: DAY, weightKg: 90 },
        { t: 0, weightKg: 100 },
      ],
      0.25,
    );
    expect(trend[0]?.weightKg).toBe(100);
  });
});

describe('weeklySlope', () => {
  it('returns 0 for empty and single-point series', () => {
    expect(weeklySlope([])).toBe(0);
    expect(weeklySlope([{ t: 0, weightKg: 80 }])).toBe(0);
  });

  it('computes kg/week from a linear series', () => {
    expect(
      weeklySlope([
        { t: 0, weightKg: 100 },
        { t: DAY, weightKg: 99 },
      ]),
    ).toBeCloseTo(-7, 6);
  });

  it('returns 0 when all points share a timestamp (zero variance)', () => {
    expect(
      weeklySlope([
        { t: 0, weightKg: 100 },
        { t: 0, weightKg: 90 },
      ]),
    ).toBe(0);
  });
});

describe('netTrendChangeKg', () => {
  it('is 0 for empty input and |last − first| otherwise', () => {
    expect(netTrendChangeKg([])).toBe(0);
    expect(
      netTrendChangeKg([
        { t: 0, weightKg: 80 },
        { t: DAY, weightKg: 79.2 },
      ]),
    ).toBeCloseTo(0.8, 6);
  });
});

describe('retargetMacros', () => {
  it('keeps protein fixed and absorbs the change into carbs', () => {
    const next = retargetMacros(TARGETS, 2200, 80);
    expect(next.proteinG).toBe(TARGETS.proteinG);
    expect(next.fatG).toBe(TARGETS.fatG);
    expect(next.kcal).toBe(2200);
    expect(next.carbsG).toBe(Math.round((2200 - 176 * 4 - 72 * 9) / 4));
  });

  it('degrades fat toward its 0.8 g/kg floor when carbs run out', () => {
    // 1300 kcal < protein(704) + current fat(648): fat must shrink, carbs near zero.
    const next = retargetMacros(TARGETS, 1300, 80);
    expect(next.proteinG).toBe(176);
    expect(next.fatG).toBe(Math.floor((1300 - 176 * 4) / 9)); // 66g — above the 64g floor
    expect(next.fatG).toBeGreaterThanOrEqual(Math.round(0.8 * 80));
    expect(next.carbsG).toBeLessThanOrEqual(1);
  });

  it('clamps carbs at zero when even floor fat cannot fit', () => {
    const next = retargetMacros(TARGETS, 1200, 80);
    expect(next.fatG).toBe(Math.round(0.8 * 80));
    expect(next.carbsG).toBe(0);
  });
});

describe('evaluateProgress — data sufficiency', () => {
  it('needs enough weigh-ins', () => {
    const verdict = evaluateProgress(baseInput({ weighIns: daily(80, -0.1, 3) }));
    expect(verdict.type).toBe('INSUFFICIENT_DATA');
  });

  it('needs enough span even with enough points', () => {
    const verdict = evaluateProgress(baseInput({ weighIns: daily(80, -0.1, 5) }));
    expect(verdict.type).toBe('INSUFFICIENT_DATA');
  });

  it('handles an empty series', () => {
    const verdict = evaluateProgress(baseInput({ weighIns: [] }));
    expect(verdict.type).toBe('INSUFFICIENT_DATA');
    expect(verdict.confidence).toBeGreaterThanOrEqual(0);
    expect(verdict.confidence).toBeLessThanOrEqual(1);
  });

  it('keeps a baseline weigh-in a few hours older than the window on a weekly cadence', () => {
    // Baseline logged Monday 09:00; the week-3 check-in is stamped Monday 12:00, 21d 3h later.
    const hour = DAY / 24;
    const weighIns = [
      { t: NOW - 21 * DAY - 3 * hour, weightKg: 90 },
      { t: NOW - 14 * DAY, weightKg: 89.6 },
      { t: NOW - 7 * DAY, weightKg: 89.2 },
      { t: NOW, weightKg: 88.8 },
    ];
    const verdict = evaluateProgress(baseInput({ weighIns }));
    expect(verdict.type).not.toBe('INSUFFICIENT_DATA');
  });

  it('still excludes a baseline older than the window plus its one-day grace', () => {
    const weighIns = [
      { t: NOW - 22 * DAY - DAY / 24, weightKg: 90 },
      { t: NOW - 14 * DAY, weightKg: 89.6 },
      { t: NOW - 7 * DAY, weightKg: 89.2 },
      { t: NOW, weightKg: 88.8 },
    ];
    expect(evaluateProgress(baseInput({ weighIns })).type).toBe('INSUFFICIENT_DATA');
  });

  it('ignores weigh-ins outside the window', () => {
    const stale = daily(80, -0.1, 21).map((w) => ({ ...w, t: w.t - 60 * DAY }));
    const verdict = evaluateProgress(baseInput({ weighIns: stale }));
    expect(verdict.type).toBe('INSUFFICIENT_DATA');
  });
});

describe('evaluateProgress — verdicts', () => {
  it('HOLDs when actual tracks expected within the band', () => {
    const verdict = evaluateProgress(baseInput());
    expect(verdict.type).toBe('HOLD');
    if (verdict.type === 'HOLD') {
      expect(
        Math.abs(verdict.actualWeeklyDeltaKg - verdict.expectedWeeklyDeltaKg),
      ).toBeLessThanOrEqual(ADAPTIVE.holdBandKgPerWeek);
      expect(verdict.observedTdeeEstimate).toBeGreaterThan(0);
    }
  });

  it('ADJUSTs down (damped, uncapped) when losing slower than expected with good adherence', () => {
    const verdict = evaluateProgress(
      baseInput({ weighIns: daily(80, -0.25 / 7, 21), adherenceRatings: [5, 5, 5] }),
    );
    expect(verdict.type).toBe('ADJUST_TARGETS');
    if (verdict.type === 'ADJUST_TARGETS') {
      expect(verdict.deltaKcalPerDay).toBeLessThan(0);
      expect(verdict.deltaKcalPerDay).toBeGreaterThanOrEqual(-ADAPTIVE.maxStepKcalPerDay);
      expect(verdict.clampedBySafety).toBe(false);
      expect(verdict.newTargets.kcal).toBe(TARGETS.kcal + verdict.deltaKcalPerDay);
      expect(verdict.newTargets.proteinG).toBe(TARGETS.proteinG);
    }
  });

  it('caps a single adjustment step at ±200 kcal/day', () => {
    const verdict = evaluateProgress(
      baseInput({ weighIns: daily(80, 0.1 / 7, 21), adherenceRatings: [5, 5, 5] }),
    );
    expect(verdict.type).toBe('ADJUST_TARGETS');
    if (verdict.type === 'ADJUST_TARGETS') {
      expect(verdict.deltaKcalPerDay).toBe(-ADAPTIVE.maxStepKcalPerDay);
      expect(verdict.clampedBySafety).toBe(false);
    }
  });

  it('clamps into the safe band instead of breaching floors/deficit cap', () => {
    const verdict = evaluateProgress(
      baseInput({
        currentTargets: { ...TARGETS, kcal: 2200 },
        weighIns: daily(80, 0.1 / 7, 21),
        adherenceRatings: [5, 5, 5],
      }),
    );
    expect(verdict.type).toBe('ADJUST_TARGETS');
    if (verdict.type === 'ADJUST_TARGETS') {
      const deficitFloor = Math.ceil(2900 * (1 - MAX_DEFICIT_FRACTION));
      expect(verdict.clampedBySafety).toBe(true);
      expect(verdict.newTargets.kcal).toBe(deficitFloor);
    }
  });

  it('ADJUSTs up when gaining slower than expected (GAIN direction sign)', () => {
    const verdict = evaluateProgress(
      baseInput({
        goal: { preset: 'GAIN', rate: 'STANDARD', expectedWeeklyDeltaKg: 0.25 },
        weighIns: daily(80, 0.04 / 7, 21),
        adherenceRatings: [5, 5, 5],
      }),
    );
    expect(verdict.type).toBe('ADJUST_TARGETS');
    if (verdict.type === 'ADJUST_TARGETS') {
      expect(verdict.deltaKcalPerDay).toBeGreaterThan(0);
    }
  });

  it('prescribes ADHERENCE_FOCUS instead of cutting targets when adherence is low', () => {
    const verdict = evaluateProgress(
      baseInput({ weighIns: daily(80, -0.25 / 7, 21), adherenceRatings: [2, 3, 2] }),
    );
    expect(verdict.type).toBe('ADHERENCE_FOCUS');
    if (verdict.type === 'ADHERENCE_FOCUS') {
      expect(verdict.meanAdherence).toBeLessThan(ADAPTIVE.adherenceFocusBelow);
    }
  });

  it('skips the adherence gate when no ratings exist and adjusts directly', () => {
    const verdict = evaluateProgress(
      baseInput({ weighIns: daily(80, -0.25 / 7, 21), adherenceRatings: [] }),
    );
    expect(verdict.type).toBe('ADJUST_TARGETS');
  });

  it('detects a LOSE plateau with high adherence and suggests the protocol', () => {
    const verdict = evaluateProgress(
      baseInput({ weighIns: daily(80, 0, 22), adherenceRatings: [4, 5, 4] }),
    );
    expect(verdict.type).toBe('PLATEAU_PROTOCOL');
  });

  it('does not run the plateau protocol when mean adherence is under 4', () => {
    // A plateau in every way but adherence: mean 3.67 is under plateauMinAdherence (4), and at or
    // above adherenceFocusBelow (3.5), so targets adjust.
    const verdict = evaluateProgress(
      baseInput({ weighIns: daily(80, 0, 22), adherenceRatings: [4, 4, 3] }),
    );
    expect(verdict.type).toBe('ADJUST_TARGETS');
  });

  it('does not run the plateau protocol for GAIN goals', () => {
    const verdict = evaluateProgress(
      baseInput({
        goal: { preset: 'GAIN', rate: 'STANDARD', expectedWeeklyDeltaKg: 0.25 },
        weighIns: daily(80, 0, 22),
        adherenceRatings: [4, 5, 4],
      }),
    );
    expect(verdict.type).toBe('ADJUST_TARGETS');
    if (verdict.type === 'ADJUST_TARGETS') expect(verdict.deltaKcalPerDay).toBeGreaterThan(0);
  });
});

describe('evaluateProgress — red flags', () => {
  it('refers on hypertensive-crisis blood pressure (systolic or diastolic)', () => {
    const systolic = evaluateProgress(baseInput({ vitals: { bpSystolic: 185, bpDiastolic: 95 } }));
    expect(systolic.type).toBe('REFER_REVIEW');
    if (systolic.type === 'REFER_REVIEW') expect(systolic.flags).toContain('BP_CRISIS');

    const diastolic = evaluateProgress(
      baseInput({ vitals: { bpSystolic: 130, bpDiastolic: 125 } }),
    );
    expect(diastolic.type).toBe('REFER_REVIEW');
    if (diastolic.type === 'REFER_REVIEW') expect(diastolic.flags).toContain('BP_CRISIS');
  });

  it('refers on elevated BP only when medical flags are present', () => {
    const withMedical = evaluateProgress(
      baseInput({ hasMedicalFlags: true, vitals: { bpSystolic: 145, bpDiastolic: 85 } }),
    );
    expect(withMedical.type).toBe('REFER_REVIEW');
    if (withMedical.type === 'REFER_REVIEW') {
      expect(withMedical.flags).toContain('BP_ELEVATED_WITH_MEDICAL');
    }

    const diastolicOnly = evaluateProgress(
      baseInput({ hasMedicalFlags: true, vitals: { bpSystolic: 120, bpDiastolic: 95 } }),
    );
    expect(diastolicOnly.type).toBe('REFER_REVIEW');
    if (diastolicOnly.type === 'REFER_REVIEW') {
      expect(diastolicOnly.flags).toContain('BP_ELEVATED_WITH_MEDICAL');
    }

    const withoutMedical = evaluateProgress(
      baseInput({ vitals: { bpSystolic: 145, bpDiastolic: 91 } }),
    );
    expect(withoutMedical.type).toBe('HOLD');
  });

  it('ignores partial BP readings', () => {
    const verdict = evaluateProgress(baseInput({ vitals: { bpSystolic: 190 } }));
    expect(verdict.type).toBe('HOLD');
  });

  it('refers on resting-HR spike over baseline; ignores missing baseline', () => {
    const spike = evaluateProgress(baseInput({ vitals: { restingHr: 75, baselineRestingHr: 58 } }));
    expect(spike.type).toBe('REFER_REVIEW');
    if (spike.type === 'REFER_REVIEW') expect(spike.flags).toContain('RHR_SPIKE');

    const noBaseline = evaluateProgress(baseInput({ vitals: { restingHr: 75 } }));
    expect(noBaseline.type).toBe('HOLD');
  });

  it('refers on sustained rapid loss (>1.5% BW/week over ≥14 days)', () => {
    const verdict = evaluateProgress(
      baseInput({ weighIns: daily(80, -0.22, 21), adherenceRatings: [5, 5] }),
    );
    expect(verdict.type).toBe('REFER_REVIEW');
    if (verdict.type === 'REFER_REVIEW') expect(verdict.flags).toContain('RAPID_LOSS');
  });

  it('does not flag rapid loss on short spans', () => {
    const verdict = evaluateProgress(
      baseInput({ weighIns: daily(80, -0.22, 13), adherenceRatings: [5, 5] }),
    );
    expect(verdict.type).not.toBe('REFER_REVIEW');
  });
});

describe('evaluateProgress — safety properties', () => {
  it('never recommends targets below floors or beyond the deficit cap (property)', () => {
    fc.assert(
      fc.property(
        fc.record({
          sex: fc.constantFrom('F' as const, 'M' as const),
          currentKcal: fc.integer({ min: 1200, max: 3500 }),
          tdee: fc.integer({ min: 1600, max: 4000 }),
          deltaPerDay: fc.double({ min: -0.12, max: 0.12, noNaN: true }),
          adherence: fc.constantFrom(4, 5),
          weightKg: fc.integer({ min: 50, max: 150 }),
        }),
        ({ sex, currentKcal, tdee, deltaPerDay, adherence, weightKg }) => {
          const verdict = evaluateProgress(
            baseInput({
              sex,
              weightKg,
              tdeeEstimate: tdee,
              currentTargets: { ...TARGETS, kcal: currentKcal },
              weighIns: daily(weightKg, deltaPerDay, 21),
              adherenceRatings: [adherence, adherence],
            }),
          );
          expect(verdict.confidence).toBeGreaterThanOrEqual(0);
          expect(verdict.confidence).toBeLessThanOrEqual(1);
          if (verdict.type === 'ADJUST_TARGETS') {
            expect(verdict.newTargets.kcal).toBeGreaterThanOrEqual(CALORIE_FLOOR_KCAL[sex]);
            expect(verdict.newTargets.kcal).toBeGreaterThanOrEqual(
              Math.ceil(tdee * (1 - MAX_DEFICIT_FRACTION)),
            );
            expect(verdict.newTargets.proteinG).toBe(TARGETS.proteinG);
            if (!verdict.clampedBySafety) {
              expect(Math.abs(verdict.deltaKcalPerDay)).toBeLessThanOrEqual(
                ADAPTIVE.maxStepKcalPerDay,
              );
            }
          }
          return true;
        },
      ),
    );
  });
});

/** One input per verdict type, with the reason data each must carry (F7.8, bug 8). */
const REASON_CASES: {
  name: string;
  input: AdaptiveInput;
  /** The engine's whole output on main before F7.8, to show nothing else moved. */
  before: Record<string, unknown>;
  reasonData: VerdictReason[];
}[] = [
  {
    name: 'INSUFFICIENT_DATA',
    input: baseInput({ weighIns: daily(80, -0.1, 3) }),
    before: {
      type: 'INSUFFICIENT_DATA',
      confidence: 0.44,
      reasons: ['need ≥4 weigh-ins over ≥10 days; have 3 over 2'],
    },
    reasonData: [
      { code: 'NOT_ENOUGH_WEIGH_INS', weighIns: 3, spanDays: 2, minWeighIns: 4, minSpanDays: 10 },
    ],
  },
  {
    name: 'HOLD',
    input: baseInput(),
    before: {
      type: 'HOLD',
      actualWeeklyDeltaKg: -0.45,
      expectedWeeklyDeltaKg: -0.5,
      observedTdeeEstimate: 2895,
      confidence: 0.95,
      reasons: ['on track: actual -0.45 vs expected -0.5 kg/wk (band ±0.15)'],
    },
    reasonData: [
      { code: 'ON_TRACK', actualKgPerWeek: -0.45, expectedKgPerWeek: -0.5, bandKgPerWeek: 0.15 },
    ],
  },
  {
    name: 'ADJUST_TARGETS',
    input: baseInput({ weighIns: daily(80, -0.25 / 7, 21), adherenceRatings: [5, 5, 5] }),
    before: {
      type: 'ADJUST_TARGETS',
      deltaKcalPerDay: -154,
      newTargets: { kcal: 2246, proteinG: 176, fatG: 72, carbsG: 224, fiberG: 31 },
      clampedBySafety: false,
      actualWeeklyDeltaKg: -0.22,
      expectedWeeklyDeltaKg: -0.5,
      observedTdeeEstimate: 2642,
      confidence: 0.99,
      reasons: ['deviation 0.28 kg/wk ⇒ energy gap 308 kcal/day; damped step 154 kcal'],
    },
    reasonData: [
      {
        code: 'OFF_TARGET',
        deviationKgPerWeek: 0.28,
        energyGapKcalPerDay: 308,
        stepKcalPerDay: 154,
        clampedBySafety: false,
      },
    ],
  },
  {
    name: 'ADJUST_TARGETS clamped into the safety band',
    input: baseInput({
      currentTargets: { ...TARGETS, kcal: 2200 },
      weighIns: daily(80, 0.1 / 7, 21),
      adherenceRatings: [5, 5, 5],
    }),
    before: {
      type: 'ADJUST_TARGETS',
      deltaKcalPerDay: -25,
      newTargets: { kcal: 2175, proteinG: 176, fatG: 72, carbsG: 206, fiberG: 30 },
      clampedBySafety: true,
      actualWeeklyDeltaKg: 0.09,
      expectedWeeklyDeltaKg: -0.5,
      observedTdeeEstimate: 2101,
      confidence: 0.99,
      reasons: [
        'deviation 0.59 kg/wk ⇒ energy gap 649 kcal/day; damped step 200 kcal (clamped into the safety band)',
      ],
    },
    reasonData: [
      {
        code: 'OFF_TARGET',
        deviationKgPerWeek: 0.59,
        energyGapKcalPerDay: 649,
        stepKcalPerDay: 200,
        clampedBySafety: true,
      },
    ],
  },
  {
    name: 'ADHERENCE_FOCUS',
    input: baseInput({ weighIns: daily(80, -0.25 / 7, 21), adherenceRatings: [2, 3, 2] }),
    before: {
      type: 'ADHERENCE_FOCUS',
      meanAdherence: 2.33,
      actualWeeklyDeltaKg: -0.22,
      expectedWeeklyDeltaKg: -0.5,
      observedTdeeEstimate: 2642,
      confidence: 0.83,
      reasons: [
        "off track but mean adherence 2.33 < 3.5. Changing targets a client isn't following helps nobody",
      ],
    },
    reasonData: [{ code: 'LOW_ADHERENCE', meanAdherence: 2.33, minAdherence: 3.5 }],
  },
  {
    name: 'PLATEAU_PROTOCOL',
    input: baseInput({ weighIns: daily(80, 0, 22), adherenceRatings: [4, 5, 4] }),
    before: {
      type: 'PLATEAU_PROTOCOL',
      actualWeeklyDeltaKg: 0,
      expectedWeeklyDeltaKg: -0.5,
      observedTdeeEstimate: 2400,
      confidence: 0.96,
      reasons: [
        'trend moved 0 kg over 21 days with adherence 4.33. Diet-break/refeed protocol suggested',
      ],
    },
    reasonData: [{ code: 'PLATEAU', trendChangeKg: 0, spanDays: 21, meanAdherence: 4.33 }],
  },
  {
    name: 'REFER_REVIEW with two flags',
    input: baseInput({
      vitals: { bpSystolic: 185, bpDiastolic: 95, restingHr: 75, baselineRestingHr: 58 },
    }),
    before: {
      type: 'REFER_REVIEW',
      flags: ['BP_CRISIS', 'RHR_SPIKE'],
      actualWeeklyDeltaKg: -0.45,
      expectedWeeklyDeltaKg: -0.5,
      observedTdeeEstimate: 2895,
      confidence: 0.95,
      reasons: ['red flag: BP_CRISIS', 'red flag: RHR_SPIKE'],
    },
    reasonData: [
      { code: 'RED_FLAG', flag: 'BP_CRISIS' },
      { code: 'RED_FLAG', flag: 'RHR_SPIKE' },
    ],
  },
  {
    name: 'REFER_REVIEW for elevated BP with medical flags',
    input: baseInput({ hasMedicalFlags: true, vitals: { bpSystolic: 145, bpDiastolic: 85 } }),
    before: {
      type: 'REFER_REVIEW',
      flags: ['BP_ELEVATED_WITH_MEDICAL'],
      actualWeeklyDeltaKg: -0.45,
      expectedWeeklyDeltaKg: -0.5,
      observedTdeeEstimate: 2895,
      confidence: 0.95,
      reasons: ['red flag: BP_ELEVATED_WITH_MEDICAL'],
    },
    reasonData: [{ code: 'RED_FLAG', flag: 'BP_ELEVATED_WITH_MEDICAL' }],
  },
  {
    name: 'REFER_REVIEW for rapid loss',
    input: baseInput({ weighIns: daily(80, -0.22, 21), adherenceRatings: [5, 5] }),
    before: {
      type: 'REFER_REVIEW',
      flags: ['RAPID_LOSS'],
      actualWeeklyDeltaKg: -1.37,
      expectedWeeklyDeltaKg: -0.5,
      observedTdeeEstimate: 3907,
      confidence: 0.99,
      reasons: ['red flag: RAPID_LOSS'],
    },
    reasonData: [{ code: 'RED_FLAG', flag: 'RAPID_LOSS' }],
  },
];

describe('evaluateProgress — reasons as data (F7.8)', () => {
  for (const { name, input, before, reasonData } of REASON_CASES) {
    it(`${name}: carries its reason data and leaves the decision and every number as they were`, () => {
      const { reasonData: actual, ...rest } = evaluateProgress(input);
      expect(actual).toEqual(reasonData);
      expect(rest).toEqual(before);
    });
  }

  it('covers every verdict type', () => {
    const types = new Set(REASON_CASES.map((c) => evaluateProgress(c.input).type));
    expect([...types].sort()).toEqual(
      [
        'ADHERENCE_FOCUS',
        'ADJUST_TARGETS',
        'INSUFFICIENT_DATA',
        'PLATEAU_PROTOCOL',
        'REFER_REVIEW',
        'HOLD',
      ].sort(),
    );
  });
});
