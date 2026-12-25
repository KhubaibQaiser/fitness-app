import { describe, expect, it } from 'vitest';
import { bmr, calorieChange, KCAL_PER_G, tdee } from '@gymos/core/nutrition';
import { buildPaceControlView } from '../../lib/pace-control';
import {
  toolsBmiView,
  toolsMacroView,
  toolsSay,
  toolsTdeeView,
  type ToolsTdeeInput,
} from './tools-results';

const START: ToolsTdeeInput = {
  weight: '75',
  heightCm: '175',
  heightFt: '5',
  heightIn: '9',
  age: '30',
  sex: 'M',
  activity: 1.55,
  preset: 'LOSE',
  rate: 'STANDARD',
  targetKcal: null,
  units: { weight: 'kg', height: 'cm', length: 'cm' },
  weeklyDeltaForRate: () => undefined,
};

describe('TDEE (Tools 5.3): every number from packages/core', () => {
  it('shows the engine’s BMR, TDEE and target, rounded as shipped', () => {
    const v = toolsTdeeView(START);
    const body = { sex: 'M', ageYears: 30, heightCm: 175, weightKg: 75, activity: 1.55 } as const;
    const pace = buildPaceControlView({ ...body, preset: 'LOSE', rate: 'STANDARD' });
    expect(v.target).toBe(pace.value.toLocaleString('en-PK'));
    expect(v.side).toEqual([
      { label: 'BMR', value: Math.round(bmr(body)).toLocaleString('en-PK') },
      { label: 'TDEE', value: Math.round(tdee(body)).toLocaleString('en-PK') },
    ]);
    expect(v.line).toMatchObject({ tone: null });
    expect(v.line.text).toMatch(/^−0\.\d+\u00a0kg a week$/);
    expect(v.rows.map((r) => r.name)).toEqual(['BMR', 'TDEE', 'Change']);
    expect(v.rows[0]?.small).toBe('Mifflin–St Jeor');
    expect(v.rows[1]?.small).toBe('BMR × 1.55, moderate');
    expect(v.rows[2]?.small).toMatch(/^Standard pace, −\d+% of TDEE$/);
  });

  it('says what is missing when a field is empty, with dashes', () => {
    const v = toolsTdeeView({ ...START, age: '' });
    expect(v.target).toBe('–');
    expect(v.line).toEqual({ tone: null, text: 'Enter weight, height and age.' });
    expect(v.side.map((s) => s.value)).toEqual(['–', '–']);
    expect(v.pace).toBeNull();
  });

  it('flags a target below the floor and beyond Aggressive in the hero', () => {
    const floor = toolsTdeeView({ ...START, targetKcal: 900 });
    expect(floor.line).toEqual({ tone: 'flag', text: 'Below the minimum' });
    // 1,800 kcal for this 75 kg man is past the Aggressive pace and above his 1,500 kcal floor.
    const beyond = toolsTdeeView({ ...START, targetKcal: 1800 });
    expect(beyond.pace?.warning).toBe('beyond');
    expect(beyond.line).toEqual({ tone: 'over', text: 'Beyond Aggressive' });
  });

  it('shows the Change row from the engine’s calorieChange', () => {
    const body = { sex: 'M', ageYears: 30, heightCm: 175, weightKg: 75, activity: 1.55 } as const;
    const v = toolsTdeeView({ ...START, targetKcal: 1800 });
    const change = calorieChange(tdee(body), 1800);
    expect(change).toEqual({ kcal: -833, pct: -32 });
    expect(v.rows[2]).toEqual({
      name: 'Change',
      small: 'Custom pace, −32% of TDEE',
      value: '−833 kcal a day',
    });
    const up = toolsTdeeView({ ...START, preset: 'GAIN' });
    const upChange = calorieChange(tdee(body), up.pace?.value ?? Number.NaN);
    expect(up.rows[2]?.value).toBe(`+${upChange.kcal} kcal a day`);
    expect(up.rows[2]?.small).toBe(`Standard pace, +${upChange.pct}% of TDEE`);
  });

  it('works from no value out of range, so no NaN or Infinity reaches the screen', () => {
    for (const over of [
      { weight: '1e308' },
      { age: '500' },
      { heightCm: '20' },
      { weight: 'Infinity' },
    ]) {
      const v = toolsTdeeView({ ...START, ...over });
      expect(v.target).toBe('–');
      expect(v.pace).toBeNull();
    }
    const units = { weight: 'kg', height: 'cm', length: 'cm' } as const;
    expect(
      toolsBmiView({ weight: '1e308', heightCm: '175', heightFt: '', heightIn: '' }, units).value,
    ).toBe('–');
  });

  it('reads Maintain at TDEE', () => {
    const v = toolsTdeeView({ ...START, preset: 'MAINTAIN' });
    expect(v.line.text).toBe('At TDEE');
    expect(v.rows[2]?.small).toBe('At TDEE');
  });

  it('reads ft and in when those are the units', () => {
    const v = toolsTdeeView({
      ...START,
      units: { weight: 'lb', height: 'ft_in', length: 'in' },
      weight: '165',
    });
    expect(v.target).not.toBe('–');
  });
});

