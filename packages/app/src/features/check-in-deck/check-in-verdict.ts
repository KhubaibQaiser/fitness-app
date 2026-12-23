import type { MacroTargets, Verdict, VerdictReason, WeightUnit } from '@gymos/contracts';
import { ADAPTIVE } from '@gymos/core/nutrition';
import { formatWeight } from '@gymos/core/units';
import type { GdIconName } from '@gymos/ui';
import { FLAG_WORDS } from '../home/today-queue';
import {
  changeWords,
  paceWords,
  plannedWords,
  weighedOver,
  weightWords,
  type CheckInWords,
} from './weight-progress-words';

/**
 * The verdict in words (docs/revamp/design/check-in/design.md 5.13 to 5.16). Every figure is the server's
 * (`engine_output`, F7.8's `reasonData`), printed as sent; the words around them are the UI's. The only
 * arithmetic is the pace bars' drawing ratio of two server rates.
 */

/** The shipped finished page's sentence (detail.tsx), the owner's pick for both pages (open point 4, 2026-12-10). */
export const RED_FLAG_PARAGRAPH =
  'Automatic adjustments are paused. Review the client before changing anything. This is not medical advice.';

export type CheckInVerdictView = {
  state: { label: string; icon: GdIconName | null; tone: 'ink2' | 'over' | 'flag' };
  title: CheckInWords;
  body: CheckInWords[];
  small: string | null;
  flags: string[];
  redFlag: boolean;
  pace: {
    planned: string;
    actual: string;
    actualName: 'Actual' | 'Estimate';
    ratio: number;
  } | null;
  targets: { name: string; was: string | null; now: string }[] | null;
  /** The plate's row: Done; Apply and Keep current plan; Log vitals and Done. */
  action: 'done' | 'apply' | 'vitals';
  /** A message for the client follows the plate (5.17). */
  message: boolean;
};

const MINUS = '−';
const whole = new Intl.NumberFormat('en-PK', { maximumFractionDigits: 0 });
const outOf5 = (n: number) => `${n.toFixed(1)} of 5`;

const reason = <C extends VerdictReason['code']>(v: Verdict, code: C) =>
  v.reasonData?.find((r): r is Extract<VerdictReason, { code: C }> => r.code === code);

/** "Losing 0.52 kg a week against a planned 0.50 kg a week." */
const rateSentence = (
  actual: number,
  expected: number,
  rate: (kg: number) => string,
): CheckInWords => {
  const verb = actual < 0 ? 'Losing ' : actual > 0 ? 'Gaining ' : 'Holding at ';
  const sameWay = Math.sign(actual) === Math.sign(expected) || actual === 0;
  const planned = sameWay
    ? `a planned ${rate(expected)}`
    : `a planned ${expected < 0 ? 'loss' : 'gain'} of ${rate(expected)}`;
  return [{ t: verb }, { t: rate(actual), b: true }, { t: ` against ${planned}.` }];
};

const targetRows = (now: MacroTargets, next: MacroTargets) =>
  (
    [
      ['Calories', 'kcal', 'kcal'],
      ['Protein', 'proteinG', 'g'],
      ['Fat', 'fatG', 'g'],
      ['Carbs', 'carbsG', 'g'],
    ] as const
  ).map(([name, key, unit]) => ({
    name,
    was: now[key] === next[key] ? null : whole.format(now[key]),
    now: `${whole.format(next[key])} ${unit}`,
  }));

const fallback = (v: Verdict): CheckInWords[] => v.reasons.map((r) => [{ t: r }]);

const STATES: Record<Verdict['type'], CheckInVerdictView['state']> = {
  HOLD: { label: 'On track', icon: 'check', tone: 'ink2' },
  ADJUST_TARGETS: { label: 'Adjust targets', icon: 'target', tone: 'over' },
  ADHERENCE_FOCUS: { label: 'Adherence first', icon: 'alert', tone: 'over' },
  PLATEAU_PROTOCOL: { label: 'Plateau', icon: 'alert', tone: 'over' },
  REFER_REVIEW: { label: 'Red flag', icon: 'flag', tone: 'flag' },
  INSUFFICIENT_DATA: { label: 'Not enough data yet', icon: 'clock', tone: 'ink2' },
};

