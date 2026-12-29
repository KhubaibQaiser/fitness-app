import { describe, expect, it } from 'vitest';
import {
  ACTIVITY_LEVELS,
  ADAPTIVE,
  bmr,
  CALORIE_FLOOR_KCAL,
  COACH_OVERRIDE_KCAL_MIN,
  computeTargets,
  evaluateProgress,
  FAT_G_PER_KG_DEFAULT,
  FAT_G_PER_KG_MIN,
  FIBER_G_PER_1000_KCAL,
  KCAL_PER_G,
  KCAL_PER_KG,
  kgAtBmi,
  LOSE_MACRO_WEIGHT_MAX_BMI,
  MAX_DEFICIT_FRACTION,
  MAX_SURPLUS_FRACTION,
  MAX_WEEKLY_BW_FRACTION,
  PROTEIN_G_PER_KG,
  PROTEIN_G_PER_KG_MIN,
  retargetMacros,
} from '@gymos/core/nutrition';
import { OVERVIEW_STEPS } from '../../nutrition-criteria/overview-steps';
import type { GuideBlock } from '../guide-types';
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
  });

  it('says body fat is recorded and never picks a formula', () => {
    expect(words('vitals')).toMatch(/^Sex, age, height, weight and activity\.\n/);
    expect(words('bmr')).toContain('\nFormula: Mifflin–St Jeor\n');
    expect(words('bmr')).toContain(
      'From weight, height, age and sex. Body fat % is recorded, but doesn’t change the target.',
    );
    expect(sections.flatMap((s) => s.blocks.map(text)).join('\n')).not.toMatch(
      /katch|lean mass =/i,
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
      `Fat (minimum)|${FAT_G_PER_KG_MIN} g/kg|If calories are too low for the default`,
      `Protein floor|${PROTEIN_G_PER_KG_MIN} g/kg|Last resort. Very low own calories can go below both`,
      `Protein|${KCAL_PER_G.protein} kcal/g`,
      `Carbs|${KCAL_PER_G.carbs} kcal/g`,
      `Fat|${KCAL_PER_G.fat} kcal/g`,
      `Remaining = target − (protein × ${KCAL_PER_G.protein}) − (fat × ${KCAL_PER_G.fat})`,
      `Carbs (g) = remaining kcal ÷ ${KCAL_PER_G.carbs}`,
      `Fiber (g) = ${FIBER_G_PER_1000_KCAL} × target kcal ÷ 1,000, rounded`,
    ])
      expect(macros).toContain(line);
  });

  it('says how much body weight counts for weight loss, as the engine does', () => {
    const body = { ...BODY, weightKg: 110 };
    const capped = computeTargets(body, 'LOSE', 'STANDARD');
    if (!capped.ok) throw new Error(capped.error.code);
    const kg = kgAtBmi(LOSE_MACRO_WEIGHT_MAX_BMI, body.heightCm);
    expect(capped.value.targets.proteinG).toBe(Math.round(PROTEIN_G_PER_KG.LOSE * kg));
    expect(words('macros')).toContain(
      `For Lose fat, protein and fat count body weight only up to a BMI of ${LOSE_MACRO_WEIGHT_MAX_BMI}.`,
    );
  });

  it('says very low own calories go below both minimums, and only a named pace is refused', () => {
    const body = { ...BODY, weightKg: 78 };
    const own = computeTargets(body, 'LOSE', 'STANDARD', { targetKcal: COACH_OVERRIDE_KCAL_MIN });
    if (!own.ok) throw new Error(own.error.code);
    expect(own.value.targets.proteinG).toBeLessThan(PROTEIN_G_PER_KG_MIN * body.weightKg);
    expect(own.value.targets.fatG).toBeLessThan(FAT_G_PER_KG_MIN * body.weightKg);
    expect(
      computeTargets({ ...body, weightKg: 200, heightCm: 120 }, 'RECOMP', 'AGGRESSIVE'),
    ).toMatchObject({
      ok: false,
      error: { code: 'MACROS_INFEASIBLE' },
    });
    expect(words('safety')).toContain(
      'A named pace is refused only when protein and fat can’t fit its calories.',
    );
  });

  it('gives your own calories no upper number, and the two limits one short note', () => {
    expect(words('safety')).not.toMatch(/8,000/);
    expect(words('safety').split('Named paces stop here')).toHaveLength(4);
    expect(words('safety')).not.toContain('Aggressive pace');
    expect(words('safety')).toContain(
      'A goal’s calories stay the same until you change the goal. Applying a check-in changes the plan, not the goal.',
    );
  });

  it('says how a check-in reads the weigh-ins, as the engine does', () => {
    const DAY = 86_400_000;
    const now = 100 * DAY;
    const targets = computeTargets(BODY, 'LOSE', 'STANDARD');
    if (!targets.ok) throw new Error(targets.error.code);
    const { progress } = evaluateProgress({
      sex: BODY.sex,
      weightKg: 77.4,
      heightCm: BODY.heightCm,
      goal: { preset: 'LOSE', rate: 'STANDARD', expectedWeeklyDeltaKg: -0.5 },
      currentTargets: targets.value.targets,
      weighIns: [
        { t: now - 40 * DAY, weightKg: 95 },
        { t: now - 21 * DAY, weightKg: 80 },
        { t: now - 14 * DAY, weightKg: 79 },
        { t: now - 7 * DAY, weightKg: 78.6 },
        { t: now, weightKg: 77.4 },
      ],
      tdeeEstimate: targets.value.tdee,
      adherenceRatings: [0, 7, 14].map((days) => ({ t: now - days * DAY, rating: 5 })),
      hasMedicalFlags: false,
      now,
    });
    expect(progress.pace?.kgPerWeek).toBe(-0.82);
    expect(words('safety')).toContain(
      `Weekly check-ins draw a straight line through the last ${ADAPTIVE.windowDays / 7} to ${ADAPTIVE.longWindowDays / 7} weeks of weigh-ins and compare it with the expected rate.`,
    );
  });

  it('says what gives way at a check-in, and that protein goes last for weight loss, as the engine does', () => {
    const body = { weightKg: 110, heightCm: 172 };
    const live = { kcal: 1900, proteinG: 242, fatG: 99, carbsG: 10, fiberG: 27 };
    const counted = kgAtBmi(LOSE_MACRO_WEIGHT_MAX_BMI, body.heightCm);
    const at = (kcal: number, preset: 'LOSE' | 'MAINTAIN') =>
      retargetMacros(live, kcal, { ...body, preset });
    expect(at(1870, 'LOSE')).toMatchObject({ proteinG: 242, fatG: 99, carbsG: 3 });
    expect(at(1700, 'LOSE')).toMatchObject({ proteinG: 242, fatG: 81 });
    expect(at(1500, 'LOSE').proteinG).toBeLessThan(242);
    expect(at(1000, 'LOSE').proteinG).toBe(Math.round(PROTEIN_G_PER_KG_MIN * counted));
    expect(at(1000, 'MAINTAIN').proteinG).toBe(242);
    expect(words('safety')).toContain(
      `If a change is needed, carbs move first, then fat towards its floor. For Lose fat, protein can go down last, to no less than ${PROTEIN_G_PER_KG_MIN} g per kg of the weight that counts.`,
    );
  });

  it('makes no claim about the fiber in food', () => {
    expect(words('macros')).toMatch(/carbs only\.\n/);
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
