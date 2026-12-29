import { clampToSafeKcal } from './floors';
import {
  FIBER_G_PER_1000_KCAL,
  KCAL_PER_G,
  KCAL_PER_KG,
  macroWeightKg,
  PROTEIN_G_PER_KG_MIN,
  type MacroBody,
} from './layer1';
import { type GoalPreset, type GoalRate, type MacroTargets, type Sex } from './types';

/**
 * Adaptive progress engine — the deterministic heart of weekly check-ins.
 * Compares the weekly weight change against the goal's expected rate and
 * produces a typed, auditable recommendation. LLMs narrate this output;
 * they never compute it. All constants are exported for tests and tuning.
 */
export const ADAPTIVE = {
  /** EMA smoothing factor for trend weight (kills water-weight noise). */
  emaAlpha: 0.25,
  /** Analysis window in days. */
  windowDays: 21,
  longWindowDays: 42,
  /** Weekly check-ins are stamped at a fixed time but baselines are not; keep a weigh-in up to this much older than the window. */
  windowGraceDays: 1,
  /** Minimum weigh-ins and minimum span before we trust a verdict. */
  minWeighIns: 4,
  minSpanDays: 20,
  paceMinWeighIns: 3,
  paceMinSpanDays: 13,
  changeMinSpanDays: 1,
  ratingMinDaysAfterFirstWeighIn: 3.5,
  dailySwingFractionOfBw: 0.005,
  nextDaySwingCorrelation: 0.4,
  rangeZ: 1.64,
  /** |actual − expected| below this (kg/week) counts as on-track. */
  holdBandKgPerWeek: 0.15,
  /** Mean adherence below this → fix adherence, not targets. */
  adherenceFocusBelow: 3.5,
  /** Fraction of the observed energy gap applied per adjustment (damping). */
  dampingFactor: 0.5,
  /** Max kcal/day moved in a single adjustment step. */
  maxStepKcalPerDay: 200,
  /** Plateau: trend moved less than this fraction of body weight over the window. */
  plateauFractionOfBw: 0.002,
  /** Plateau requires at least this adherence. */
  plateauMinAdherence: 4,
  /** Red flag: sustained loss faster than this % of body weight per week. */
  rapidLossPctPerWeek: 1.5,
  /** Red flag: resting HR this many bpm above baseline. */
  rhrSpikeBpm: 15,
  /** Red flags: blood pressure thresholds. */
  bpCrisisSystolic: 180,
  bpCrisisDiastolic: 120,
  bpElevatedSystolic: 140,
  bpElevatedDiastolic: 90,
  fatGPerKgMin: 0.8,
} as const;

export type WeighIn = { readonly t: number; readonly weightKg: number };

export type AdherenceRating = { readonly t: number; readonly rating: number };

export type AdaptiveInput = {
  readonly sex: Sex;
  readonly weightKg: number;
  readonly heightCm: number;
  readonly goal: {
    readonly preset: GoalPreset;
    readonly rate: GoalRate;
    readonly expectedWeeklyDeltaKg: number;
  };
  readonly currentTargets: MacroTargets;
  readonly tdeeEstimate: number;
  readonly weighIns: readonly WeighIn[];
  readonly kcalUnchangedSince?: number;
  readonly adherenceRatings: readonly AdherenceRating[];
  readonly hasMedicalFlags: boolean;
  readonly vitals?: {
    readonly bpSystolic?: number;
    readonly bpDiastolic?: number;
    readonly restingHr?: number;
    readonly baselineRestingHr?: number;
  };
  readonly now: number;
};

export type WeightChange = {
  readonly changeKg: number;
  readonly days: number;
  readonly weighIns: number;
};

export type WeeklyPace = {
  readonly kgPerWeek: number;
  readonly lowKgPerWeek: number;
  readonly highKgPerWeek: number;
  readonly marginKgPerWeek: number;
};

export type WeightProgress = {
  readonly change: WeightChange | null;
  readonly pace: WeeklyPace | null;
};

export type ProgressReading = {
  readonly progress: WeightProgress;
  readonly enoughData: boolean;
  readonly tooEarlyToTell: boolean;
  readonly rapidLoss: boolean;
};