const EARLY: CheckInVerdictView['state'] = {
  label: 'Early progress',
  icon: 'clock',
  tone: 'ink2',
};
export const TOO_EARLY: CheckInVerdictView['state'] = {
  label: 'Too early to tell',
  icon: 'clock',
  tone: 'ink2',
};

const sentences = (...parts: (string | null)[]): string | null =>
  parts.flatMap((p) => (p === null ? [] : [`${p}.`])).join(' ') || null;

export const checkInVerdictView = (
  v: Verdict,
  plan: { version: number; targets: MacroTargets } | null,
  {
    unit,
    goalWeeklyKg,
    weighedBefore,
  }: { unit: WeightUnit; goalWeeklyKg: number | null; weighedBefore: boolean },
): CheckInVerdictView => {
  const rate = (kg: number) => `${weightWords(Math.abs(kg), unit, 2)} a week`;
  const signedRate = (kg: number) => `${kg < 0 ? MINUS : ''}${rate(kg)}`;
  const signedEstimate = (kg: number) => {
    const words = `${weightWords(Math.abs(kg), unit, 1)} a week`;
    return formatWeight(kg, unit, 1).value < 0 ? `${MINUS}${words}` : words;
  };
  const view: CheckInVerdictView = {
    state: STATES[v.type],
    title: [],
    body: [],
    small: null,
    flags: [],
    redFlag: false,
    pace: null,
    targets: null,
    action: 'done',
    message: false,
  };
  const change = v.progress?.change ?? null;
  const pace = v.progress?.pace ?? null;
  const changed = change === null ? null : changeWords(change, unit);
  const planned = (kg: number | null | undefined) =>
    kg === null || kg === undefined ? null : plannedWords(kg, unit);
  switch (v.type) {
    case 'HOLD': {
      const r = reason(v, 'ON_TRACK');
      const title = [{ t: 'Keep the current plan.' }];
      if (pace !== null)
        return {
          ...view,
          title,
          body: [paceWords(pace, unit, false)],
          small: sentences(planned(v.expectedWeeklyDeltaKg), changed),
        };
      return {
        ...view,
        title,
        body: r ? [rateSentence(r.actualKgPerWeek, r.expectedKgPerWeek, rate)] : fallback(v),
      };
    }
    case 'ADJUST_TARGETS': {
      const delta = v.deltaKcalPerDay ?? 0;
      const actual = v.actualWeeklyDeltaKg;
      const expected = v.expectedWeeklyDeltaKg;
      const hasRates = actual !== undefined && expected !== undefined;
      const body = hasRates
        ? [
            [
              ...(pace === null
                ? rateSentence(actual, expected, rate)
                : paceWords(pace, unit, false)),
              ...(v.clampedBySafety === true
                ? [{ t: ' The change was held inside the safe range.' }]
                : []),
            ],
          ]
        : fallback(v);
      return {
        ...view,
        title: [
          { t: delta < 0 ? 'Lower calories by ' : 'Raise calories by ' },
          { t: whole.format(Math.abs(delta)), b: true },
          { t: ' kcal a day.' },
        ],
        body,
        small: pace === null ? null : sentences(planned(expected), changed),
        pace:
          hasRates && expected !== 0
            ? {
                planned: signedRate(expected),
                ...(pace === null
                  ? { actual: signedRate(actual), actualName: 'Actual' }
                  : { actual: `about ${signedEstimate(actual)}`, actualName: 'Estimate' }),
                ratio: Math.min(1, Math.abs(actual / expected)),
              }
            : null,
        targets:
          plan !== null && v.newTargets !== undefined
            ? targetRows(plan.targets, v.newTargets)
            : null,
        action: 'apply',
      };
    }
    case 'ADHERENCE_FOCUS': {
      const mean = reason(v, 'LOW_ADHERENCE')?.meanAdherence ?? v.meanAdherence;
      return {
        ...view,
        title: [{ t: 'Focus on adherence, not targets.' }],
        body:
          mean === undefined
            ? fallback(v)
            : [
                [
                  { t: 'Off track, but adherence has averaged ' },
                  { t: outOf5(mean), b: true },
                  { t: ". Changing targets a client isn't following helps nobody." },
                ],
              ],
        message: true,
      };
    }
    case 'PLATEAU_PROTOCOL': {
      const r = reason(v, 'PLATEAU');
      return {
        ...view,
        title: [{ t: 'Consider a diet break.' }],
        body: r
          ? [
              [
                { t: 'The trend moved ' },
                {
                  t: `${weightWords(r.trendChangeKg, unit, 1)} in ${Math.floor(r.spanDays)} days`,
                  b: true,
                },
                { t: ' with adherence at ' },
                { t: outOf5(r.meanAdherence), b: true },
                { t: '.' },
              ],
            ]
          : fallback(v),
        message: true,
      };
    }
    case 'REFER_REVIEW': {
      const codes =
        v.flags ?? v.reasonData?.flatMap((r) => (r.code === 'RED_FLAG' ? [r.flag] : [])) ?? [];
      const losing = codes.includes('RAPID_LOSS') && pace !== null && change !== null;
      const early =
        change !== null &&
        (change.weighIns < ADAPTIVE.minWeighIns || change.days < ADAPTIVE.minSpanDays);
      return {
        ...view,
        title: [{ t: 'Review before continuing.' }],
        body: losing ? [paceWords(pace, unit, early)] : [],
        small: losing ? sentences(changed, planned(v.expectedWeeklyDeltaKg)) : null,
        flags: codes.map((code) => FLAG_WORDS[code] ?? 'Flagged'),
        redFlag: true,
      };
    }
    case 'INSUFFICIENT_DATA': {
      const r = reason(v, 'NOT_ENOUGH_WEIGH_INS');
      const tooEarly = reason(v, 'TOO_EARLY_TO_TELL');
      const waiting: CheckInVerdictView = { ...view, action: 'vitals' };
      if (tooEarly) {
        const told = { ...waiting, state: TOO_EARLY };
        if (change === null || pace === null)
          return { ...told, title: [{ t: 'Too early to tell.' }] };
        return {
          ...told,
          title: [{ t: `${changeWords(change, unit)}.` }],
          body: [paceWords(pace, unit, false)],
          small: `${plannedWords(tooEarly.expectedKgPerWeek, unit)}. That can't be told from no change yet, so there is no advice on calories. With weekly weigh-ins it usually takes 5 or 6 of them. There are ${change.weighIns}.`,
        };
      }
      if (r && change !== null) {
        const early = { ...waiting, state: EARLY, title: [{ t: `${changeWords(change, unit)}.` }] };
        const have = weighedOver(r.weighIns, r.spanDays);
        if (pace === null)
          return {
            ...early,
            body: [
              [
                {
                  t: `The weekly pace shows from ${ADAPTIVE.paceMinWeighIns} weigh-ins over ${ADAPTIVE.paceMinSpanDays} days. There are `,
                },
                { t: have, b: true },
                { t: '.' },
              ],
            ],
          };
        return {
          ...early,
          body: [paceWords(pace, unit, true)],
          small: sentences(
            planned(goalWeeklyKg),
            `Advice on calories comes from ${r.minWeighIns} weigh-ins over ${r.minSpanDays} days`,
            `There are ${have}`,
          ),
        };
      }
      if (r && v.progress !== undefined && r.weighIns > 1)
        return {
          ...waiting,
          title: [{ t: 'Weigh-ins on one day only.' }],
          body: [[{ t: 'The change shows from a weigh-in on another day.' }]],
        };
      if (r && v.progress !== undefined && r.weighIns === 1 && !weighedBefore)
        return {
          ...waiting,
          title: [{ t: 'One weigh-in so far.' }],
          body: [[{ t: 'The change shows from the second weigh-in.' }]],
        };
      return {
        ...view,
        title: r
          ? [
              { t: 'Need ' },
              { t: String(r.minWeighIns), b: true },
              { t: ' weigh-ins over ' },
              { t: String(r.minSpanDays), b: true },
              { t: ' days.' },
            ]
          : [{ t: 'Not enough weigh-ins yet.' }],
        body: r
          ? [
              [
                { t: 'There are ' },
                // Whole elapsed days, floored: a printed span never reaches a threshold the engine says it missed.
                { t: weighedOver(r.weighIns, r.spanDays), b: true },
                { t: '. Log a weigh-in between check-ins and the verdict will follow.' },
              ],
            ]
          : fallback(v),
        action: 'vitals',
      };
    }
    default: {
      const never: never = v.type;
      throw new Error(`Unknown verdict ${String(never)}`);
    }
  }
};
