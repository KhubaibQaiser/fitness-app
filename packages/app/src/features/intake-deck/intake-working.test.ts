import { describe, expect, it } from 'vitest';
import type { UnitPrefs } from '@gymos/core/units';
import { buildIntakeCalc } from './intake-preview';
import { blankIntake, type IntakeValues } from './intake-values';
import { buildWorking, paceHint } from './intake-working';

const METRIC: UnitPrefs = { weight: 'kg', height: 'cm', length: 'cm' };
const TODAY = new Date('2026-12-20T09:00:00Z');
const NB = '\u00a0';

const sara = (over: Partial<IntakeValues> = {}): IntakeValues => ({
  ...blankIntake(),
  name: 'Sara Ahmed',
  sex: 'F',
  dob: '1994-03-12',
  heightCm: '165',
  weight: '78',
  activity: '1.375',
  goal: 'LOSE',
  targetWeight: '68',
  ...over,
});

const view = (v: IntakeValues, prefs = METRIC) =>
  buildWorking(v, buildIntakeCalc(v, prefs, undefined, TODAY), prefs, TODAY);

describe('the working (design 5.5)', () => {
  it('shows only what each line needs while nothing is entered', () => {
    const w = view(blankIntake());
    expect(w.headline).toEqual({
      label: null,
      figure: null,
      line: 'The working fills in as the answers arrive.',
    });
    expect(w.lines.map((l) => [l.name, l.small, l.figure])).toEqual([
      ['At rest', 'Needs sex, date of birth, height and weight', null],
      ['Activity', 'Needs an activity level', null],
      ['To hold this weight', 'What the body burns in a day', null],
      ['Goal and pace', 'Needs a goal', null],
      ['Daily target', 'What to eat in a day', null],
      ['Protein', 'Set by the goal and the weight', null],
      ['Goal date', 'Needs a goal and a target weight', null],
    ]);
  });

  it('never assumes an age: no figure without a date of birth (rule 4)', () => {
    expect(view(sara({ dob: '' })).headline.figure).toBeNull();
  });

  it('keeps the goal date on one line', () => {
    expect(view(sara()).headline.line).toMatch(/ around 28\u00a0Jun\u00a02027$/);
  });

  it('keeps the time to the goal on one line', () => {
    expect(view(sara()).lines.at(-1)?.small).toMatch(/, about 6\u00a0months$/);
  });

  it("gives the demo client's figures, the shipped code's (design 17)", () => {
    const drawn = view(sara());
    const w = {
      ...drawn,
      lines: drawn.lines.map((l) => ({ ...l, small: l.small.replace(`${NB}months`, ' months') })),
    };
    expect({ ...w.headline, line: w.headline.line.replace(/\u00a0(?=Jun|2027)/g, ' ') }).toEqual({
      label: 'Daily target',
      figure: '1,639',
      line: `140 g protein · 68.0${NB}kg around 28 Jun 2027`,
    });
    expect(w.lines.map((l) => [l.name, l.small, l.figure])).toEqual([
      ['At rest', `Female, 32 yr, 165${NB}cm, 78.0${NB}kg`, '1,490 kcal'],
      ['Activity', 'Light: × 1.375', '+559 kcal'],
      [`To hold 78.0${NB}kg`, 'What the body burns in a day', '2,049 kcal'],
      ['Lose fat, standard', `0.37${NB}kg a week`, '−410 kcal'],
      ['Daily target', 'Safe minimum 1,200 kcal', '1,639 kcal'],
      ['Protein', 'Set by the goal and the weight', '140 g'],
      ['Goal date', `10.0${NB}kg to lose, about 6 months`, '28 Jun 2027'],
    ]);
    expect(w.lines.map((l) => l.current)).toEqual([false, false, false, false, true, false, false]);
  });

  it('holds the weight before a goal, with the TDEE as the current total', () => {
    const w = view(sara({ goal: null }));
    expect(w.headline).toEqual({
      label: 'To hold this weight',
      figure: '2,049',
      line: 'A goal turns this into a daily target.',
    });
    expect(w.lines[2]?.current).toBe(true);
    expect(w.lines[4]?.figure).toBeNull();
  });

  it.each([
    ['a target above the weight', { targetWeight: '85' }],
    ['a target equal to the weight', { targetWeight: '78' }],
  ])('has no date and says the pace does not move toward it: %s, Lose fat', (_, over) => {
    const w = view(sara(over));
    expect(w.headline.line).toBe('140 g protein');
    expect(w.lines[6]).toMatchObject({
      small: 'This pace does not move toward the target weight.',
      figure: null,
    });
  });

  it.each<[string, Partial<IntakeValues>, string]>([
    ['the height', { heightCm: '' }, 'Needs height'],
    ['a height out of range', { heightCm: '20' }, 'Needs height'],
    ['a date that is none', { dob: '1994-02-30' }, 'Needs date of birth'],
    ['two answers', { dob: '', weight: '' }, 'Needs date of birth and weight'],
    ['three answers', { sex: null, dob: '', weight: '' }, 'Needs sex, date of birth and weight'],
    ['only the activity', { activity: null }, 'Needs an activity level'],
    ['a body answer and the activity', { weight: '', activity: null }, 'Needs weight'],
  ])('names what is really missing at rest and for the goal date: %s (O595)', (_, over, needs) => {
    const w = view(sara(over));
    expect(w.lines[0]?.small).toBe(needs);
    expect(w.lines[6]?.small).toBe(needs);
  });

  it('points a chosen goal at the figures above while a body answer is missing (O595)', () => {
    expect(view(sara({ heightCm: '' })).lines[3]).toMatchObject({
      name: 'Lose fat',
      small: 'Needs the figures above',
    });
    expect(view(sara({ heightCm: '', goal: null })).lines[3]?.small).toBe('Needs a goal');
  });

  it('says why there is no figure for a client under 1 year', () => {
    const w = view(sara({ dob: '2026-03-12' }));
    expect(w.headline).toEqual({
      label: null,
      figure: null,
      line: 'No figure under 1 year of age.',
    });
    expect(w.lines[0]?.small).toBe('No figure under 1 year of age');
    expect(w.lines[3]?.small).toBe('Needs the figures above');
    expect(w.lines[6]?.small).toBe('No figure under 1 year of age');
  });

  it.each<[string, Partial<IntakeValues>, string]>([
    ['a client under 1 year', { dob: '2026-03-12' }, 'No figure under 1 year of age'],
    ['no goal', { goal: null }, 'Choose a goal to set its pace.'],
    ['no sex', { sex: null }, 'Enter sex to set a calorie target.'],
    ['no date of birth', { dob: '' }, 'Enter date of birth to set a calorie target.'],
    ['a date that is none', { dob: '1994-02-30' }, 'Enter date of birth to set a calorie target.'],
    ['no height', { heightCm: '' }, 'Enter height to set a calorie target.'],
    ['no weight', { weight: '' }, 'Enter weight to set a calorie target.'],
    ['no activity', { activity: null }, 'Enter activity to set a calorie target.'],
    ['two', { sex: null, dob: '' }, 'Enter sex and date of birth to set a calorie target.'],
    [
      'three',
      { heightCm: '', weight: '', activity: null },
      'Enter height, weight and activity to set a calorie target.',
    ],
    [
      'all five',
      blankIntake(),
      'Enter sex, date of birth, height, weight and activity to set a calorie target.',
    ],
  ])('says at the slider why it waits: %s (O595, O605)', (_, over, hint) => {
    const v = sara(over);
    expect(paceHint(v, buildIntakeCalc(v, METRIC, undefined, TODAY), METRIC, TODAY)).toBe(hint);
  });

  it.each<[string, Partial<IntakeValues>, string]>([
    ['the target weight', { targetWeight: '' }, 'Needs a target weight'],
    ['the goal', { goal: null }, 'Needs a goal'],
    ['both', { goal: null, targetWeight: '' }, 'Needs a goal and a target weight'],
  ])(
    'names what the goal date waits for, with or without a height: %s (O605)',
    (_, over, needs) => {
      expect(view(sara(over)).lines[6]).toMatchObject({ small: needs, figure: null });
      expect(view(sara({ ...over, heightCm: '' })).lines[6]?.small).toBe(needs);
    },
  );

  it('says Maintain has no date and no weekly change', () => {
    const w = view(sara({ goal: 'MAINTAIN', targetWeight: '' }));
    expect(w.lines[3]?.name).toBe('Maintain');
    expect(w.lines[3]?.small).toBe('No change a week');
    expect(w.lines[6]?.small).toBe('Maintain has no date');
  });

  it('shows no target, protein or date when the shipped code refuses (O450)', () => {
    const w = view(
      sara({
        dob: '1950-01-01',
        heightCm: '150',
        weight: '200',
        activity: '1.2',
        goal: 'RECOMP',
        targetWeight: '60',
      }),
    );
    expect(w.headline.label).toBe('To hold this weight');
    expect(w.headline.line).toBe('Calories cannot support the minimum macros.');
    expect(w.lines.slice(3).map((l) => [l.small, l.figure])).toEqual([
      ['Not computed', null],
      ['Not computed', null],
      ['Not computed', null],
      ['Not computed', null],
    ]);
  });

  it('says protein was lowered for a custom target too low for it, and marks a target under the floor', () => {
    const w = view(sara({ targetKcal: 1000 }));
    expect(w.lines[5]?.small).toBe('Lowered to fit this target');
    expect(w.lines[4]?.low).toBe(true);
  });
});
