import { and, arrayOverlaps, asc, desc, eq, ilike, inArray, lte, not, sql } from 'drizzle-orm';
import {
  type CandidateFood,
  type FoodGroup,
  type MealSlot,
  type ReligiousCode,
} from '@gymos/core/nutrition';
import { schema as s, type Db, type DbOrTx } from '@gymos/db';
import { type TenantManifest } from '../tenancy';
import { brokenFoodRule, restrictedAllergenCodes, type RestrictionInput } from './dietary';
import { portionUnitOf, type PortionUnit } from './portion-units';

export type ServingUnit = { name: string; grams: number };

export const unitsForFoods = async (
  db: DbOrTx,
  foodIds: readonly string[],
): Promise<Map<string, ServingUnit[]>> => {
  if (foodIds.length === 0) return new Map();
  const rows = await db
    .select({
      foodId: s.foodServingUnits.foodId,
      name: s.foodServingUnits.name,
      grams: s.foodServingUnits.grams,
    })
    .from(s.foodServingUnits)
    .where(inArray(s.foodServingUnits.foodId, [...foodIds]))
    .orderBy(asc(s.foodServingUnits.id));
  const map = new Map<string, ServingUnit[]>();
  for (const row of rows) {
    const list = map.get(row.foodId) ?? [];
    list.push({ name: row.name, grams: row.grams });
    map.set(row.foodId, list);
  }
  return map;
};

export type FoodListItem = {
  id: string;
  name: string;
  nameUr: string | null;
  foodGroup: string;
  per100g: s.Per100g;
  allergenTags: string[];
  servingUnits: ServingUnit[];
  unit: PortionUnit;
  brokenRule?: ReligiousCode | null;
};

export const listFoods = async (
  db: Db,
  opts: {
    q?: string;
    group?: string;
    limit?: number;
    restrictions?: readonly { code: string }[];
  },
): Promise<FoodListItem[]> => {
  const rows = await db
    .select({
      id: s.foods.id,
      name: s.foods.name,
      nameUr: s.foods.nameUr,
      foodGroup: s.foods.foodGroup,
      per100g: s.foods.per100g,
      allergenTags: s.foods.allergenTags,
      maxUnits: s.foods.maxUnits,
      dietaryFlags: s.foods.dietaryFlags,
    })
    .from(s.foods)
    .where(
      and(
        ...(opts.q ? [ilike(s.foods.name, `%${opts.q}%`)] : []),
        ...(opts.group ? [eq(s.foods.foodGroup, opts.group)] : []),
      ),
    )
    .orderBy(s.foods.name)
    .limit(opts.limit ?? 100);
  const units = await unitsForFoods(
    db,
    rows.map((r) => r.id),
  );
  const { restrictions } = opts;
  return rows.map(({ maxUnits, dietaryFlags, ...food }) => {
    const servingUnits = units.get(food.id) ?? [];
    return {
      ...food,
      servingUnits,
      unit: portionUnitOf(servingUnits[0], maxUnits),
      ...(restrictions === undefined
        ? {}
        : { brokenRule: brokenFoodRule({ dietaryFlags }, restrictions) }),
    };
  });
};

/**
 * Layer 2 hard filter — runs in SQL BEFORE anything else touches the pool
 * (the first of the two allergen checks). Religious/ethical rules apply via
 * dietary flags; budget and prep ceilings come from the tenant manifest.
 */
