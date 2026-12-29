import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { kgToLb, lbToKg } from '../units';
import {
  ADAPTIVE,
  evaluateProgress,
  netTrendChangeKg,
  readProgress,
  retargetMacros,
  trendWeights,
  weeklyPace,
  weeklySlope,
  type AdaptiveInput,
  type VerdictReason,
  type WeighIn,
} from './adaptive';
import { kgAtBmi } from './bmi';
import { CALORIE_FLOOR_KCAL, clampToSafeKcal, MAX_DEFICIT_FRACTION } from './floors';
import {
  KCAL_PER_KG,
  LOSE_MACRO_WEIGHT_MAX_BMI,
  PROTEIN_G_PER_KG_MIN,
  tdee,
  type MacroBody,
} from './layer1';
import { ACTIVITY_LEVELS, GOAL_PRESETS, type MacroTargets } from './types';

const DAY = 86_400_000;
const NOW = 1_750_000_000_000;

/** Daily weigh-ins ending at NOW: weight drifts by deltaPerDay each day. */
const daily = (startKg: number, deltaPerDay: number, days: number): WeighIn[] =>
  Array.from({ length: days }, (_, i) => ({
    t: NOW - (days - 1 - i) * DAY,
    weightKg: startKg + i * deltaPerDay,
  }));

/** Weekly weigh-ins ending at NOW, on a straight line. */
const weekly = (startKg: number, kgPerWeek: number, count: number): WeighIn[] =>
  Array.from({ length: count }, (_, i) => ({
    t: NOW - (count - 1 - i) * 7 * DAY,
    weightKg: startKg + i * kgPerWeek,
  }));

const rated = (...ratings: number[]) =>
  ratings.map((rating, i) => ({ t: NOW - i * 7 * DAY, rating }));

const TARGETS: MacroTargets = { kcal: 2400, proteinG: 176, fatG: 72, carbsG: 262, fiberG: 34 };

const baseInput = (over: Partial<AdaptiveInput> = {}): AdaptiveInput => ({
  sex: 'M',
  weightKg: 80,
  heightCm: 180,
  goal: { preset: 'LOSE', rate: 'STANDARD', expectedWeeklyDeltaKg: -0.5 },
  currentTargets: TARGETS,
  tdeeEstimate: 2900,
  weighIns: daily(80, -0.5 / 7, 21),
  adherenceRatings: rated(4, 5, 4),
  hasMedicalFlags: false,
  now: NOW,
  ...over,
});

const expectMacroRule = (body: MacroBody, before: MacroTargets, next: MacroTargets) => {
  const { preset, weightKg, heightCm } = body;
  const losing = preset === 'LOSE';
  const countedKg = losing
    ? Math.min(weightKg, kgAtBmi(LOSE_MACRO_WEIGHT_MAX_BMI, heightCm))
    : weightKg;
  const fatMinG = Math.round(ADAPTIVE.fatGPerKgMin * countedKg);
  const lowestProteinG = losing
    ? Math.min(before.proteinG, Math.round(PROTEIN_G_PER_KG_MIN * countedKg))
    : before.proteinG;
  const leftForCarbsKcal = next.kcal - next.proteinG * 4 - next.fatG * 9;
  expect(next.proteinG).toBeLessThanOrEqual(before.proteinG);
  expect(next.proteinG).toBeGreaterThanOrEqual(lowestProteinG);
  if (next.proteinG < before.proteinG) {
    expect(next.fatG).toBe(fatMinG);
    expect(leftForCarbsKcal).toBeLessThan(4);
  }
  if (next.proteinG > lowestProteinG || next.fatG !== fatMinG) {
    expect(next.carbsG * 4 - leftForCarbsKcal).toBeLessThanOrEqual(2);
  } else {
    expect(next.carbsG).toBe(Math.round(Math.max(0, leftForCarbsKcal) / 4));
  }
};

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

describe('weeklyPace', () => {
  it('needs 3 weigh-ins over 13 days', () => {
    expect(weeklyPace(weekly(80, -0.5, 2), 80)).toBeNull();
    expect(weeklyPace(daily(80, -0.1, 13), 80)).toBeNull();
    expect(weeklyPace(daily(80, -0.1, 14), 80)).not.toBeNull();
    expect(weeklyPace(weekly(80, -0.5, 3), 80)).not.toBeNull();
  });

  it('reads a steady change as it is, whatever the order of the weigh-ins', () => {
    const weighIns = weekly(80, -0.5, 4);
    expect(weeklyPace(weighIns, 80)?.kgPerWeek).toBe(-0.5);
    expect(weeklyPace([...weighIns].reverse(), 80)).toEqual(weeklyPace(weighIns, 80));
  });

  it.each([
    ['3 weekly', weekly(80, -0.5, 3), 80, 0.46],
    ['4 weekly', weekly(80, -0.5, 4), 80, 0.29],
    ['5 weekly', weekly(80, -0.5, 5), 80, 0.21],
    ['6 weekly', weekly(80, -0.5, 6), 80, 0.16],
    ['7 weekly', weekly(80, -0.5, 7), 80, 0.12],
    ['daily for 22 days', daily(80, -0.5 / 7, 22), 80, 0.22],
    ['4 weekly at 160 kg', weekly(160, -0.5, 4), 160, 0.59],
  ])('gives a range that follows the data: %s', (_, weighIns, weightKg, margin) => {
    const pace = weeklyPace(weighIns, weightKg);
    expect(pace?.marginKgPerWeek).toBe(margin);
    expect(pace?.lowKgPerWeek).toBeCloseTo(-0.5 - margin, 6);
    expect(pace?.highKgPerWeek).toBeCloseTo(-0.5 + margin, 6);
  });
});

