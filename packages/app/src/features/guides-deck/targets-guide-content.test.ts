import { describe, expect, it } from 'vitest';
import {
  ACTIVITY_LEVELS,
  bmr,
  CALORIE_FLOOR_KCAL,
  COACH_OVERRIDE_KCAL_MIN,
  FAT_G_PER_KG_DEFAULT,
  FAT_G_PER_KG_MIN,
  FIBER_G_PER_1000_KCAL,
  KCAL_PER_G,
  KCAL_PER_KG,
  MAX_DEFICIT_FRACTION,
  MAX_SURPLUS_FRACTION,
  MAX_WEEKLY_BW_FRACTION,
  PROTEIN_G_PER_KG,
  PROTEIN_G_PER_KG_MIN,
} from '@gymos/core/nutrition';
import { OVERVIEW_STEPS } from '../nutrition-criteria/overview-steps';
import type { GuideBlock } from './guide-types';
import { TARGETS_GUIDE, targetsGuideSections } from './targets-guide-content';
import { targetsExampleLines } from './targets-guide-example';

const sections = targetsGuideSections(targetsExampleLines('LOSE'), null);
const section = (id: string) => {
  const hit = sections.find((s) => s.id === id);
  if (hit === undefined) throw new Error(`no section ${id}`);
  return hit;
};
const text = (block: GuideBlock): string =>
  block.kind === 'formula'
    ? block.lines.join('\n')
    : block.kind === 'rows'
      ? block.rows.map((r) => [r.label, r.value, r.small].join('|')).join('\n')
      : 'text' in block
        ? block.text
        : '';
const words = (id: string) => section(id).blocks.map(text).join('\n');
const n = (value: number) => value.toLocaleString('en-US');

const BODY = { sex: 'M', ageYears: 40, heightCm: 170, weightKg: 80, activity: 1.2 } as const;
const step = (change: object) => Number((bmr({ ...BODY, ...change }) - bmr(BODY)).toFixed(6));

describe('How targets work', () => {
  it('keeps its anchors: the five steps in the Tools panel’s order, then safety', () => {
    expect(sections.map((s) => s.id)).toEqual([...OVERVIEW_STEPS.map((s) => s.key), 'safety']);
    expect(sections.map((s) => s.title)).toEqual([
      ...OVERVIEW_STEPS.map((s) => s.title),
      'Safety & progress',
    ]);
    expect(sections.map((s) => s.step)).toEqual([1, 2, 3, 4, 5, undefined]);
    expect(TARGETS_GUIDE.title).toBe('How targets work');
  });

  it('states the resting burn formulas the engine runs', () => {
    const weight = step({ weightKg: BODY.weightKg + 1 });
    const height = step({ heightCm: BODY.heightCm + 1 });
    const age = -step({ ageYears: BODY.ageYears + 1 });
    const men = bmr(BODY) - weight * BODY.weightKg - height * BODY.heightCm + age * BODY.ageYears;
    const women = men + step({ sex: 'F' });
    expect(words('bmr')).toContain(
      `BMR = ${weight} × weight + ${height} × height − ${age} × age + sex term`,
    );
    expect(words('bmr')).toContain(`Men + ${men} · Women − ${-women}`);
    const lean = (weightKg: number) => bmr({ ...BODY, weightKg, bodyFatPct: 0 });
    const perKg = Number((lean(81) - lean(80)).toFixed(6));
    expect(words('bmr')).toContain(
      `BMR = ${Math.round(lean(80) - perKg * 80)} + ${perKg} × lean mass`,
    );
  });

  it('lists every activity level the engine takes', () => {
    const rows = section('tdee').blocks.flatMap((b) => (b.kind === 'rows' ? b.rows : []));
    expect(rows.map((r) => r.value)).toEqual(ACTIVITY_LEVELS.map((level) => `× ${level}`));
  });

  it('prints the macro constants', () => {
    const macros = words('macros');
    for (const line of [
      `Lose fat|${PROTEIN_G_PER_KG.LOSE} g/kg`,
      `Recomp|${PROTEIN_G_PER_KG.RECOMP} g/kg`,
      `Maintain|${PROTEIN_G_PER_KG.MAINTAIN} g/kg`,
      `Gain|${PROTEIN_G_PER_KG.GAIN} g/kg`,
      `Fat (default)|${FAT_G_PER_KG_DEFAULT} g/kg`,
      `Fat (minimum)|${FAT_G_PER_KG_MIN} g/kg`,
      `Protein floor|${PROTEIN_G_PER_KG_MIN} g/kg`,
      `Protein|${KCAL_PER_G.protein} kcal/g`,
      `Carbs|${KCAL_PER_G.carbs} kcal/g`,
      `Fat|${KCAL_PER_G.fat} kcal/g`,
      `Remaining = target − (protein × ${KCAL_PER_G.protein}) − (fat × ${KCAL_PER_G.fat})`,
      `Carbs (g) = remaining kcal ÷ ${KCAL_PER_G.carbs}`,
      `Fiber (g) = ${FIBER_G_PER_1000_KCAL} × target kcal ÷ 1,000, rounded`,
    ])
      expect(macros).toContain(line);
  });

  it('prints the safety limits', () => {
    const safety = words('safety');
    for (const line of [
      `Women, floor|${n(CALORIE_FLOOR_KCAL.F)} kcal a day`,
      `Men, floor|${n(CALORIE_FLOOR_KCAL.M)} kcal a day`,
      `Largest deficit|${MAX_DEFICIT_FRACTION * 100}% of TDEE`,
      `Largest surplus|${MAX_SURPLUS_FRACTION * 100}% of TDEE`,
      `Weekly change|${MAX_WEEKLY_BW_FRACTION * 100}% of body weight`,
      `Your own calories, lowest|${COACH_OVERRIDE_KCAL_MIN} kcal a day`,
      `The only hard limit on your own calories is ${COACH_OVERRIDE_KCAL_MIN} kcal.`,
      `kg a week = (target − TDEE) × 7 ÷ ${n(KCAL_PER_KG)}`,
    ])
      expect(safety).toContain(line);
  });

  it('carries the example’s line under each of the five steps', () => {
    const examples = sections.flatMap((s) =>
      s.blocks.flatMap((b) => (b.kind === 'example' ? [s.id] : [])),
    );
    expect(examples).toEqual(OVERVIEW_STEPS.map((s) => s.key));
  });
});