export type RedFlag = 'BP_CRISIS' | 'BP_ELEVATED_WITH_MEDICAL' | 'RHR_SPIKE' | 'RAPID_LOSS';

/**
 * A verdict's reason as data, for the UI to phrase (F7.8). Each number is the one the matching
 * `reasons` string prints. Units are in the names; adherence is the 1–5 rating.
 */
export type VerdictReason =
  | {
      /** INSUFFICIENT_DATA: fewer weigh-ins or a shorter span than the engine needs. */
      readonly code: 'NOT_ENOUGH_WEIGH_INS';
      readonly weighIns: number;
      readonly spanDays: number;
      readonly minWeighIns: number;
      readonly minSpanDays: number;
    }
  | {
      /** INSUFFICIENT_DATA: the range holds both the planned pace and no change. */
      readonly code: 'TOO_EARLY_TO_TELL';
      readonly lowKgPerWeek: number;
      readonly highKgPerWeek: number;
      readonly expectedKgPerWeek: number;
    }
  | {
      /** REFER_REVIEW: one per red flag. */
      readonly code: 'RED_FLAG';
      readonly flag: RedFlag;
    }
  | {
      /** HOLD: the trend is within the band around the expected rate. */
      readonly code: 'ON_TRACK';
      readonly actualKgPerWeek: number;
      readonly expectedKgPerWeek: number;
      readonly bandKgPerWeek: number;
    }
  | {
      /** PLATEAU_PROTOCOL: the trend barely moved despite good adherence. */
      readonly code: 'PLATEAU';
      readonly trendChangeKg: number;
      readonly spanDays: number;
      readonly meanAdherence: number;
    }
  | {
      /** ADHERENCE_FOCUS: off track, with adherence below the level that justifies new targets. */
      readonly code: 'LOW_ADHERENCE';
      readonly meanAdherence: number;
      readonly minAdherence: number;
    }
  | {
      /** ADJUST_TARGETS: off track; a positive step lowers kcal, a negative one raises them. */
      readonly code: 'OFF_TARGET';
      readonly deviationKgPerWeek: number;
      readonly energyGapKcalPerDay: number;
      readonly stepKcalPerDay: number;
      readonly clampedBySafety: boolean;
    };

type WeeklyRates = {
  readonly actualWeeklyDeltaKg: number;
  readonly expectedWeeklyDeltaKg: number;
  readonly observedTdeeEstimate: number;
};

type VerdictBase = {
  readonly confidence: number;
  readonly reasons: readonly string[];
  readonly reasonData: readonly VerdictReason[];
  readonly progress: WeightProgress;
};

export type AdjustmentRecommendation =
  | ({ readonly type: 'INSUFFICIENT_DATA' } & VerdictBase)
  | ({ readonly type: 'REFER_REVIEW'; readonly flags: readonly RedFlag[] } & VerdictBase &
      Partial<WeeklyRates>)
  | ({ readonly type: 'HOLD' } & VerdictBase & WeeklyRates)
  | ({ readonly type: 'ADHERENCE_FOCUS'; readonly meanAdherence: number } & VerdictBase &
      WeeklyRates)
  | ({ readonly type: 'PLATEAU_PROTOCOL' } & VerdictBase & WeeklyRates)
  | ({
      readonly type: 'ADJUST_TARGETS';
      readonly deltaKcalPerDay: number;
      readonly newTargets: MacroTargets;
      readonly clampedBySafety: boolean;
    } & VerdictBase &
      WeeklyRates);

const MS_PER_DAY = 86_400_000;

/** Exponential moving average over chronologically sorted weigh-ins. */
export const trendWeights = (weighIns: readonly WeighIn[], alpha: number): WeighIn[] => {
  const sorted = [...weighIns].sort((a, b) => a.t - b.t);
  const out: WeighIn[] = [];
  let ema: number | undefined;
  for (const w of sorted) {
    ema = ema === undefined ? w.weightKg : alpha * w.weightKg + (1 - alpha) * ema;
    out.push({ t: w.t, weightKg: ema });
  }
  return out;
};

