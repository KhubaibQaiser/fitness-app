import { describe, expect, it } from 'vitest';
import { checkInVerdictView, RED_FLAG_PARAGRAPH, type CheckInWords } from './check-in-verdict';

const text = (parts: CheckInWords) => parts.map((p) => p.t).join('');
const bold = (parts: CheckInWords) => parts.filter((p) => p.b).map((p) => p.t);
const base = { confidence: 0.8, reasons: [] };
const plan = {
  version: 2,
  targets: { kcal: 2106, proteinG: 165, fatG: 70, carbsG: 210, fiberG: 30 },
};

describe('the six verdicts in words (design 5.14)', () => {
  it('HOLD: the state, the instruction and the server rates', () => {
    const v = checkInVerdictView(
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
    expect(v.action).toBe('done');
  });

  it('ADJUST_TARGETS: the change in kcal, the safe-range sentence, the pace bars and the target rows', () => {
    const v = checkInVerdictView(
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
    expect(v.pace).toEqual({ planned: '−0.50 kg a week', actual: '−0.21 kg a week', ratio: 0.42 });
    expect(v.targets).toEqual([
      { name: 'Calories', was: '2,106', now: '1,958 kcal' },
      { name: 'Protein', was: null, now: '165 g' },
      { name: 'Fat', was: '70', now: '64 g' },
      { name: 'Carbs', was: '210', now: '185 g' },
    ]);
    expect(v.action).toBe('apply');
  });

  it('raises calories when the server step is positive', () => {
    const v = checkInVerdictView({ ...base, type: 'ADJUST_TARGETS', deltaKcalPerDay: 90 }, plan);
    expect(text(v.title)).toBe('Raise calories by 90 kcal a day.');
  });

  it('ADHERENCE_FOCUS and PLATEAU_PROTOCOL print the averages as sent and offer the message', () => {
    const low = checkInVerdictView(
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
    const flat = checkInVerdictView(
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
  });

  it('REFER_REVIEW: the flags in the shipped words and the shipped paragraph, no apply', () => {
    const v = checkInVerdictView(
      { ...base, type: 'REFER_REVIEW', flags: ['BP_CRISIS', 'NEW_FLAG'] },
      plan,
    );
    expect(v.state).toEqual({ label: 'Red flag', icon: 'flag', tone: 'flag' });
    expect(v.flags).toEqual(['Very high blood pressure', 'Flagged']);
    expect(v.redFlag).toBe(true);
    expect(RED_FLAG_PARAGRAPH).toBe(
      'Automatic adjustments are paused. Review the client before changing anything. This is not medical advice.',
    );
    expect(v.action).toBe('done');
  });

  it('INSUFFICIENT_DATA: what the engine needs and what there is', () => {
    const v = checkInVerdictView(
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
    const v = checkInVerdictView({ ...base, type: 'HOLD', reasons: ['Trend within band.'] }, plan);
    expect(v.body.map(text)).toEqual(['Trend within band.']);
  });
  it('prints an average with one decimal, also when it is whole', () => {
    const v = checkInVerdictView(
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
    const v = checkInVerdictView(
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
    const v = checkInVerdictView(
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
