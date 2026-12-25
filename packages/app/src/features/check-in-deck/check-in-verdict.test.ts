import { describe, expect, it } from 'vitest';
import type { Verdict } from '@gymos/contracts';
import { checkInVerdictView, RED_FLAG_PARAGRAPH } from './check-in-verdict';
import type { CheckInWords } from './weight-progress-words';

const plain = (s: string | null | undefined) => s?.replaceAll('\u00a0', ' ') ?? null;
const text = (parts: CheckInWords) => plain(parts.map((p) => p.t).join(''));
const bold = (parts: CheckInWords) => parts.filter((p) => p.b).map((p) => plain(p.t));
const base = { confidence: 0.8, reasons: [] };
const plan = {
  version: 2,
  targets: { kcal: 2106, proteinG: 165, fatG: 70, carbsG: 210, fiberG: 30 },
};

const view = (
  v: Verdict,
  p: typeof plan | null = plan,
  o: Partial<Parameters<typeof checkInVerdictView>[2]> = {},
) => checkInVerdictView(v, p, { unit: 'kg', goalWeeklyKg: null, ...o });

describe('the six verdicts in words (design 5.14)', () => {
  it('HOLD: the state, the instruction and the server rates', () => {
    const v = view(
      {
        ...base,
        type: 'HOLD',
        reasonData: [
          { code: 'ON_TRACK', actualKgPerWeek: -0.52, expectedKgPerWeek: -0.5, bandKgPerWeek: 0.1 },
        ],
      },
      plan,
    );
    expect(v.state).toEqual({ label: 'On track', icon: 'check', tone: 'ink2' });
    expect(text(v.title)).toBe('Keep the current plan.');
    expect(text(v.body[0] ?? [])).toBe('Losing 0.52 kg a week against a planned 0.50 kg a week.');
    expect(bold(v.body[0] ?? [])).toEqual(['0.52 kg a week']);
    expect(v.body[0]?.filter((p) => p.b).map((p) => p.t)).toEqual(['0.52\u00a0kg a week']);
    expect(v.action).toBe('done');
  });

  it('ADJUST_TARGETS: the change in kcal, the safe-range sentence, the pace bars and the target rows', () => {
    const v = view(
      {
        ...base,
        type: 'ADJUST_TARGETS',
        actualWeeklyDeltaKg: -0.21,
        expectedWeeklyDeltaKg: -0.5,
        deltaKcalPerDay: -148,
        clampedBySafety: true,
        newTargets: { kcal: 1958, proteinG: 165, fatG: 64, carbsG: 185, fiberG: 30 },
      },
      plan,
    );
    expect(text(v.title)).toBe('Lower calories by 148 kcal a day.');
    expect(bold(v.title)).toEqual(['148']);
    expect(text(v.body[0] ?? [])).toBe(
      'Losing 0.21 kg a week against a planned 0.50 kg a week. The change was held inside the safe range.',
    );
    expect(v.pace).toEqual({
      planned: '−0.50\u00a0kg a week',
      actual: '−0.21\u00a0kg a week',
      actualName: 'Actual',
      ratio: 0.42,
    });
    expect(v.targets).toEqual([
      { name: 'Calories', was: '2,106', now: '1,958 kcal' },
      { name: 'Protein', was: null, now: '165 g' },
      { name: 'Fat', was: '70', now: '64 g' },
      { name: 'Carbs', was: '210', now: '185 g' },
    ]);
    expect(v.action).toBe('apply');
  });

  it('raises calories when the server step is positive', () => {
    const v = view({ ...base, type: 'ADJUST_TARGETS', deltaKcalPerDay: 90 }, plan);
    expect(text(v.title)).toBe('Raise calories by 90 kcal a day.');
  });

  it('ADHERENCE_FOCUS and PLATEAU_PROTOCOL print the averages as sent and offer the message', () => {
    const low = view(
      {
        ...base,
        type: 'ADHERENCE_FOCUS',
        reasonData: [{ code: 'LOW_ADHERENCE', meanAdherence: 2.7, minAdherence: 3.5 }],
      },
      plan,
    );
    expect(text(low.body[0] ?? [])).toBe(
      "Off track, but adherence has averaged 2.7 of 5. Changing targets a client isn't following helps nobody.",
    );
    expect(low.message).toBe(true);
    const flat = view(
      {
        ...base,
        type: 'PLATEAU_PROTOCOL',
        reasonData: [{ code: 'PLATEAU', trendChangeKg: 0.1, spanDays: 21, meanAdherence: 4.3 }],
      },
      plan,
    );
    expect(text(flat.body[0] ?? [])).toBe(
      'The trend moved 0.1 kg in 21 days with adherence at 4.3 of 5.',
    );
    expect(bold(flat.body[0] ?? [])).toEqual(['0.1 kg in 21 days', '4.3 of 5']);
    expect(flat.body[0]?.find((p) => p.b)?.t).toBe('0.1\u00a0kg in 21 days');
  });

  it('REFER_REVIEW: the flags in the shipped words and the shipped paragraph, no apply', () => {
    const v = view({ ...base, type: 'REFER_REVIEW', flags: ['BP_CRISIS', 'NEW_FLAG'] }, plan);
    expect(v.state).toEqual({ label: 'Red flag', icon: 'flag', tone: 'flag' });
    expect(v.flags).toEqual(['Very high blood pressure', 'Flagged']);
    expect(v.redFlag).toBe(true);
    expect(RED_FLAG_PARAGRAPH).toBe(
      'Automatic adjustments are paused. Review the client before changing anything. This is not medical advice.',
    );
    expect(v.action).toBe('done');
  });

  it('INSUFFICIENT_DATA: what the engine needs and what there is', () => {
    const v = view(
      {
        ...base,
        type: 'INSUFFICIENT_DATA',
        reasonData: [
          {
            code: 'NOT_ENOUGH_WEIGH_INS',
            weighIns: 3,
            spanDays: 7,
            minWeighIns: 4,
            minSpanDays: 10,
          },
        ],
      },
      plan,
    );
    expect(text(v.title)).toBe('Need 4 weigh-ins over 10 days.');
    expect(text(v.body[0] ?? [])).toBe(
      'There are 3 over 7 days. Log a weigh-in between check-ins and the verdict will follow.',
    );
    expect(v.action).toBe('vitals');
  });

  it("falls back to the engine's own reasons on a verdict stored before reasonData", () => {
    const v = view({ ...base, type: 'HOLD', reasons: ['Trend within band.'] }, plan);
    expect(v.body.map(text)).toEqual(['Trend within band.']);
  });
  it('prints an average with one decimal, also when it is whole', () => {
    const v = view(
      {
        ...base,
        type: 'ADHERENCE_FOCUS',
        reasonData: [{ code: 'LOW_ADHERENCE', meanAdherence: 3, minAdherence: 3.5 }],
      },
      plan,
    );
    expect(bold(v.body[0] ?? [])).toEqual(['3.0 of 5']);
  });

  it('floors a fractional span just under the minimum, so it never reads as reaching it', () => {
    const v = view(
      {
        ...base,
        type: 'INSUFFICIENT_DATA',
        reasonData: [
          {
            code: 'NOT_ENOUGH_WEIGH_INS',
            weighIns: 5,
            spanDays: 13.6,
            minWeighIns: 4,
            minSpanDays: 14,
          },
        ],
      },
      plan,
    );
    expect(text(v.title)).toBe('Need 4 weigh-ins over 14 days.');
    expect(bold(v.body[0] ?? [])).toEqual(['5 over 13 days']);
  });

  it('prints the span in whole elapsed days and the trend to one decimal, as the engine sends fractions', () => {
    const v = view(
      {
        ...base,
        type: 'PLATEAU_PROTOCOL',
        reasonData: [
          { code: 'PLATEAU', trendChangeKg: 0.04, spanDays: 20.93, meanAdherence: 4.25 },
        ],
      },
      plan,
    );
    expect(bold(v.body[0] ?? [])).toEqual(['0.0 kg in 20 days', '4.3 of 5']);
  });
});