/** Least-squares slope over weigh-ins, expressed as kg per week. */
export const weeklySlope = (trend: readonly WeighIn[]): number => {
  const first = trend.at(0);
  if (first === undefined || trend.length < 2) return 0;
  const n = trend.length;
  const dayOf = (p: WeighIn): number => (p.t - first.t) / MS_PER_DAY;
  const meanX = trend.reduce((sum, p) => sum + dayOf(p), 0) / n;
  const meanY = trend.reduce((sum, p) => sum + p.weightKg, 0) / n;
  let num = 0;
  let den = 0;
  for (const p of trend) {
    const dx = dayOf(p) - meanX;
    num += dx * (p.weightKg - meanY);
    den += dx * dx;
  }
  if (den === 0) return 0;
  return (num / den) * 7;
};

/** Net absolute movement of the trend across the window (0 for empty input). */
export const netTrendChangeKg = (trend: readonly WeighIn[]): number => {
  const first = trend.at(0);
  const last = trend.at(-1);
  return first !== undefined && last !== undefined ? Math.abs(last.weightKg - first.weightKg) : 0;
};

const round2 = (v: number): number => Number(v.toFixed(2));

const mean = (values: readonly number[]): number =>
  values.reduce((a, b) => a + b, 0) / values.length;

const spanDaysOf = (weighIns: readonly WeighIn[]): number => {
  const times = weighIns.map((w) => w.t);
  return times.length === 0 ? 0 : (Math.max(...times) - Math.min(...times)) / MS_PER_DAY;
};

const weeklySlopeSpread = (weighIns: readonly WeighIn[], weightKg: number): number => {
  const days = weighIns.map((w) => w.t / MS_PER_DAY);
  const meanDay = mean(days);
  const points = days.map((day) => ({ day, offset: day - meanDay }));
  const variance = points
    .flatMap((a) =>
      points.map(
        (b) => a.offset * b.offset * ADAPTIVE.nextDaySwingCorrelation ** Math.abs(a.day - b.day),
      ),
    )
    .reduce((sum, v) => sum + v, 0);
  const squares = points.reduce((sum, p) => sum + p.offset ** 2, 0);
  return (7 * ADAPTIVE.dailySwingFractionOfBw * weightKg * Math.sqrt(variance)) / squares;
};

export const weeklyPace = (weighIns: readonly WeighIn[], weightKg: number): WeeklyPace | null => {
  if (
    weighIns.length < ADAPTIVE.paceMinWeighIns ||
    spanDaysOf(weighIns) < ADAPTIVE.paceMinSpanDays
  ) {
    return null;
  }
  const kgPerWeek = round2(weeklySlope(weighIns));
  const marginKgPerWeek = round2(ADAPTIVE.rangeZ * weeklySlopeSpread(weighIns, weightKg));
  return {
    kgPerWeek,
    lowKgPerWeek: round2(kgPerWeek - marginKgPerWeek),
    highKgPerWeek: round2(kgPerWeek + marginKgPerWeek),
    marginKgPerWeek,
  };
};

const weightProgress = (sorted: readonly WeighIn[], weightKg: number): WeightProgress => {
  const first = sorted.at(0);
  const last = sorted.at(-1);
  const spanDays = spanDaysOf(sorted);
  return {
    change:
      first !== undefined && last !== undefined && spanDays >= ADAPTIVE.changeMinSpanDays
        ? {
            changeKg: round2(last.weightKg - first.weightKg),
            days: round2(spanDays),
            weighIns: sorted.length,
          }
        : null,
    pace: weeklyPace(sorted, weightKg),
  };
};

const isRapidLoss = (pace: WeeklyPace, weightKg: number): boolean =>
  (-pace.kgPerWeek / weightKg) * 100 > ADAPTIVE.rapidLossPctPerWeek;