describe('BMI (Tools 5.3): the shipped calculation and cut points', () => {
  it('shows one decimal and the category', () => {
    const v = toolsBmiView(
      { weight: '75', heightCm: '175', heightFt: '', heightIn: '' },
      {
        weight: 'kg',
        height: 'cm',
        length: 'cm',
      },
    );
    expect(v.value).toBe('24.5');
    expect(v.category).toBe('Normal');
    expect(v.marker).toBeCloseTo((75 / 1.75 ** 2 - 15) / 25, 5);
  });

  it('reads lb and ft and in', () => {
    const v = toolsBmiView(
      { weight: '165', heightCm: '', heightFt: '5', heightIn: '9' },
      { weight: 'lb', height: 'ft_in', length: 'in' },
    );
    expect(v.value).toBe('24.4');
    expect(v.category).toBe('Normal');
  });

  it('places the marker inside the scale, and hides it with no BMI', () => {
    const units = { weight: 'kg', height: 'cm', length: 'cm' } as const;
    expect(
      toolsBmiView({ weight: '300', heightCm: '150', heightFt: '', heightIn: '' }, units).marker,
    ).toBe(1);
    const none = toolsBmiView({ weight: '', heightCm: '175', heightFt: '', heightIn: '' }, units);
    expect(none).toMatchObject({
      value: '–',
      category: null,
      marker: null,
      line: 'Enter weight and height.',
    });
  });
});

describe('Macro split (Tools 5.3): the shipped presets and grams', () => {
  it('gives grams, shares and the working rows', () => {
    const v = toolsMacroView('balanced', '2200');
    expect(v.parts.map((p) => [p.name, p.grams, p.share])).toEqual([
      ['Protein', '165', 30],
      ['Fat', '73', 30],
      ['Carbs', '220', 40],
    ]);
    expect(v.parts[0]?.kcalLine).toBe('30% of the day, at 4 kcal per gram');
    expect(v.parts[1]?.kcalLine).toBe('30% of the day, at 9 kcal per gram');
    expect(v.parts.map((p) => p.kcal)).toEqual(['660 kcal', '657 kcal', '880 kcal']);
    expect(v.perGramLine).toBe(
      `Grams use ${KCAL_PER_G.protein}, ${KCAL_PER_G.fat} and ${KCAL_PER_G.carbs} kcal per gram for protein, fat and carbs.`,
    );
  });

  it('gives each macro’s kcal from its rounded grams (67 g of fat is 603 kcal)', () => {
    const v = toolsMacroView('balanced', '2000');
    expect(v.parts[1]).toMatchObject({ grams: '67', kcal: '603 kcal' });
  });

  it('keeps the shares with dashes when the calories are empty', () => {
    const v = toolsMacroView('low-carb', '');
    expect(v.parts.map((p) => [p.grams, p.share])).toEqual([
      ['–', 40],
      ['–', 40],
      ['–', 20],
    ]);
  });
});

describe('announcements (Tools 9.2)', () => {
  it('speaks each calculator', () => {
    expect(toolsSay({ calc: 'tdee', tdee: toolsTdeeView({ ...START, age: '' }) })).toBe(
      'No target yet. Enter weight, height and age.',
    );
    const units = { weight: 'kg', height: 'cm', length: 'cm' } as const;
    expect(
      toolsSay({
        calc: 'bmi',
        bmi: toolsBmiView({ weight: '75', heightCm: '175', heightFt: '', heightIn: '' }, units),
      }),
    ).toBe('BMI 24.5, normal.');
    expect(toolsSay({ calc: 'macros', macros: toolsMacroView('balanced', '2200') })).toBe(
      'Protein 165 grams, fat 73 grams, carbs 220 grams.',
    );
    expect(toolsSay({ calc: 'macros', macros: toolsMacroView('balanced', '') })).toBe(
      'No grams yet. Enter the daily calories.',
    );
    expect(toolsSay({ calc: 'tdee', tdee: toolsTdeeView(START) })).toMatch(
      /^Target [\d,]+ kcal a day\. BMR [\d,]+, TDEE [\d,]+\.$/,
    );
  });
});