export const candidatesForRestrictions = async (
  db: Db,
  restrictions: readonly RestrictionInput[],
  manifest: TenantManifest,
  opts?: { goalPreset?: string; clientId?: string; varietyLookback?: number },
): Promise<CandidateFood[]> => {
  const allergens = restrictedAllergenCodes(restrictions);
  const codes = new Set(restrictions.map((r) => r.code));

  const conditions = [
    lte(s.foods.costTier, manifest.aiConfig.budgetTier),
    lte(s.foods.prepTimeMin, manifest.aiConfig.prepTimeCeilingMin),
  ];
  if (allergens.length > 0) {
    conditions.push(not(arrayOverlaps(s.foods.allergenTags, allergens)));
  }
  if (codes.has('religious:halal')) {
    conditions.push(sql`${s.foods.dietaryFlags}->>'halalStatus' = 'HALAL'`);
  }
  if (codes.has('religious:vegetarian')) {
    conditions.push(sql`(${s.foods.dietaryFlags}->>'vegetarian')::boolean = true`);
  }
  if (codes.has('religious:vegan')) {
    conditions.push(sql`(${s.foods.dietaryFlags}->>'vegan')::boolean = true`);
  }
  if (codes.has('religious:no_beef')) {
    conditions.push(
      sql`coalesce((${s.foods.dietaryFlags}->>'containsBeef')::boolean, false) = false`,
    );
  }
  if (codes.has('religious:no_pork')) {
    conditions.push(
      sql`coalesce((${s.foods.dietaryFlags}->>'containsPork')::boolean, false) = false`,
    );
  }
  if (codes.has('religious:no_alcohol')) {
    conditions.push(
      sql`coalesce((${s.foods.dietaryFlags}->>'containsAlcohol')::boolean, false) = false`,
    );
  }
  // Explicit dislike codes: dislike:<foodUuid> — hard exclusion.
  for (const code of codes) {
    if (code.startsWith('dislike:')) {
      const idDigits = code.slice('dislike:'.length).replace(/[{}-]/g, '').toLowerCase();
      conditions.push(sql`replace(${s.foods.id}::text, '-', '') <> ${idDigits}`);
    }
  }

  // Explicit preferred codes: preferred:<foodUuid> — rank boost only, never
  // a bypass of the exclusions above (ADR-0015 D6). The exact mirror of the
  // `dislike:` convention, opposite polarity.
  const preferredFoodIds = new Set<string>();
  for (const code of codes) {
    if (code.startsWith('preferred:')) {
      const foodId = code.slice('preferred:'.length);
      if (foodId.length > 0) preferredFoodIds.add(foodId);
    }
  }

  const rows = await db
    .select({
      id: s.foods.id,
      name: s.foods.name,
      foodGroup: s.foods.foodGroup,
      per100g: s.foods.per100g,
      allergenTags: s.foods.allergenTags,
      allowedSlots: s.foods.allowedSlots,
      maxUnits: s.foods.maxUnits,
    })
    .from(s.foods)
    .where(and(...conditions));

  const units = await unitsForFoods(
    db,
    rows.map((r) => r.id),
  );

  // Slot-aware: `food_rankings` is keyed (foodId, slot, goal) precisely
  // because a food can rank differently at breakfast vs. dinner — carry
  // that dimension through instead of collapsing it with Math.max
  // (ADR-0015 D6's bundled bug fix; `pickCandidate` already receives `slot`
  // and can now actually use it via `effectiveRank`).
  const rankBySlotByFood = new Map<string, Partial<Record<MealSlot, number>>>();
  if (opts?.goalPreset) {
    const rankings = await db
      .select({
        foodId: s.foodRankings.foodId,
        slot: s.foodRankings.slot,
        score: s.foodRankings.score,
      })
      .from(s.foodRankings)
      .where(eq(s.foodRankings.goal, opts.goalPreset));
    for (const row of rankings) {
      const bySlot = rankBySlotByFood.get(row.foodId) ?? {};
      bySlot[row.slot] = row.score;
      rankBySlotByFood.set(row.foodId, bySlot);
    }
  }

  const recentFoodIds = new Set<string>();
  if (opts?.clientId) {
    const lookback = opts.varietyLookback ?? 3;
    const recent = await db
      .select({ id: s.mealPlans.id })
      .from(s.mealPlans)
      .where(
        and(
          eq(s.mealPlans.clientId, opts.clientId),
          inArray(s.mealPlans.status, ['PUBLISHED', 'SUPERSEDED']),
        ),
      )
      .orderBy(desc(s.mealPlans.version))
      .limit(lookback);
    if (recent.length > 0) {
      const used = await db
        .select({ foodId: s.mealPlanItems.foodId })
        .from(s.mealPlanItems)
        .where(
          and(
            inArray(
              s.mealPlanItems.planId,
              recent.map((p) => p.id),
            ),
            eq(s.mealPlanItems.day, 1),
          ),
        );
      for (const row of used) recentFoodIds.add(row.foodId);
    }
  }

  // A coach/client preference boosts a food's odds of being picked when it's
  // otherwise eligible — it never bypasses an allergen or hard exclusion,
  // since the SQL conditions above already ran before any row reaches here.
  const PREFERRED_RANK_BOOST = 1.5;

  return rows.map((r) => {
    const slotRanks = rankBySlotByFood.get(r.id);
    const learnedMax = slotRanks ? Math.max(...Object.values(slotRanks)) : undefined;
    const oliveBoost = r.name === 'Olive oil' ? 3 : 1;
    // Order of operations, deliberate: hard filters (SQL, above) → slot-aware
    // base rank → preference boost → variety penalty.
    const scoreFor = (base: number): number => {
      let score = Math.max(base, oliveBoost);
      if (preferredFoodIds.has(r.id)) score *= PREFERRED_RANK_BOOST;
      if (recentFoodIds.has(r.id)) score *= 0.55;
      return score;
    };

    const rankBySlot = slotRanks
      ? (Object.fromEntries(
          (Object.entries(slotRanks) as [MealSlot, number][]).map(([slot, score]) => [
            slot,
            scoreFor(score),
          ]),
        ) as Partial<Record<MealSlot, number>>)
      : undefined;

    return {
      id: r.id,
      name: r.name,
      foodGroup: r.foodGroup as FoodGroup,
      per100g: r.per100g,
      allergenTags: r.allergenTags,
      allowedSlots: r.allowedSlots as MealSlot[],
      servingUnits: units.get(r.id) ?? [],
      rankScore: scoreFor(learnedMax ?? 1),
      ...(rankBySlot ? { rankBySlot } : {}),
      ...(r.maxUnits !== null ? { maxUnits: r.maxUnits } : {}),
    };
  });
};

const FOOD_GROUPS: Readonly<Record<FoodGroup, FoodGroup>> = {
  protein: 'protein',
  staple: 'staple',
  vegetable: 'vegetable',
  fruit: 'fruit',
  dairy: 'dairy',
  fat: 'fat',
  snack: 'snack',
  beverage: 'beverage',
};

export const foodGroupOf = (stored: string): FoodGroup => {
  const group = Object.values(FOOD_GROUPS).find((g) => g === stored);
  if (group === undefined) throw new Error(`unknown food group: ${stored}`);
  return group;
};

export const foodsById = async (db: DbOrTx, ids: readonly string[]) => {
  if (ids.length === 0) {
    return new Map<
      string,
      {
        allergenTags: string[];
        per100g: s.Per100g;
        name: string;
        dietaryFlags: s.DietaryFlags;
        maxUnits: number | null;
        foodGroup: string;
      }
    >();
  }
  const rows = await db
    .select({
      id: s.foods.id,
      name: s.foods.name,
      allergenTags: s.foods.allergenTags,
      per100g: s.foods.per100g,
      dietaryFlags: s.foods.dietaryFlags,
      maxUnits: s.foods.maxUnits,
      foodGroup: s.foods.foodGroup,
    })
    .from(s.foods)
    .where(inArray(s.foods.id, [...ids]));
  return new Map(rows.map(({ id, ...food }) => [id, food]));
};