export const retargetMacros = (
  current: MacroTargets,
  newKcal: number,
  body: MacroBody,
): MacroTargets => {
  const weightKg = macroWeightKg(body);
  const fatMinG = Math.round(ADAPTIVE.fatGPerKgMin * weightKg);
  let { proteinG, fatG } = current;
  let carbsKcal = newKcal - proteinG * KCAL_PER_G.protein - fatG * KCAL_PER_G.fat;
  if (carbsKcal < 0) {
    fatG = Math.max(
      fatMinG,
      Math.floor((newKcal - proteinG * KCAL_PER_G.protein) / KCAL_PER_G.fat),
    );
    if (body.preset === 'LOSE') {
      const proteinThatFitsG = Math.floor((newKcal - fatG * KCAL_PER_G.fat) / KCAL_PER_G.protein);
      const proteinMinG = Math.round(PROTEIN_G_PER_KG_MIN * weightKg);
      proteinG = Math.min(proteinG, Math.max(proteinMinG, proteinThatFitsG));
    }
    carbsKcal = Math.max(0, newKcal - proteinG * KCAL_PER_G.protein - fatG * KCAL_PER_G.fat);
  }
  return {
    kcal: newKcal,
    proteinG,
    fatG,
    carbsG: Math.round(carbsKcal / KCAL_PER_G.carbs),
    fiberG: Math.round((FIBER_G_PER_1000_KCAL * newKcal) / 1000),
  };
};

const detectRedFlags = (input: AdaptiveInput, pace: WeeklyPace | null): RedFlag[] => {
  const flags: RedFlag[] = [];
  const v = input.vitals;
  if (v?.bpSystolic !== undefined && v.bpDiastolic !== undefined) {
    if (v.bpSystolic >= ADAPTIVE.bpCrisisSystolic || v.bpDiastolic >= ADAPTIVE.bpCrisisDiastolic) {
      flags.push('BP_CRISIS');
    } else if (
      input.hasMedicalFlags &&
      (v.bpSystolic >= ADAPTIVE.bpElevatedSystolic || v.bpDiastolic >= ADAPTIVE.bpElevatedDiastolic)
    ) {
      flags.push('BP_ELEVATED_WITH_MEDICAL');
    }
  }
  if (
    v?.restingHr !== undefined &&
    v.baselineRestingHr !== undefined &&
    v.restingHr - v.baselineRestingHr >= ADAPTIVE.rhrSpikeBpm
  ) {
    flags.push('RHR_SPIKE');
  }
  if (pace !== null && isRapidLoss(pace, input.weightKg)) {
    flags.push('RAPID_LOSS');
  }
  return flags;
};

const confidenceScore = (
  weighInCount: number,
  spanDays: number,
  adherenceRatings: readonly number[],
): number => {
  const dataDensity = Math.min(1, weighInCount / 8);
  const spanFactor = Math.min(1, spanDays / ADAPTIVE.windowDays);
  const adherenceFactor =
    adherenceRatings.length > 0 ? Math.min(1, mean(adherenceRatings) / 5) : 0.5;
  return round2(0.4 * dataDensity + 0.3 * spanFactor + 0.3 * adherenceFactor);
};

const hasEnoughData = (weighIns: readonly WeighIn[]): boolean =>
  weighIns.length >= ADAPTIVE.minWeighIns && spanDaysOf(weighIns) >= ADAPTIVE.minSpanDays;

const isTooEarlyToTell = (pace: WeeklyPace, expected: number): boolean => {
  const inRange = (kgPerWeek: number): boolean =>
    pace.lowKgPerWeek <= kgPerWeek && kgPerWeek <= pace.highKgPerWeek;
  return (
    expected !== 0 &&
    inRange(0) &&
    (inRange(expected) || Math.abs(expected) <= ADAPTIVE.holdBandKgPerWeek)
  );
};

export const readProgress = (
  weighIns: readonly WeighIn[],
  expectedWeeklyDeltaKg: number | null,
): ProgressReading => {
  const sorted = [...weighIns].sort((a, b) => a.t - b.t);
  const last = sorted.at(-1);
  if (last === undefined) {
    return {
      progress: { change: null, pace: null },
      enoughData: false,
      tooEarlyToTell: false,
      rapidLoss: false,
    };
  }
  const progress = weightProgress(sorted, last.weightKg);
  const { pace } = progress;
  const enoughData = hasEnoughData(sorted);
  return {
    progress,
    enoughData,
    tooEarlyToTell:
      pace !== null &&
      enoughData &&
      expectedWeeklyDeltaKg !== null &&
      isTooEarlyToTell(pace, expectedWeeklyDeltaKg),
    rapidLoss: pace !== null && isRapidLoss(pace, last.weightKg),
  };
};

type LookBack = {
  readonly weighIns: readonly WeighIn[];
  readonly adherenceRatings: readonly number[];
};

