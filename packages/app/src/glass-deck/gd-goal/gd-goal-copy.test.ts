import { describe, expect, it } from 'vitest';
import { buildPaceControlView } from '../../lib/pace-control';
import { gdGoalEnds, gdGoalHelper, gdGoalPace } from './gd-goal-copy';

const body = { sex: 'M', ageYears: 30, heightCm: 175, weightKg: 75, activity: 1.55 } as const;
const HINT = 'Enter weight, height and age to set a calorie target.';

describe('the Goal part (shared 9.42)', () => {
  it('marks the TDEE end of the calorie slider', () => {
    expect(gdGoalEnds('LOSE', 1500, 2600)).toEqual(['1,500', '2,600 · TDEE']);
    expect(gdGoalEnds('RECOMP', 2300, 2600)).toEqual(['2,300', '2,600 · TDEE']);
    expect(gdGoalEnds('GAIN', 2600, 3000)).toEqual(['TDEE · 2,600', '3,000']);
    expect(gdGoalEnds('MAINTAIN', 2400, 2800)).toEqual(['2,400', '2,800']);
  });

  it('waits with the shipped words when there are no body details', () => {
    expect(gdGoalHelper(null, 'LOSE', HINT)).toEqual({ tone: null, text: HINT });
  });

  it('suggests, then warns below the floor in `flag`, with the shipped words', () => {
    const suggested = buildPaceControlView({ ...body, preset: 'LOSE', rate: 'STANDARD' });
    expect(gdGoalHelper(suggested, 'LOSE', HINT)).toEqual({
      tone: null,
      text: 'Suggested for this goal.',
    });
    const floor = buildPaceControlView({
      ...body,
      preset: 'LOSE',
      rate: 'STANDARD',
      targetKcal: 900,
    });
    expect(gdGoalHelper(floor, 'LOSE', HINT)).toEqual({ tone: 'flag', text: floor.helper });
  });

  it('says Maintain keeps calories at TDEE', () => {
    const maintain = buildPaceControlView({ ...body, preset: 'MAINTAIN', rate: 'STANDARD' });
    expect(gdGoalHelper(maintain, 'MAINTAIN', HINT).text).toBe(
      'Maintain keeps calories at TDEE. Move the slider to set your own.',
    );
  });
  it('keeps the helper calm where the screen says the warning elsewhere (intake 5.8)', () => {
    const floor = buildPaceControlView({
      ...body,
      preset: 'LOSE',
      rate: 'STANDARD',
      targetKcal: 900,
    });
    expect(gdGoalHelper(floor, 'LOSE', HINT, true)).toEqual({
      tone: null,
      text: `Custom target · suggested is ${new Intl.NumberFormat('en-PK').format(floor.suggestedValue)} kcal.`,
    });
  });
});

describe('the pace under Maintain (#615 item 2)', () => {
  const maintain = buildPaceControlView({ ...body, preset: 'MAINTAIN', rate: 'STANDARD' });

  it('names no pace in the intake', () => {
    expect(gdGoalPace(maintain, 'MAINTAIN', true)).toEqual({ pressed: null, label: 'Maintain' });
  });

  it('stays as it was for Tools, for the other goals and for a custom target', () => {
    expect(gdGoalPace(maintain, 'MAINTAIN', false)).toEqual({
      pressed: 'STANDARD',
      label: 'Standard',
    });
    const lose = buildPaceControlView({ ...body, preset: 'LOSE', rate: 'AGGRESSIVE' });
    expect(gdGoalPace(lose, 'LOSE', true)).toEqual({ pressed: 'AGGRESSIVE', label: 'Aggressive' });
    const custom = buildPaceControlView({
      ...body,
      preset: 'MAINTAIN',
      rate: 'STANDARD',
      targetKcal: maintain.value + 60,
    });
    expect(gdGoalPace(custom, 'MAINTAIN', true)).toEqual({ pressed: null, label: 'Custom' });
  });
});
