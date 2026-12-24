import { describe, expect, it } from 'vitest';
import type { PublicConfig } from '@gymos/contracts';
import { GOAL_DELTA, PROTEIN_G_PER_KG } from '@gymos/core/nutrition';
import { targetsPaces } from './targets-guide-paces';

type Table = NonNullable<PublicConfig['nutrition']>['weeklyDeltaKg'];
const goal = (view: ReturnType<typeof targetsPaces>, name: string) => {
  const card = view.cards.find((c) => c.name === name);
  if (card === undefined) throw new Error(`no card ${name}`);
  return card;
};
const kg = 'Named pace in kg: TDEE + weekly kg × 7,700 ÷ 7, rounded, then kept inside the limits';

describe('the named paces of the guide', () => {
  it('are the engine’s percentages when the workspace sets none', () => {
    const view = targetsPaces(undefined);
    expect(view.cards.map((c) => [c.name, c.protein, c.paces.map((p) => p.value)])).toEqual([
      ['Lose fat', '2.2 g/kg protein', ['−10%', '−20%', '−25%']],
      ['Recomp', '2 g/kg protein', ['−5%', '−10%', '−15%']],
      ['Maintain', '1.6 g/kg protein', ['0%', '0%', '0%']],
      ['Gain', '1.8 g/kg protein', ['+5%', '+10%', '+15%']],
    ]);
    expect(GOAL_DELTA.LOSE.STANDARD).toBe(-0.2);
    expect(PROTEIN_G_PER_KG.LOSE).toBe(2.2);
    expect(view.sentence).toContain('A named pace sets the target as TDEE × (1 + adjustment)');
    expect(view.formula).not.toContain(kg);
    expect(view.cards.some((c) => c.inKg)).toBe(false);
  });

  it.each<[string, Table, string]>([
    ['one goal', { LOSE: { STANDARD: -0.5 } }, 'Lose fat'],
    ['two goals', { GAIN: { STANDARD: 0.25 }, LOSE: { STANDARD: -0.5 } }, 'Lose fat and Gain'],
    [
      'three goals',
      { LOSE: { STANDARD: -0.5 }, RECOMP: { STANDARD: -0.2 }, GAIN: { STANDARD: 0.25 } },
      'Lose fat, Recomp and Gain',
    ],
  ])('name only the goals the workspace sets: %s', (_, table, names) => {
    const view = targetsPaces(table);
    expect(view.sentence).toBe(
      `This workspace sets ${names} as a weekly change in kg. A named pace is still kept inside the safety limits, and the weekly change shown is worked out from that safe target.`,
    );
    expect(view.formula[0]).toBe(kg);
  });

  it('show kg a week only where the workspace set it', () => {
    const view = targetsPaces({ LOSE: { STANDARD: -0.5 } });
    expect(goal(view, 'Lose fat').paces.map((p) => p.value)).toEqual([
      '−10%',
      '−0.5 kg/wk',
      '−25%',
    ]);
    expect(goal(view, 'Lose fat').inKg).toBe(true);
    expect(goal(view, 'Gain').inKg).toBe(false);
  });

  it('read as the default when the workspace’s table names no pace', () => {
    expect(targetsPaces({ LOSE: {} })).toEqual(targetsPaces(undefined));
  });
});