const lookBackFrom = (input: AdaptiveInput, start: number): LookBack => {
  const inWindow = ({ t }: { readonly t: number }): boolean => t >= start && t <= input.now;
  const weighIns = input.weighIns.filter(inWindow).sort((x, y) => x.t - y.t);
  const firstWeighIn = weighIns.at(0);
  return {
    weighIns,
    adherenceRatings: input.adherenceRatings
      .filter(
        (r) =>
          inWindow(r) &&
          (firstWeighIn === undefined ||
            r.t - firstWeighIn.t >= ADAPTIVE.ratingMinDaysAfterFirstWeighIn * MS_PER_DAY),
      )
      .map((r) => r.rating),
  };
};

const judge = (
  input: AdaptiveInput,
  { weighIns: sorted, adherenceRatings }: LookBack,
): AdjustmentRecommendation => {
  const spanDays = spanDaysOf(sorted);
  const progress = weightProgress(sorted, input.weightKg);
  const { pace } = progress;

  const confidence = confidenceScore(sorted.length, spanDays, adherenceRatings);

  const actual = round2(weeklySlope(sorted));
  const expected = input.goal.expectedWeeklyDeltaKg;
  const deviation = round2(actual - expected);
  // What the body's actual expenditure looks like given intake ≈ current target.
  const observedTdee = Math.round(input.currentTargets.kcal - (actual * KCAL_PER_KG) / 7);

  const rates: WeeklyRates = {
    actualWeeklyDeltaKg: actual,
    expectedWeeklyDeltaKg: expected,
    observedTdeeEstimate: observedTdee,
  };
  const base = { ...rates, confidence, progress };

  const flags = detectRedFlags(input, pace);
  if (flags.length > 0) {
    return {
      type: 'REFER_REVIEW',
      flags,
      ...(pace === null ? {} : rates),
      confidence,
      progress,
      reasons: flags.map((f) => `red flag: ${f}`),
      reasonData: flags.map((flag) => ({ code: 'RED_FLAG', flag })),
    };
  }

  if (pace === null || !hasEnoughData(sorted)) {
    return {
      type: 'INSUFFICIENT_DATA',
      confidence,
      progress,
      reasons: [
        `need ≥${ADAPTIVE.minWeighIns} weigh-ins over ≥${ADAPTIVE.minSpanDays} days; ` +
          `have ${sorted.length} over ${round2(spanDays)}`,
      ],
      reasonData: [
        {
          code: 'NOT_ENOUGH_WEIGH_INS',
          weighIns: sorted.length,
          spanDays: round2(spanDays),
          minWeighIns: ADAPTIVE.minWeighIns,
          minSpanDays: ADAPTIVE.minSpanDays,
        },
      ],
    };
  }

  if (isTooEarlyToTell(pace, expected)) {
    return {
      type: 'INSUFFICIENT_DATA',
      confidence,
      progress,
      reasons: ['Too early to tell. The weight may be steady, or changing at the planned pace.'],
      reasonData: [
        {
          code: 'TOO_EARLY_TO_TELL',
          lowKgPerWeek: pace.lowKgPerWeek,
          highKgPerWeek: pace.highKgPerWeek,
          expectedKgPerWeek: expected,
        },
      ],
    };
  }

  const holdBand = Math.max(ADAPTIVE.holdBandKgPerWeek, pace.marginKgPerWeek);
  if (Math.abs(deviation) <= holdBand) {
    return {
      type: 'HOLD',
      ...base,
      reasons: [`on track: actual ${actual} vs expected ${expected} kg/wk (band ±${holdBand})`],
      reasonData: [
        {
          code: 'ON_TRACK',
          actualKgPerWeek: actual,
          expectedKgPerWeek: expected,
          bandKgPerWeek: holdBand,
        },
      ],
    };
  }

  const meanAdherence = adherenceRatings.length > 0 ? round2(mean(adherenceRatings)) : undefined;

  const trendChangeKg = netTrendChangeKg(trendWeights(sorted, ADAPTIVE.emaAlpha));
  if (
    input.goal.preset === 'LOSE' &&
    spanDays >= ADAPTIVE.windowDays - 1 &&
    trendChangeKg < ADAPTIVE.plateauFractionOfBw * input.weightKg &&
    meanAdherence !== undefined &&
    meanAdherence >= ADAPTIVE.plateauMinAdherence
  ) {
    return {
      type: 'PLATEAU_PROTOCOL',
      ...base,
      reasons: [
        `trend moved ${round2(trendChangeKg)} kg over ${round2(spanDays)} days with adherence ${meanAdherence}. Diet-break/refeed protocol suggested`,
      ],
      reasonData: [
        {
          code: 'PLATEAU',
          trendChangeKg: round2(trendChangeKg),
          spanDays: round2(spanDays),
          meanAdherence,
        },
      ],
    };
  }

  if (meanAdherence !== undefined && meanAdherence < ADAPTIVE.adherenceFocusBelow) {
    return {
      type: 'ADHERENCE_FOCUS',
      meanAdherence,
      ...base,
      reasons: [
        `off track but mean adherence ${meanAdherence} < ${ADAPTIVE.adherenceFocusBelow}. Changing targets a client isn't following helps nobody`,
      ],
      reasonData: [
        { code: 'LOW_ADHERENCE', meanAdherence, minAdherence: ADAPTIVE.adherenceFocusBelow },
      ],
    };
  }

  const gapKcalPerDay = (deviation * KCAL_PER_KG) / 7;
  const step = Math.max(
    -ADAPTIVE.maxStepKcalPerDay,
    Math.min(ADAPTIVE.maxStepKcalPerDay, ADAPTIVE.dampingFactor * gapKcalPerDay),
  );
  const proposedKcal = Math.round(input.currentTargets.kcal - step);
  const safeKcal = clampToSafeKcal(proposedKcal, input.tdeeEstimate, input.sex, {
    weightKg: input.weightKg,
    kcalPerKg: KCAL_PER_KG,
  });
  const clampedBySafety = safeKcal !== proposedKcal;

  return {
    type: 'ADJUST_TARGETS',
    deltaKcalPerDay: safeKcal - input.currentTargets.kcal,
    newTargets: retargetMacros(input.currentTargets, safeKcal, {
      preset: input.goal.preset,
      weightKg: input.weightKg,
      heightCm: input.heightCm,
    }),
    clampedBySafety,
    ...base,
    reasons: [
      `deviation ${deviation} kg/wk ⇒ energy gap ${Math.round(gapKcalPerDay)} kcal/day; ` +
        `damped step ${Math.round(step)} kcal${clampedBySafety ? ' (clamped into the safety band)' : ''}`,
    ],
    reasonData: [
      {
        code: 'OFF_TARGET',
        deviationKgPerWeek: deviation,
        energyGapKcalPerDay: Math.round(gapKcalPerDay),
        stepKcalPerDay: Math.round(step),
        clampedBySafety,
      },
    ],
  };
};