describe('readProgress', () => {
  it.each([
    ['no weigh-in', [], false, false, false],
    ['one weigh-in', weekly(80, -0.5, 1), false, false, false],
    ['two, a week apart', weekly(80, -0.5, 2), true, false, false],
    ['three over two weeks', weekly(80, -0.5, 3), true, true, false],
    ['four over three weeks', weekly(80, -0.5, 4), true, true, true],
  ])('%s: the change, then the pace, then enough for advice', (_n, w, change, pace, enough) => {
    const read = readProgress(w, -0.5);
    expect(read.progress.change !== null).toBe(change);
    expect(read.progress.pace !== null).toBe(pace);
    expect(read.enoughData).toBe(enough);
  });

  it('gives the same change and pace as a check-in over the same weigh-ins, in any order', () => {
    const weighIns = weekly(80, -0.5, 4);
    const verdict = evaluateProgress(baseInput({ weighIns, weightKg: 78.5 }));
    expect(readProgress([...weighIns].reverse(), -0.5).progress).toEqual(verdict.progress);
  });

  it('is too early to tell only with enough weigh-ins, and never without a planned change', () => {
    const flat = weekly(80, -0.1, 4);
    expect(readProgress(flat, -0.3).tooEarlyToTell).toBe(true);
    expect(readProgress(flat, 0).tooEarlyToTell).toBe(false);
    expect(readProgress(flat, null).tooEarlyToTell).toBe(false);
    expect(readProgress(weekly(80, -0.1, 3), -0.3).tooEarlyToTell).toBe(false);
  });

  it('flags a rapid loss from the first pace on', () => {
    expect(readProgress(weekly(80, -1.5, 3), -0.5).rapidLoss).toBe(true);
    expect(readProgress(weekly(80, -1.5, 2), -0.5).rapidLoss).toBe(false);
    expect(readProgress(weekly(80, -0.5, 4), -0.5).rapidLoss).toBe(false);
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
  const LOSE = { preset: 'LOSE', weightKg: 80, heightCm: 180 } as const;

  it('keeps protein fixed and absorbs the change into carbs', () => {
    const next = retargetMacros(TARGETS, 2200, LOSE);
    expect(next.proteinG).toBe(TARGETS.proteinG);
    expect(next.fatG).toBe(TARGETS.fatG);
    expect(next.kcal).toBe(2200);
    expect(next.carbsG).toBe(Math.round((2200 - 176 * 4 - 72 * 9) / 4));
  });

  it('degrades fat toward its 0.8 g/kg floor when carbs run out', () => {
    // 1300 kcal < protein(704) + current fat(648): fat must shrink, carbs near zero.
    const next = retargetMacros(TARGETS, 1300, LOSE);
    expect(next.proteinG).toBe(176);
    expect(next.fatG).toBe(Math.floor((1300 - 176 * 4) / 9)); // 66g — above the 64g floor
    expect(next.fatG).toBeGreaterThanOrEqual(Math.round(0.8 * 80));
    expect(next.carbsG).toBeLessThanOrEqual(1);
  });

  it('lowers protein last when a weight-loss plan still cannot fit', () => {
    expect(retargetMacros(TARGETS, 1200, LOSE)).toMatchObject({
      proteinG: 156,
      fatG: 64,
      carbsG: 0,
    });
  });

  it('stops protein at 1.6 g/kg, and never raises it', () => {
    expect(retargetMacros(TARGETS, 900, LOSE)).toMatchObject({ proteinG: 128, fatG: 64 });
    expect(retargetMacros({ ...TARGETS, proteinG: 100 }, 900, LOSE).proteinG).toBe(100);
  });

  it('counts both minimums on at most the weight at BMI 30 for weight loss', () => {
    const live = { kcal: 1900, proteinG: 242, fatG: 99, carbsG: 10, fiberG: 27 };
    const body = { preset: 'LOSE', weightKg: 110, heightCm: 172 } as const;
    expect(retargetMacros(live, 1650, body)).toMatchObject({
      proteinG: 242,
      fatG: 75,
      carbsG: 2,
    });
    expect(retargetMacros(live, 1500, body)).toMatchObject({
      proteinG: 215,
      fatG: 71,
      carbsG: 0,
    });
  });

  it.each(['RECOMP', 'MAINTAIN', 'GAIN'] as const)(
    'keeps protein and the whole-weight fat minimum for %s',
    (preset) => {
      const live = { kcal: 1900, proteinG: 220, fatG: 99, carbsG: 32, fiberG: 27 };
      expect(retargetMacros(live, 1500, { preset, weightKg: 110, heightCm: 172 })).toMatchObject({
        proteinG: 220,
        fatG: 88,
        carbsG: 0,
      });
    },
  );

  it('lowers protein only last and only for weight loss (property)', () => {
    fc.assert(
      fc.property(
        fc.record({
          preset: fc.constantFrom(...GOAL_PRESETS),
          weightKg: fc.integer({ min: 40, max: 250 }),
          heightCm: fc.integer({ min: 130, max: 210 }),
        }),
        fc.integer({ min: 800, max: 2500 }),
        fc.integer({ min: 40, max: 400 }),
        fc.integer({ min: 20, max: 200 }),
        (body, kcal, proteinG, fatG) => {
          const before = { ...TARGETS, proteinG, fatG };
          expectMacroRule(body, before, retargetMacros(before, kcal, body));
        },
      ),
      { numRuns: 2000 },
    );
  });

  it('never adds up to more than the calories at any safe target for weight loss (property)', () => {
    fc.assert(
      fc.property(
        fc.record({
          sex: fc.constantFrom('F' as const, 'M' as const),
          ageYears: fc.integer({ min: 16, max: 90 }),
          heightCm: fc.integer({ min: 130, max: 210 }),
          weightKg: fc.integer({ min: 40, max: 250 }),
          activity: fc.constantFrom(...ACTIVITY_LEVELS),
        }),
        fc.integer({ min: 0, max: 400 }),
        fc.integer({ min: 0, max: 200 }),
        (body, proteinG, fatG) => {
          const kcal = clampToSafeKcal(0, tdee(body), body.sex, {
            weightKg: body.weightKg,
            kcalPerKg: KCAL_PER_KG,
          });
          const next = retargetMacros({ ...TARGETS, proteinG, fatG }, kcal, {
            preset: 'LOSE',
            ...body,
          });
          expect(next.proteinG * 4 + next.fatG * 9 + next.carbsG * 4).toBeLessThanOrEqual(kcal + 2);
        },
      ),
      { numRuns: 2000 },
    );
  });
});

describe('evaluateProgress — data sufficiency', () => {
  it.each([
    [0, false],
    [0.9, false],
    [1, true],
  ])('shows a change over %s days: %s', (days, shown) => {
    const weighIns = [
      { t: NOW - days * DAY, weightKg: 80 },
      { t: NOW, weightKg: 80.6 },
    ];
    const { change } = evaluateProgress(baseInput({ weighIns })).progress;
    expect(change).toEqual(shown ? { changeKg: 0.6, days, weighIns: 2 } : null);
  });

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

  it('needs 20 days before it judges the targets', () => {
    expect(evaluateProgress(baseInput({ weighIns: daily(80, -0.5 / 7, 20) })).type).toBe(
      'INSUFFICIENT_DATA',
    );
    expect(evaluateProgress(baseInput({ weighIns: daily(80, -0.5 / 7, 21) })).type).toBe('HOLD');
  });

  it.each([
    ['nothing from one weigh-in', weekly(80, -0.8, 1), null, false],
    [
      'the change from the second',
      weekly(80, -0.8, 2),
      { changeKg: -0.8, days: 7, weighIns: 2 },
      false,
    ],
    [
      'the weekly pace from the third',
      weekly(80, -0.8, 3),
      { changeKg: -1.6, days: 14, weighIns: 3 },
      true,
    ],
    ['both beside a verdict', weekly(80, -0.8, 4), { changeKg: -2.4, days: 21, weighIns: 4 }, true],
  ])('shows %s', (_, weighIns, change, hasPace) => {
    const { progress } = evaluateProgress(baseInput({ weighIns }));
    expect(progress.change).toEqual(change);
    expect(progress.pace).toEqual(hasPace ? weeklyPace(weighIns, 80) : null);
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

  it.each([-0.35, -0.5, -0.75])(
    'reads four weekly weigh-ins at %s kg a week as that pace',
    (kgPerWeek) => {
      const verdict = evaluateProgress(baseInput({ weighIns: weekly(80, kgPerWeek, 4) }));
      expect(verdict.type).toBe('HOLD');
      if (verdict.type === 'HOLD') expect(verdict.actualWeeklyDeltaKg).toBe(kgPerWeek);
    },
  );

  it('holds within a band that narrows as weigh-ins add up', () => {
    const fast = -0.75;
    expect(evaluateProgress(baseInput({ weighIns: weekly(80, fast, 4) })).type).toBe('HOLD');
    expect(evaluateProgress(baseInput({ weighIns: daily(80, fast / 7, 23) })).type).toBe(
      'ADJUST_TARGETS',
    );
  });

  it('ADJUSTs down (damped, uncapped) when losing slower than expected with good adherence', () => {
    const verdict = evaluateProgress(
      baseInput({ weighIns: daily(80, -0.25 / 7, 21), adherenceRatings: rated(5, 5, 5) }),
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
      baseInput({ weighIns: daily(80, 0.1 / 7, 21), adherenceRatings: rated(5, 5, 5) }),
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
        adherenceRatings: rated(5, 5, 5),
      }),
    );
    expect(verdict.type).toBe('ADJUST_TARGETS');
    if (verdict.type === 'ADJUST_TARGETS') {
      const deficitFloor = Math.ceil(2900 * (1 - MAX_DEFICIT_FRACTION));
      expect(verdict.clampedBySafety).toBe(true);
      expect(verdict.newTargets.kcal).toBe(deficitFloor);
    }
  });

  it('lowers the protein of an old weight-loss plan, counted on at most the weight at BMI 30', () => {
    const verdict = evaluateProgress(
      baseInput({
        weightKg: 110,
        heightCm: 172,
        currentTargets: { kcal: 1700, proteinG: 242, fatG: 81, carbsG: 1, fiberG: 24 },
        tdeeEstimate: 2000,
        weighIns: daily(110, 0.1 / 7, 21),
        adherenceRatings: rated(5, 5, 5),
      }),
    );
    expect(verdict).toMatchObject({
      type: 'ADJUST_TARGETS',
      newTargets: { kcal: 1500, proteinG: 215, fatG: 71, carbsG: 0 },
    });
  });

  it('ADJUSTs up when gaining slower than expected (GAIN direction sign)', () => {
    const verdict = evaluateProgress(
      baseInput({
        goal: { preset: 'GAIN', rate: 'STANDARD', expectedWeeklyDeltaKg: 0.25 },
        weighIns: daily(80, -0.1 / 7, 21),
        adherenceRatings: rated(5, 5, 5),
      }),
    );
    expect(verdict.type).toBe('ADJUST_TARGETS');
    if (verdict.type === 'ADJUST_TARGETS') {
      expect(verdict.deltaKcalPerDay).toBeGreaterThan(0);
    }
  });

  it('prescribes ADHERENCE_FOCUS instead of cutting targets when adherence is low', () => {
    const verdict = evaluateProgress(
      baseInput({ weighIns: daily(80, -0.25 / 7, 21), adherenceRatings: rated(2, 3, 2) }),
    );
    expect(verdict.type).toBe('ADHERENCE_FOCUS');
    if (verdict.type === 'ADHERENCE_FOCUS') {
      expect(verdict.meanAdherence).toBeLessThan(ADAPTIVE.adherenceFocusBelow);
    }
  });

  it('skips the adherence gate when no ratings exist and adjusts directly', () => {
    const verdict = evaluateProgress(
      baseInput({ weighIns: daily(80, -0.25 / 7, 21), adherenceRatings: rated() }),
    );
    expect(verdict.type).toBe('ADJUST_TARGETS');
  });

  it('detects a LOSE plateau with high adherence and suggests the protocol', () => {
    const verdict = evaluateProgress(
      baseInput({ weighIns: daily(80, 0, 22), adherenceRatings: rated(4, 5, 4) }),
    );
    expect(verdict.type).toBe('PLATEAU_PROTOCOL');
  });

  it('does not run the plateau protocol when mean adherence is under 4', () => {
    // A plateau in every way but adherence: mean 3.67 is under plateauMinAdherence (4), and at or
    // above adherenceFocusBelow (3.5), so targets adjust.
    const verdict = evaluateProgress(
      baseInput({ weighIns: daily(80, 0, 22), adherenceRatings: rated(4, 4, 3) }),
    );
    expect(verdict.type).toBe('ADJUST_TARGETS');
  });

  it('does not run the plateau protocol for GAIN goals', () => {
    const verdict = evaluateProgress(
      baseInput({
        goal: { preset: 'GAIN', rate: 'STANDARD', expectedWeeklyDeltaKg: 0.25 },
        weighIns: daily(80, 0, 22),
        adherenceRatings: rated(4, 5, 4),
      }),
    );
    expect(verdict.type).toBe('ADJUST_TARGETS');
    if (verdict.type === 'ADJUST_TARGETS') expect(verdict.deltaKcalPerDay).toBeGreaterThan(0);
  });
});

describe('evaluateProgress — too early to tell', () => {
  const goal = (preset: 'LOSE' | 'GAIN' | 'MAINTAIN', expectedWeeklyDeltaKg: number) => ({
    preset,
    rate: 'CONSERVATIVE' as const,
    expectedWeeklyDeltaKg,
  });

  it.each([
    ['a slow loss goal and no change', goal('LOSE', -0.25), 0],
    ['a slow loss goal and that loss', goal('LOSE', -0.25), -0.25],
    ['a slow gain goal and a small loss', goal('GAIN', 0.25), -0.03],
    ['a slow gain goal and no change', goal('GAIN', 0.12), 0],
  ])('gives no advice from four weekly weigh-ins with %s', (_, plan, kgPerWeek) => {
    const verdict = evaluateProgress(
      baseInput({
        goal: plan,
        weighIns: weekly(80, kgPerWeek, 4),
        adherenceRatings: rated(5, 5, 5),
      }),
    );
    expect(verdict.type).toBe('INSUFFICIENT_DATA');
    expect(verdict.reasonData).toEqual([
      {
        code: 'TOO_EARLY_TO_TELL',
        lowKgPerWeek: verdict.progress.pace?.lowKgPerWeek,
        highKgPerWeek: verdict.progress.pace?.highKgPerWeek,
        expectedKgPerWeek: plan.expectedWeeklyDeltaKg,
      },
    ]);
  });

  it.each([
    ['on track when the range leaves out no change', goal('LOSE', -0.25), -0.3, 'HOLD'],
    ['on track on a goal of no change', goal('MAINTAIN', 0), 0, 'HOLD'],
    ['a plateau when the range leaves out the goal', goal('LOSE', -0.5), 0, 'PLATEAU_PROTOCOL'],
    ['new targets when the range leaves out the goal', goal('GAIN', 0.5), 0, 'ADJUST_TARGETS'],
  ])('still says %s', (_, plan, kgPerWeek, type) => {
    const verdict = evaluateProgress(
      baseInput({
        goal: plan,
        weighIns: weekly(80, kgPerWeek, 4),
        adherenceRatings: rated(5, 5, 5),
      }),
    );
    expect(verdict.type).toBe(type);
  });

  describe('with a longer look back', () => {
    const slowLoss = goal('LOSE', -0.25);
    const since = (days: number) => NOW - days * DAY;
    const evaluate = (weighIns: WeighIn[], kcalUnchangedSince?: number, plan = slowLoss) =>
      evaluateProgress(
        baseInput({
          goal: plan,
          weighIns,
          adherenceRatings: rated(5, 5, 5),
          ...(kcalUnchangedSince === undefined ? {} : { kcalUnchangedSince }),
        }),
      );

    it('tells a steady weight from the planned loss after 6 weekly weigh-ins', () => {
      expect(evaluate(weekly(80, 0, 6), since(60)).type).toBe('PLATEAU_PROTOCOL');
      expect(evaluate(weekly(80, -0.25, 6), since(60)).type).toBe('HOLD');
    });

    it('still says it is too early when the longer range holds both, with that range', () => {
      const verdict = evaluate(weekly(80, -0.12, 5), since(60));
      expect(verdict.type).toBe('INSUFFICIENT_DATA');
      expect(verdict.progress).toMatchObject({
        change: { days: 28, weighIns: 5 },
        pace: { marginKgPerWeek: 0.21 },
      });
    });

    it('never looks past the last change of calories, or further when that is not known', () => {
      const weighIns = weekly(80, 0, 7);
      expect(evaluate(weighIns, since(28)).progress.change?.weighIns).toBe(5);
      for (const unknownOrRecent of [undefined, since(7)]) {
        expect(evaluate(weighIns, unknownOrRecent).progress.change?.weighIns).toBe(4);
      }
    });

    it.each([
      ['a steady weight', goal('GAIN', 0.1), 0],
      ['a small change the other way', goal('GAIN', 0.1), -0.03],
      ['a steady weight on a loss goal', goal('LOSE', -0.11), 0],
      ['a goal at the edge of the band', goal('GAIN', 0.15), 0],
    ])('says it is too early for a light client with a tiny goal and %s', (_, plan, kgPerWeek) => {
      const light = (weighIns: WeighIn[]) =>
        evaluateProgress(
          baseInput({
            weightKg: 60,
            goal: plan,
            weighIns,
            adherenceRatings: rated(5, 5, 5),
            kcalUnchangedSince: since(60),
          }),
        );
      const verdict = light(weekly(60, kgPerWeek, 7));
      expect(verdict.progress.change?.weighIns).toBe(7);
      expect(verdict.reasonData).toMatchObject([{ code: 'TOO_EARLY_TO_TELL' }]);
      expect(light(weekly(60, plan.expectedWeeklyDeltaKg, 7)).type).toBe('HOLD');
    });

    it('still advises a client with a goal outside the band whose weight is steady', () => {
      expect(evaluate(weekly(80, 0, 7), since(60), goal('GAIN', 0.16)).type).toBe('ADJUST_TARGETS');
    });

    it('looks back 6 weeks at the most', () => {
      const verdict = evaluate(weekly(80, 0, 12), since(200));
      expect(verdict.progress.change).toMatchObject({ days: 42, weighIns: 7 });
    });

    const weeklyWeights = (...kg: number[]): WeighIn[] =>
      kg.map((weightKg, i) => ({ t: NOW - (kg.length - 1 - i) * 7 * DAY, weightKg }));
    const inPounds = (weighIns: WeighIn[]): WeighIn[] =>
      weighIns.map((w) => ({ ...w, weightKg: lbToKg(Number(kgToLb(w.weightKg).toFixed(1))) }));
    const slowGain = goal('GAIN', 0.25);

    describe.each([
      ['kg', (weighIns: WeighIn[]) => weighIns],
      ['lb', inPounds],
    ])('weights typed in %s', (_, typed) => {
      it.each([
        [
          'gained 1.5 kg in week 1',
          slowLoss,
          weeklyWeights(80, 81.5, 81.25, 81, 80.75, 80.5, 80.25),
        ],
        ['gained for 3 weeks', slowLoss, weeklyWeights(80, 80.25, 80.5, 80.75, 80.5, 80.25, 80)],
        ['lost 2 kg in week 1', slowLoss, weeklyWeights(80, 78, 77.75, 77.5, 77.25, 77, 76.75)],
        [
          'gained 2 kg in week 1 on a gain goal',
          slowGain,
          weeklyWeights(80, 82, 82.25, 82.5, 82.75, 83, 83.25),
        ],
        [
          'lost 1.5 kg in week 1 on a gain goal',
          slowGain,
          weeklyWeights(80, 78.5, 78.75, 79, 79.25, 79.5, 79.75),
        ],
      ])('gives no advice to a client who %s and is on pace since then', (__, plan, weighIns) => {
        const verdict = evaluate(typed(weighIns), since(60), plan);
        expect(verdict).toEqual(evaluate(typed(weighIns), undefined, plan));
        expect(verdict.reasonData).toMatchObject([{ code: 'TOO_EARLY_TO_TELL' }]);
      });

      it('keeps "on track" for 3 flat weeks and then the planned pace', () => {
        const weighIns = typed(weeklyWeights(80, 80, 80, 80, 79.75, 79.5, 79.25));
        expect(evaluate(weighIns, since(60)).type).toBe('HOLD');
      });

      it('still advises a client whose weight never moves', () => {
        const flat = typed(weekly(80, 0, 7));
        expect(evaluate(flat, since(60)).type).toBe('PLATEAU_PROTOCOL');
        expect(evaluate(flat, since(60), slowGain).type).toBe('ADJUST_TARGETS');
      });
    });

    it.each([
      ['0.15 kg a week from the goal', -0.4, 'INSUFFICIENT_DATA'],
      ['0.16 kg a week from the goal', -0.41, 'ADJUST_TARGETS'],
    ])('counts a recent pace %s', (_, kgPerWeek, type) => {
      const recent = [0, 1, 2, 3].map((week) => 120 + week * kgPerWeek);
      const verdict = evaluateProgress(
        baseInput({
          weightKg: 120,
          goal: slowLoss,
          weighIns: weeklyWeights(123, 122.5, 122, ...recent),
          adherenceRatings: rated(5, 5, 5),
          kcalUnchangedSince: since(60),
        }),
      );
      expect(verdict.type).toBe(type);
    });

    it.each([
      ['0.15', [59.64, 59.36, 59.64, 59.49, 59.23, 58.85, 59.65], -0.2, -0.05],
      ['0.15 on the other side', [60, 59.65, 59.3, 58.95, 58.6, 58.25, 57.9], -0.2, -0.35],
    ])('is on track at exactly %s kg a week from the goal', (_, kg, plan, pace) => {
      const verdict = evaluateProgress(
        baseInput({
          weightKg: 60,
          goal: goal('LOSE', plan),
          weighIns: weeklyWeights(...kg),
          adherenceRatings: rated(5, 5, 5, 5, 5, 5, 5),
          kcalUnchangedSince: since(60),
        }),
      );
      expect(verdict.progress.pace?.kgPerWeek).toBe(pace);
      expect(verdict.type).toBe('HOLD');
    });

    it('never hides a red flag from a client who is on pace now', () => {
      const weighIns = weeklyWeights(90, 86, 82, 79, 78.75, 78.5, 78.25);
      expect(evaluate(weighIns.slice(-4)).type).toBe('INSUFFICIENT_DATA');
      expect(evaluate(weighIns, since(60))).toMatchObject({
        type: 'REFER_REVIEW',
        flags: ['RAPID_LOSS'],
      });
      expect(
        evaluateProgress(
          baseInput({
            goal: slowLoss,
            weighIns: weeklyWeights(80, 81.5, 81.25, 81, 80.75, 80.5, 80.25),
            kcalUnchangedSince: since(60),
            vitals: { bpSystolic: 185, bpDiastolic: 95 },
          }),
        ),
      ).toMatchObject({ type: 'REFER_REVIEW', flags: ['BP_CRISIS'] });
    });

    it.each([
      ['with the first weigh-in', 0],
      ['a few hours after it', 4],
    ])('leaves out the rating given on the day the calories changed, %s', (_, hours) => {
      const weighIns = weeklyWeights(80, 80.2, 80, 80.1, 80.15);
      const verdict = evaluateProgress(
        baseInput({
          goal: slowLoss,
          weighIns: [{ t: since(28) - (hours * DAY) / 24, weightKg: 80 }, ...weighIns.slice(1)],
          adherenceRatings: rated(4, 4, 4, 4, 1),
          kcalUnchangedSince: since(28.5),
        }),
      );
      expect(verdict.progress.change?.weighIns).toBe(5);
      expect(verdict.reasonData).toMatchObject([{ code: 'PLATEAU', meanAdherence: 4 }]);
    });

    it.each([
      ['without a known calorie change', goal('LOSE', -0.5), undefined, 4],
      ['with a plan older than the look back', slowLoss, since(200), 7],
    ])(
      'leaves out the rating given at the first weigh-in %s',
      (_, plan, kcalUnchangedSince, weeks) => {
        const verdict = evaluateProgress(
          baseInput({
            goal: plan,
            weighIns: weekly(80, 0.03, 12),
            adherenceRatings: rated(...Array.from({ length: weeks - 1 }, () => 4), 1, 1, 1),
            ...(kcalUnchangedSince === undefined ? {} : { kcalUnchangedSince }),
          }),
        );
        expect(verdict.progress.change?.weighIns).toBe(weeks);
        expect(verdict.reasonData).toMatchObject([{ code: 'PLATEAU', meanAdherence: 4 }]);
      },
    );

    it('leaves out a rating given one day after the calories and the weigh-ins began', () => {
      const verdict = evaluateProgress(
        baseInput({
          goal: slowLoss,
          weighIns: [{ t: since(29), weightKg: 80 }, ...weeklyWeights(80, 80.2, 80, 80.1, 80.15)],
          adherenceRatings: rated(4, 4, 4, 4, 1),
          kcalUnchangedSince: since(29),
        }),
      );
      expect(verdict.progress.change?.weighIns).toBe(6);
      expect(verdict.reasonData).toMatchObject([{ code: 'PLATEAU', meanAdherence: 4 }]);
    });

    it('leaves out a rating one day after the first weigh-in without a calorie change', () => {
      const verdict = evaluateProgress(
        baseInput({
          goal: goal('LOSE', -0.5),
          weighIns: daily(80, 0, 29),
          adherenceRatings: rated(4, 4, 4, 1, 1),
        }),
      );
      expect(verdict.reasonData).toMatchObject([{ code: 'PLATEAU', meanAdherence: 4 }]);
    });

    it.each([
      ['counts a rating exactly 3.5 days', 0, 3],
      ['leaves out a rating a minute less than 3.5 days', 1, 4],
    ])('%s after the first weigh-in', (_, minutes, meanAdherence) => {
      const verdict = evaluateProgress(
        baseInput({
          goal: goal('LOSE', -0.5),
          weighIns: weekly(80, 0, 4),
          adherenceRatings: [
            { t: NOW, rating: 4 },
            { t: since(7), rating: 4 },
            { t: since(17.5) - (minutes * DAY) / 1440, rating: 1 },
          ],
        }),
      );
      expect(verdict).toMatchObject(
        meanAdherence === 3
          ? { type: 'ADHERENCE_FOCUS', meanAdherence }
          : { reasonData: [{ code: 'PLATEAU', meanAdherence }] },
      );
    });

    it.each([
      ['one rating', 2, { type: 'ADHERENCE_FOCUS', meanAdherence: 2 }],
      ['no rating', undefined, { type: 'ADJUST_TARGETS' }],
    ])('goes by what is left: %s', (_, now, expected) => {
      const first = { t: since(21), rating: now === undefined ? 1 : 5 };
      const verdict = evaluateProgress(
        baseInput({
          goal: goal('LOSE', -0.5),
          weighIns: weekly(80, 0.03, 4),
          adherenceRatings: now === undefined ? [first] : [{ t: NOW, rating: now }, first],
        }),
      );
      expect(verdict).toMatchObject(expected);
    });

    describe('with low adherence ratings', () => {
      const badFirstWeek = weeklyWeights(80, 81.5, 81.25, 81, 80.75, 80.5, 80.25);
      const evaluateRated = (
        weighIns: WeighIn[],
        ratings: number[],
        over: Partial<AdaptiveInput> = {},
      ) =>
        evaluateProgress(
          baseInput({
            goal: slowLoss,
            weighIns,
            adherenceRatings: rated(...ratings),
            kcalUnchangedSince: since(60),
            ...over,
          }),
        );

      it.each([
        ['weeks ago', [5, 5, 5, 5, 1, 1, 1]],
        ['all along', [2, 2, 2, 2, 2, 2, 2]],
      ])('does not ask a client who is on pace now for more adherence: low %s', (_, ratings) => {
        expect(evaluateRated(badFirstWeek, ratings).reasonData).toMatchObject([
          { code: 'TOO_EARLY_TO_TELL' },
        ]);
      });

      it('still asks a client who is off pace now', () => {
        expect(evaluateRated(weekly(80, 0, 7), [2, 2, 2, 2, 2, 2, 2])).toMatchObject({
          type: 'ADHERENCE_FOCUS',
          meanAdherence: 2,
        });
      });

      it('still puts a red flag first', () => {
        const ratings = [2, 2, 2, 2, 2, 2, 2];
        expect(
          evaluateRated(weeklyWeights(90, 86, 82, 79, 78.75, 78.5, 78.25), ratings),
        ).toMatchObject({ type: 'REFER_REVIEW', flags: ['RAPID_LOSS'] });
        expect(
          evaluateRated(badFirstWeek, ratings, { vitals: { bpSystolic: 185, bpDiastolic: 95 } }),
        ).toMatchObject({ type: 'REFER_REVIEW', flags: ['BP_CRISIS'] });
      });
    });

    it('reads adherence over the same weeks as the weights', () => {
      const verdictFor = (weighIns: WeighIn[], kcalUnchangedSince: number) =>
        evaluateProgress(
          baseInput({
            goal: slowLoss,
            weighIns,
            adherenceRatings: rated(5, 5, 5, 1, 1, 1, 1),
            kcalUnchangedSince,
          }),
        );
      expect(verdictFor(weekly(80, 0.03, 7), since(60))).toMatchObject({
        type: 'ADHERENCE_FOCUS',
        meanAdherence: 3,
      });
      expect(verdictFor(weekly(80, 0.03, 7), since(28)).reasonData).toMatchObject([
        { code: 'PLATEAU', meanAdherence: 4 },
      ]);
      expect(verdictFor(weekly(80, 0.5, 7), since(60)).type).toBe('ADJUST_TARGETS');
    });

    it('keeps the last 21 days for a client whose pace they already show', () => {
      const weighIns = weekly(80, -0.5, 7);
      const verdict = evaluate(weighIns, since(60), goal('LOSE', -0.5));
      expect(verdict).toEqual(evaluate(weighIns, undefined, goal('LOSE', -0.5)));
      expect(verdict.progress.change?.weighIns).toBe(4);
    });
  });

  it('puts a red flag first', () => {
    const verdict = evaluateProgress(
      baseInput({
        goal: goal('LOSE', -0.25),
        weighIns: weekly(80, 0, 4),
        vitals: { bpSystolic: 185, bpDiastolic: 95 },
      }),
    );
    expect(verdict.type).toBe('REFER_REVIEW');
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
      baseInput({ weighIns: daily(80, -0.22, 21), adherenceRatings: rated(5, 5) }),
    );
    expect(verdict.type).toBe('REFER_REVIEW');
    if (verdict.type === 'REFER_REVIEW') expect(verdict.flags).toContain('RAPID_LOSS');
  });

  it.each([
    ['3 weekly weigh-ins', weekly(80, -1.5, 3)],
    ['4 weekly weigh-ins', weekly(80, -1.5, 4)],
    ['14 daily weigh-ins', daily(80, -1.5 / 7, 14)],
  ])('refers on rapid loss from %s', (_, weighIns) => {
    const verdict = evaluateProgress(baseInput({ weighIns }));
    expect(verdict.type).toBe('REFER_REVIEW');
    if (verdict.type === 'REFER_REVIEW') expect(verdict.flags).toEqual(['RAPID_LOSS']);
  });

  it.each([
    ['blood pressure', { bpSystolic: 185, bpDiastolic: 95 }, 'BP_CRISIS'],
    ['resting heart rate', { restingHr: 75, baselineRestingHr: 58 }, 'RHR_SPIKE'],
  ])('refers on %s however few the weigh-ins', (_, vitals, flag) => {
    for (const days of [0, 1, 2, 11]) {
      const verdict = evaluateProgress(baseInput({ vitals, weighIns: daily(80, -0.5 / 7, days) }));
      expect(verdict.type).toBe('REFER_REVIEW');
      if (verdict.type === 'REFER_REVIEW') expect(verdict.flags).toEqual([flag]);
      expect(verdict).not.toHaveProperty('actualWeeklyDeltaKg');
      expect(verdict.progress.pace).toBeNull();
    }
  });

  it('refers on elevated blood pressure at a first weigh-in only with a medical flag', () => {
    const first = { vitals: { bpSystolic: 145, bpDiastolic: 85 }, weighIns: daily(80, 0, 1) };
    expect(evaluateProgress(baseInput({ ...first, hasMedicalFlags: true })).type).toBe(
      'REFER_REVIEW',
    );
    expect(evaluateProgress(baseInput(first)).type).toBe('INSUFFICIENT_DATA');
  });

  it('does not flag rapid loss on short spans', () => {
    const verdict = evaluateProgress(
      baseInput({ weighIns: daily(80, -0.22, 13), adherenceRatings: rated(5, 5) }),
    );
    expect(verdict.type).not.toBe('REFER_REVIEW');
  });
});

describe('evaluateProgress — safety properties', () => {
  it('never recommends unsafe calories, and lowers protein only last and only for weight loss (property)', () => {
    fc.assert(
      fc.property(
        fc.record({
          sex: fc.constantFrom('F' as const, 'M' as const),
          currentKcal: fc.integer({ min: 1200, max: 3500 }),
          tdee: fc.integer({ min: 1600, max: 4000 }),
          deltaPerDay: fc.double({ min: -0.12, max: 0.12, noNaN: true }),
          adherence: fc.constantFrom(4, 5),
          weightKg: fc.integer({ min: 50, max: 150 }),
          heightCm: fc.integer({ min: 140, max: 210 }),
          preset: fc.constantFrom(...GOAL_PRESETS),
          proteinG: fc.integer({ min: 40, max: 400 }),
          fatG: fc.integer({ min: 20, max: 200 }),
        }),
        ({
          sex,
          currentKcal,
          tdee,
          deltaPerDay,
          adherence,
          weightKg,
          heightCm,
          preset,
          proteinG,
          fatG,
        }) => {
          const verdict = evaluateProgress(
            baseInput({
              sex,
              weightKg,
              heightCm,
              goal: { preset, rate: 'STANDARD', expectedWeeklyDeltaKg: -0.5 },
              tdeeEstimate: tdee,
              currentTargets: { ...TARGETS, kcal: currentKcal, proteinG, fatG },
              weighIns: daily(weightKg, deltaPerDay, 21),
              adherenceRatings: rated(adherence, adherence),
            }),
          );
          expect(verdict.confidence).toBeGreaterThanOrEqual(0);
          expect(verdict.confidence).toBeLessThanOrEqual(1);
          if (verdict.type === 'ADJUST_TARGETS') {
            expect(verdict.newTargets.kcal).toBeGreaterThanOrEqual(CALORIE_FLOOR_KCAL[sex]);
            expect(verdict.newTargets.kcal).toBeGreaterThanOrEqual(
              Math.ceil(tdee * (1 - MAX_DEFICIT_FRACTION)),
            );
            expectMacroRule(
              { preset, weightKg, heightCm },
              { ...TARGETS, proteinG, fatG },
              verdict.newTargets,
            );
            if (!verdict.clampedBySafety) {
              expect(Math.abs(verdict.deltaKcalPerDay)).toBeLessThanOrEqual(
                ADAPTIVE.maxStepKcalPerDay,
              );
            }
          }
          return true;
        },
      ),
      {
        examples: [
          [
            {
              sex: 'F',
              currentKcal: 1200,
              tdee: 1600,
              deltaPerDay: 0.008230688013630378,
              adherence: 4,
              weightKg: 70,
              heightCm: 180,
              preset: 'LOSE',
              proteinG: 176,
              fatG: 72,
            },
          ],
        ],
      },
    );
  });
});

/** One input per verdict type, with the reason data each must carry (F7.8, bug 8). */
const REASON_CASES: {
  name: string;
  input: AdaptiveInput;
  /** The rest of the engine's output. */
  before: Record<string, unknown>;
  reasonData: VerdictReason[];
}[] = [
  {
    name: 'INSUFFICIENT_DATA',
    input: baseInput({ weighIns: daily(80, -0.1, 3) }),
    before: {
      type: 'INSUFFICIENT_DATA',
      confidence: 0.33,
      reasons: ['need ≥4 weigh-ins over ≥20 days; have 3 over 2'],
    },
    reasonData: [
      { code: 'NOT_ENOUGH_WEIGH_INS', weighIns: 3, spanDays: 2, minWeighIns: 4, minSpanDays: 20 },
    ],
  },
  {
    name: 'HOLD',
    input: baseInput(),
    before: {
      type: 'HOLD',
      actualWeeklyDeltaKg: -0.5,
      expectedWeeklyDeltaKg: -0.5,
      observedTdeeEstimate: 2950,
      confidence: 0.95,
      reasons: ['on track: actual -0.5 vs expected -0.5 kg/wk (band ±0.24)'],
    },
    reasonData: [
      { code: 'ON_TRACK', actualKgPerWeek: -0.5, expectedKgPerWeek: -0.5, bandKgPerWeek: 0.24 },
    ],
  },
  {
    name: 'ADJUST_TARGETS',
    input: baseInput({ weighIns: daily(80, -0.25 / 7, 21), adherenceRatings: rated(5, 5, 5) }),
    before: {
      type: 'ADJUST_TARGETS',
      deltaKcalPerDay: -137,
      newTargets: { kcal: 2263, proteinG: 176, fatG: 72, carbsG: 228, fiberG: 32 },
      clampedBySafety: false,
      actualWeeklyDeltaKg: -0.25,
      expectedWeeklyDeltaKg: -0.5,
      observedTdeeEstimate: 2675,
      confidence: 0.99,
      reasons: ['deviation 0.25 kg/wk ⇒ energy gap 275 kcal/day; damped step 138 kcal'],
    },
    reasonData: [
      {
        code: 'OFF_TARGET',
        deviationKgPerWeek: 0.25,
        energyGapKcalPerDay: 275,
        stepKcalPerDay: 138,
        clampedBySafety: false,
      },
    ],
  },
  {
    name: 'ADJUST_TARGETS clamped into the safety band',
    input: baseInput({
      currentTargets: { ...TARGETS, kcal: 2200 },
      weighIns: daily(80, 0.1 / 7, 21),
      adherenceRatings: rated(5, 5, 5),
    }),
    before: {
      type: 'ADJUST_TARGETS',
      deltaKcalPerDay: -25,
      newTargets: { kcal: 2175, proteinG: 176, fatG: 72, carbsG: 206, fiberG: 30 },
      clampedBySafety: true,
      actualWeeklyDeltaKg: 0.1,
      expectedWeeklyDeltaKg: -0.5,
      observedTdeeEstimate: 2090,
      confidence: 0.99,
      reasons: [
        'deviation 0.6 kg/wk ⇒ energy gap 660 kcal/day; damped step 200 kcal (clamped into the safety band)',
      ],
    },
    reasonData: [
      {
        code: 'OFF_TARGET',
        deviationKgPerWeek: 0.6,
        energyGapKcalPerDay: 660,
        stepKcalPerDay: 200,
        clampedBySafety: true,
      },
    ],
  },
  {
    name: 'ADHERENCE_FOCUS',
    input: baseInput({ weighIns: daily(80, -0.25 / 7, 21), adherenceRatings: rated(2, 3, 2) }),
    before: {
      type: 'ADHERENCE_FOCUS',
      meanAdherence: 2.33,
      actualWeeklyDeltaKg: -0.25,
      expectedWeeklyDeltaKg: -0.5,
      observedTdeeEstimate: 2675,
      confidence: 0.83,
      reasons: [
        "off track but mean adherence 2.33 < 3.5. Changing targets a client isn't following helps nobody",
      ],
    },
    reasonData: [{ code: 'LOW_ADHERENCE', meanAdherence: 2.33, minAdherence: 3.5 }],
  },
  {
    name: 'PLATEAU_PROTOCOL',
    input: baseInput({ weighIns: daily(80, 0, 22), adherenceRatings: rated(4, 5, 4) }),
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
      actualWeeklyDeltaKg: -0.5,
      expectedWeeklyDeltaKg: -0.5,
      observedTdeeEstimate: 2950,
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
      actualWeeklyDeltaKg: -0.5,
      expectedWeeklyDeltaKg: -0.5,
      observedTdeeEstimate: 2950,
      confidence: 0.95,
      reasons: ['red flag: BP_ELEVATED_WITH_MEDICAL'],
    },
    reasonData: [{ code: 'RED_FLAG', flag: 'BP_ELEVATED_WITH_MEDICAL' }],
  },
  {
    name: 'REFER_REVIEW for rapid loss',
    input: baseInput({ weighIns: daily(80, -0.22, 21), adherenceRatings: rated(5, 5) }),
    before: {
      type: 'REFER_REVIEW',
      flags: ['RAPID_LOSS'],
      actualWeeklyDeltaKg: -1.54,
      expectedWeeklyDeltaKg: -0.5,
      observedTdeeEstimate: 4094,
      confidence: 0.99,
      reasons: ['red flag: RAPID_LOSS'],
    },
    reasonData: [{ code: 'RED_FLAG', flag: 'RAPID_LOSS' }],
  },
];

describe('evaluateProgress — reasons as data (F7.8)', () => {
  for (const { name, input, before, reasonData } of REASON_CASES) {
    it(`${name}: carries its reason data and keeps the decision and every number`, () => {
      const { reasonData: actual, progress, ...rest } = evaluateProgress(input);
      expect(actual).toEqual(reasonData);
      expect(rest).toEqual(before);
      expect(progress.change?.weighIns).toBe(input.weighIns.length);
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
