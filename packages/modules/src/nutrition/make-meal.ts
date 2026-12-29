import { and, eq } from 'drizzle-orm';
import { narrate, type AiConfig } from '@gymos/ai';
import { err, ok, type Result } from '@gymos/core';
import {
  assertNoRestrictedFoods,
  solveMeal,
  type MacroTargets,
  type SolvedMeal,
  type SolverError,
} from '@gymos/core/nutrition';
import { schema as s, type Db } from '@gymos/db';
import { type TenantManifest } from '../tenancy';
import { getActiveInstructions } from './coach-instructions';
import { restrictedAllergenCodes, type RestrictionInput } from './dietary';
import { candidatesForRestrictions, foodsById } from './foods';

export type MakeMealError =
  | { code: 'SOLVER_FAILED'; error: SolverError }
  | { code: 'ALLERGEN_POSTCHECK_FAILED'; foodId: string; allergen: string };

export const makeMeal = async (
  db: Db,
  principal: { coachId: string },
  manifest: TenantManifest,
  ai: AiConfig,
  input: {
    clientId: string;
    restrictions: readonly RestrictionInput[];
    targets: MacroTargets;
    mealCount: 3 | 4 | 5;
    mealIndex: number;
    option: number;
    usedElsewhere: ReadonlySet<string>;
    seed: string;
  },
): Promise<Result<Pick<SolvedMeal, 'slot' | 'items'> & { mealName: string }, MakeMealError>> => {
  const { clientId, restrictions, mealCount, mealIndex, option, seed } = input;
  const [goal] = await db
    .select({ preset: s.clientGoals.preset })
    .from(s.clientGoals)
    .where(and(eq(s.clientGoals.clientId, clientId), eq(s.clientGoals.status, 'ACTIVE')))
    .limit(1);
  const candidates = await candidatesForRestrictions(db, restrictions, manifest, {
    ...(goal ? { goalPreset: goal.preset } : {}),
    clientId,
    varietyLookback: 3,
  });
  const { kcalTolerancePct, macroTolerancePct } = manifest.aiConfig;
  const solved = solveMeal(
    mealIndex,
    input.targets,
    candidates,
    { mealCount, kcalTolerancePct, macroTolerancePct, seed },
    input.usedElsewhere,
  );
  if (!solved.ok) return err({ code: 'SOLVER_FAILED', error: solved.error });
  const { slot, items } = solved.value;

  const postCheck = assertNoRestrictedFoods(
    items,
    await foodsById(db, [...new Set(items.map((i) => i.foodId))]),
    restrictedAllergenCodes(restrictions),
  );
  if (!postCheck.ok) {
    const { foodId, allergen } = postCheck.error;
    return err({ code: 'ALLERGEN_POSTCHECK_FAILED', foodId, allergen });
  }

  const coachInstructions = await getActiveInstructions(db, principal.coachId);
  const narrative = await narrate(
    {
      locale: manifest.locales.default,
      cuisineContext: manifest.aiConfig.cuisineContext,
      verbosity: manifest.aiConfig.verbosity,
      days: [
        {
          day: 1,
          meals: [
            { slot, items: items.map((i) => ({ foodName: i.foodName, grams: i.portionGrams })) },
          ],
        },
      ],
    },
    { ...ai, ...(coachInstructions ? { coachAddendum: coachInstructions.plainText } : {}) },
    { expectedMealCount: 1 },
  );
  const mealName = narrative.output.days[0]?.meals[0]?.name ?? `${slot}, day ${option}`;
  return ok({ slot, items, mealName });
};