describe('weight progress in three steps (design 5.14.3)', () => {
  const need = (weighIns: number, spanDays: number): Verdict => ({
    ...base,
    type: 'INSUFFICIENT_DATA',
    reasonData: [
      { code: 'NOT_ENOUGH_WEIGH_INS', weighIns, spanDays, minWeighIns: 4, minSpanDays: 20 },
    ],
  });
  const pace = (kgPerWeek: number, lowKgPerWeek: number, highKgPerWeek: number) => ({
    kgPerWeek,
    lowKgPerWeek,
    highKgPerWeek,
    marginKgPerWeek: 0.4,
  });
  const change = (changeKg: number, days: number, weighIns: number) => ({
    changeKg,
    days,
    weighIns,
  });
  const none = { change: null, pace: null };
  const said = (v: ReturnType<typeof view>) => [
    v.state.label,
    text(v.title),
    v.body.map(text).join(' | '),
    plain(v.small),
  ];

  it('one recent weigh-in', () => {
    const v = view({ ...need(1, 0), progress: none });
    expect(said(v)).toEqual([
      'Not enough data yet',
      'One recent weigh-in.',
      'The change shows after one more.',
      null,
    ]);
    expect(v.action).toBe('vitals');
  });

  it('weigh-ins less than a day apart', () => {
    expect(said(view({ ...need(2, 0.8), progress: none }))).toEqual([
      'Not enough data yet',
      'Weigh-ins less than a day apart.',
      'The change shows once they are a day apart.',
      null,
    ]);
  });

  it('step 1: the change', () => {
    const v = view({ ...need(2, 7.9), progress: { change: change(-0.8, 7.9, 2), pace: null } });
    expect(v.state).toEqual({ label: 'Early progress', icon: 'clock', tone: 'ink2' });
    expect(said(v)).toEqual([
      'Early progress',
      '0.8 kg down in 7 days.',
      'The weekly pace shows from 3 weigh-ins over 13 days. There are 2 over 7 days.',
      null,
    ]);
    expect(bold(v.body[0] ?? [])).toEqual(['2 over 7 days']);
    expect(v.action).toBe('vitals');
  });

  it.each([
    [0.4, 7, '0.4 kg up in 7 days.'],
    [-0.04, 7, 'No change in 7 days.'],
    [0.3, 1.2, '0.3 kg up in 1 day.'],
    [0.05, 7, '0.1 kg up in 7 days.'],
    [-0.05, 7, '0.1 kg down in 7 days.'],
  ])('a change of %s over %s days', (kg, days, words) => {
    const v = view({ ...need(2, days), progress: { change: change(kg, days, 2), pace: null } });
    expect(text(v.title)).toBe(words);
  });

  it("step 2: the early pace, its range and the goal's planned pace", () => {
    const v = view(
      { ...need(3, 14), progress: { change: change(-1.1, 14, 3), pace: pace(-0.5, -0.9, -0.1) } },
      plan,
      { goalWeeklyKg: -0.5 },
    );
    expect(said(v)).toEqual([
      'Early progress',
      '1.1 kg down in 14 days.',
      'Losing about 0.5 kg a week, between 0.1 and 0.9. Early estimate.',
      'Planned: 0.50 kg a week down. Advice on calories comes from 4 weigh-ins over 20 days. There are 3 over 14 days.',
    ]);
    expect(bold(v.body[0] ?? [])).toEqual(['0.5 kg a week']);
  });

  it('step 2 without a known planned pace leaves that sentence out', () => {
    const v = view({
      ...need(3, 14),
      progress: { change: change(-1.1, 14, 3), pace: pace(-0.5, -0.9, -0.1) },
    });
    expect(plain(v.small)).toBe(
      'Advice on calories comes from 4 weigh-ins over 20 days. There are 3 over 14 days.',
    );
  });

  it.each([
    [pace(0.3, -0.2, 0.8), 'Gaining about 0.3 kg a week, between 0.2 kg down and 0.8 kg up.'],
    [pace(-0.02, -0.5, 0.4), 'Holding steady, between 0.5 kg down and 0.4 kg up.'],
    [pace(-0.4, -0.8, 0.04), 'Losing about 0.4 kg a week, between no change and 0.8 kg down.'],
    [pace(-0.4, -0.8, -0.04), 'Losing about 0.4 kg a week, between no change and 0.8 kg down.'],
    [pace(0.3, -0.04, 0.6), 'Gaining about 0.3 kg a week, between no change and 0.6 kg up.'],
    [pace(-0.05, -0.2, 0.1), 'Losing about 0.1 kg a week, between 0.2 kg down and 0.1 kg up.'],
    [pace(0.05, -0.1, 0.2), 'Gaining about 0.1 kg a week, between 0.1 kg down and 0.2 kg up.'],
    [pace(0.01, -0.03, 0.04), 'Holding steady.'],
    [pace(0.6, 0.2, 1), 'Gaining about 0.6 kg a week, between 0.2 and 1.0.'],
  ])('the pace %o', (p, words) => {
    const v = view({ ...need(3, 14), progress: { change: change(0.1, 14, 3), pace: p } });
    expect(text(v.body[0] ?? [])).toBe(`${words} Early estimate.`);
  });

  it.each([
    [0.25, 'Planned: 0.25 kg a week up.'],
    [0, 'Planned: hold weight.'],
  ])('a planned pace of %s', (expectedWeeklyDeltaKg, words) => {
    const v = view({
      ...base,
      type: 'HOLD',
      expectedWeeklyDeltaKg,
      progress: { change: change(0.6, 21, 4), pace: pace(0.2, 0.1, 0.3) },
    });
    expect(plain(v.small)).toBe(`${words} 0.6 kg up in 21 days.`);
  });

  it('losing too fast: the pace under the flag, the change and the planned pace', () => {
    const flagged: Verdict = {
      ...base,
      type: 'REFER_REVIEW',
      flags: ['RAPID_LOSS'],
      actualWeeklyDeltaKg: -1.6,
      expectedWeeklyDeltaKg: -0.5,
      progress: { change: change(-3.2, 14, 3), pace: pace(-1.6, -2.1, -1.1) },
    };
    const v = view(flagged);
    expect(said(v)).toEqual([
      'Red flag',
      'Review before continuing.',
      'Losing about 1.6 kg a week, between 1.1 and 2.1. Early estimate.',
      '3.2 kg down in 14 days. Planned: 0.50 kg a week down.',
    ]);
    expect(v.action).toBe('done');
    const later = view({
      ...flagged,
      progress: { change: change(-4.8, 21, 4), pace: pace(-1.6, -2, -1.2) },
    });
    expect(text(later.body[0] ?? [])).toBe('Losing about 1.6 kg a week, between 1.2 and 2.0.');
  });

  it('a flag that is not about weight says nothing of the pace', () => {
    const v = view({
      ...base,
      type: 'REFER_REVIEW',
      flags: ['BP_CRISIS'],
      progress: { change: change(-1.1, 14, 3), pace: pace(-0.5, -0.9, -0.1) },
    });
    expect([v.body, v.small]).toEqual([[], null]);
  });

  it('step 3, on track', () => {
    const v = view({
      ...base,
      type: 'HOLD',
      expectedWeeklyDeltaKg: -0.5,
      progress: { change: change(-1.6, 21, 4), pace: pace(-0.5, -0.8, -0.2) },
    });
    expect(said(v)).toEqual([
      'On track',
      'Keep the current plan.',
      'Losing about 0.5 kg a week, between 0.2 and 0.8.',
      'Planned: 0.50 kg a week down. 1.6 kg down in 21 days.',
    ]);
  });

  it('too early to tell', () => {
    const v = view({
      ...base,
      type: 'INSUFFICIENT_DATA',
      reasonData: [
        {
          code: 'TOO_EARLY_TO_TELL',
          lowKgPerWeek: -0.5,
          highKgPerWeek: 0.1,
          expectedKgPerWeek: -0.25,
        },
      ],
      progress: { change: change(-0.6, 21, 4), pace: pace(-0.2, -0.5, 0.1) },
    });
    expect(v.state).toEqual({ label: 'Too early to tell', icon: 'clock', tone: 'ink2' });
    expect(said(v)).toEqual([
      'Too early to tell',
      '0.6 kg down in 21 days.',
      'Losing about 0.2 kg a week, between 0.5 kg down and 0.1 kg up.',
      "Planned: 0.25 kg a week down. That can't be told from no change yet, so there is no advice on calories. Weighing in more often makes it clear sooner.",
    ]);
    expect(v.action).toBe('vitals');
  });

  it('step 3, advice: the estimate in the sentence and on its bar', () => {
    const v = view({
      ...base,
      type: 'ADJUST_TARGETS',
      actualWeeklyDeltaKg: -0.21,
      expectedWeeklyDeltaKg: -0.5,
      deltaKcalPerDay: -148,
      clampedBySafety: true,
      progress: { change: change(-1.1, 35, 6), pace: pace(-0.21, -0.4, -0.1) },
    });
    expect(text(v.body[0] ?? [])).toBe(
      'Losing about 0.2 kg a week, between 0.1 and 0.4. The change was held inside the safe range.',
    );
    expect(plain(v.small)).toBe('Planned: 0.50 kg a week down. 1.1 kg down in 35 days.');
    expect(v.pace).toEqual({
      planned: '−0.50\u00a0kg a week',
      actual: 'about −0.2\u00a0kg a week',
      actualName: 'Estimate',
      ratio: 0.42,
    });
  });

  it.each([
    [-0.05, 'Losing about 0.1 kg a week', 'about −0.1\u00a0kg a week'],
    [0.05, 'Gaining about 0.1 kg a week', 'about 0.1\u00a0kg a week'],
    [-0.04, 'Holding steady', 'about 0.0\u00a0kg a week'],
  ])('the sentence and the bar round %s the same way', (kg, sentence, bar) => {
    const v = view({
      ...base,
      type: 'ADJUST_TARGETS',
      actualWeeklyDeltaKg: kg,
      expectedWeeklyDeltaKg: -0.5,
      deltaKcalPerDay: -148,
      progress: { change: change(-0.2, 21, 4), pace: pace(kg, -0.2, 0.2) },
    });
    expect(text(v.body[0] ?? [])).toBe(`${sentence}, between 0.2 kg down and 0.2 kg up.`);
    expect(v.pace?.actual).toBe(bar);
  });

  it('keeps the counts beside a limit rounded down', () => {
    const v = view({
      ...need(4, 19.9),
      progress: { change: change(-1.1, 19.9, 4), pace: pace(-0.5, -0.9, -0.1) },
    });
    expect(text(v.title)).toBe('1.1 kg down in 19 days.');
    expect(v.small).toContain('There are 4 over 19 days.');
  });

  it.each([
    [1.2, '1 day'],
    [6.95, '6 days'],
    [12.8, '12 days'],
  ])('a change and a count on one card agree on %s days', (days, words) => {
    const v = view({ ...need(2, days), progress: { change: change(-1, days, 2), pace: null } });
    expect(text(v.title)).toBe(`1.0 kg down in ${words}.`);
    expect(text(v.body[0] ?? [])).toContain(`There are 2 over ${words}.`);
  });

  it.each([
    [6.95, '7 days'],
    [20.95, '21 days'],
  ])('without a count on the card %s days go to the nearest day', (days, words) => {
    const v = view({
      ...base,
      type: 'HOLD',
      expectedWeeklyDeltaKg: -0.5,
      progress: { change: change(-1.6, days, 4), pace: pace(-0.5, -0.8, -0.2) },
    });
    expect(plain(v.small)).toBe(`Planned: 0.50 kg a week down. 1.6 kg down in ${words}.`);
  });

  it("speaks the coach's unit", () => {
    const v = view(
      {
        ...base,
        type: 'HOLD',
        expectedWeeklyDeltaKg: -0.5,
        progress: { change: change(-1.6, 21, 4), pace: pace(-0.5, -0.8, -0.2) },
      },
      plan,
      { unit: 'lb' },
    );
    expect(text(v.body[0] ?? [])).toBe('Losing about 1.1 lb a week, between 0.4 and 1.8.');
    expect(plain(v.small)).toBe('Planned: 1.10 lb a week down. 3.5 lb down in 21 days.');
  });
});