/**
 * The weekly verdict. Deterministic; every branch is covered by tests.
 * Order matters: red flags → data sufficiency → too early to tell → hold → plateau →
 * adherence gate → damped target adjustment (clamped into the safe band).
 */
export const evaluateProgress = (input: AdaptiveInput): AdjustmentRecommendation => {
  const startOf = (days: number): number =>
    input.now - (days + ADAPTIVE.windowGraceDays) * MS_PER_DAY;
  const start = startOf(ADAPTIVE.windowDays);
  const recent = lookBackFrom(input, start);
  const pace = weeklyPace(recent.weighIns, input.weightKg);
  const expected = input.goal.expectedWeeklyDeltaKg;
  if (
    input.kcalUnchangedSince === undefined ||
    pace === null ||
    !hasEnoughData(recent.weighIns) ||
    !isTooEarlyToTell(pace, expected)
  ) {
    return judge(input, recent);
  }
  const longerStart = Math.max(startOf(ADAPTIVE.longWindowDays), input.kcalUnchangedSince);
  const verdict = judge(input, lookBackFrom(input, Math.min(start, longerStart)));
  const advisesChange =
    verdict.type === 'ADJUST_TARGETS' ||
    verdict.type === 'PLATEAU_PROTOCOL' ||
    verdict.type === 'ADHERENCE_FOCUS';
  const onPaceNow = Math.abs(round2(pace.kgPerWeek - expected)) <= ADAPTIVE.holdBandKgPerWeek;
  return advisesChange && onPaceNow ? judge(input, recent) : verdict;
};
