import { describe, expect, it } from 'vitest';
import type { UnitPrefs } from '@gymos/core/units';
import { buildIntakeChart } from './intake-chart';
import { buildIntakeCalc } from './intake-preview';
import { blankIntake, type IntakeValues } from './intake-values';

const TODAY = new Date('2026-12-20T09:00:00Z');
const METRIC: UnitPrefs = { weight: 'kg', height: 'cm', length: 'cm' };
const IMPERIAL: UnitPrefs = { weight: 'lb', height: 'ft_in', length: 'in' };
const W = 302;

const sara: IntakeValues = {
  ...blankIntake('cm'),
  sex: 'F',
  dob: '1994-03-12',
  heightCm: '165',
  weight: '78',
  activity: '1.375',
  goal: 'LOSE',
  targetWeight: '68',
};

const chart = (patch: Partial<IntakeValues>, prefs = METRIC) => {
  const v = { ...sara, ...patch };
  const calc = buildIntakeCalc(v, prefs, undefined, TODAY);
  if (calc === null) throw new Error('the demo client has a working');
  return { calc, view: buildIntakeChart(v.goal, calc, prefs, TODAY, W) };
};
const plain = (s: string | undefined) => s?.replaceAll('\u00a0', ' ');

describe('the path chart (design 5.13)', () => {
  it("draws today to the goal with the preview's own date", () => {
    const { calc, view } = chart({});
    expect(plain(view.name)).toBe('The path ahead: 78 kg today to 68 kg by 28 Jun 2027');
    expect(calc.preview.estimatedTargetDate).toBe('2027-06-28');
    expect(view.today).toMatchObject({ x: 6, y: 24, labelY: 14 });
    expect(view.goal).toMatchObject({ x: W - 6, y: 70, hot: false, aggressive: null });
    expect(view.goal?.words.map((w) => [plain(w.text), w.y])).toEqual([
      ['68 kg', 58],
      ['28 Jun 2027', 92],
    ]);
    expect(view.note).toBeNull();
  });

  it('turns a gain over: today at the foot, its weight under the dot', () => {
    const { view } = chart({ goal: 'GAIN', targetWeight: '82' });
    expect(view.today).toMatchObject({ y: 70, labelY: 90 });
    expect(view.goal?.y).toBe(24);
  });

  it("past the recommended pace: flagged, the goal by its date, the Aggressive pace's path beside it", () => {
    const { calc, view } = chart({ targetKcal: 1300 });
    expect(calc.preview.beyondRecommended).toBe(true);
    const aggressive = buildIntakeCalc({ ...sara, rate: 'AGGRESSIVE' }, METRIC, undefined, TODAY)
      ?.preview.estimatedTargetDate;
    expect(calc.aggressiveDate).toBe(aggressive);
    expect(view.goal?.hot).toBe(true);
    const day = (iso: string | null | undefined) =>
      (Date.parse(iso ?? '') - Date.parse('2026-12-20')) / 86_400_000;
    const share = day(calc.preview.estimatedTargetDate) / day(aggressive);
    expect(share).toBeLessThan(1);
    expect(view.goal?.x).toBeCloseTo(6 + (W - 12) * share);
    expect(view.goal?.aggressive).toEqual({ x: W - 6, y: 70 });
    expect(view.goal?.words.map((w) => w.y)).toEqual([14, 30]);
    expect(plain(view.goal?.words[0]?.text)).toMatch(/^68 kg by \d+ \w+ 2027$/);
    expect(view.goal?.words[1]?.text).toMatch(/^Aggressive pace: \d+ \w+ 2027$/);
  });

  it('under the floor is flagged too', () => {
    const { calc, view } = chart({ targetKcal: 1000 });
    expect(calc.preview.belowSexFloor).toBe(true);
    expect(view.goal?.hot).toBe(true);
  });

  it('past the pace for a gain puts the words above the axis', () => {
    const { calc, view } = chart({ goal: 'GAIN', targetWeight: '82', targetKcal: 2700 });
    expect(calc.preview.beyondRecommended).toBe(true);
    expect(view.goal?.words.map((w) => w.y)).toEqual([48, 64]);
  });

  it('says why there is no date', () => {
    const none = (patch: Partial<IntakeValues>) => {
      const { view } = chart(patch);
      expect(view.goal).toBeNull();
      expect(plain(view.name)).toBe('78 kg today. No goal date yet');
      return view.note;
    };
    expect(none({ goal: 'MAINTAIN', targetWeight: '78' })).toBe(
      'Maintain holds this weight: there is no goal date.',
    );
    expect(none({ targetWeight: '90' })).toBe('This pace does not move toward the target weight.');
    expect(none({ targetWeight: '' })).toBe(
      'The path ahead draws once a goal and a target weight are set.',
    );
    expect(none({ goal: null })).toBe(
      'The path ahead draws once a goal and a target weight are set.',
    );
  });

  it("a refused calculation shows no date, only the refusal's title", () => {
    const { calc } = chart({});
    const refused = {
      ...calc,
      preview: {
        ...calc.preview,
        safetyIssue: { code: 'MACROS_INFEASIBLE' as const, title: 'Refused', detail: '' },
      },
    };
    const view = buildIntakeChart('LOSE', refused, METRIC, TODAY, W);
    expect(view.goal).toBeNull();
    expect(view.note).toBe('Refused.');
  });

  it("speaks and draws in the coach's unit", () => {
    const { view } = chart({ weight: '172', targetWeight: '150' }, IMPERIAL);
    expect(plain(view.name)).toMatch(/^The path ahead: 172 lb today to 150 lb by /);
    expect(plain(view.today.text)).toBe('172 lb');
  });

  it('a target already met draws level, with no division by a zero span', () => {
    const { view } = chart({ targetWeight: '78' });
    expect(view.today.y).toBe(47);
    expect(view.goal).toMatchObject({ x: W - 6, y: 47 });
  });
});
