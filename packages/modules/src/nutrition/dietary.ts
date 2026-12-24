import { and, asc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { err, ok, type Result } from '@gymos/core';
import {
  assertNoRestrictedFoods,
  isAllergenCode,
  isReligiousCode,
  type ReligiousCode,
  type RestrictionType,
} from '@gymos/core/nutrition';
import { schema as s, type Db, type DbOrTx } from '@gymos/db';
import { notify } from '../notifications';
import { writeAudit } from '../shared/audit';

export type RestrictionInput = {
  type: RestrictionType;
  code: string;
  note?: string | null | undefined;
};

export type DietaryProfile = {
  id: string;
  version: number;
  restrictions: { type: RestrictionInput['type']; code: string; note: string | null }[];
};

type RestrictionKey = Pick<RestrictionInput, 'type' | 'code'>;

const codeAfter = (prefix: string, code: string): string | null =>
  code.startsWith(prefix) ? code.slice(prefix.length) : null;

export const isKnownRestriction = ({ type, code }: RestrictionKey): boolean => {
  switch (type) {
    case 'ALLERGY_SEVERE':
    case 'ALLERGY_MILD':
    case 'INTOLERANCE':
      return isAllergenCode(codeAfter('allergen:', code) ?? '');
    case 'RELIGIOUS':
      return isReligiousCode(codeAfter('religious:', code) ?? '');
    case 'DISLIKE':
      return z.uuid().safeParse(codeAfter('dislike:', code)).success;
    case 'PREFERRED':
      return z.uuid().safeParse(codeAfter('preferred:', code)).success;
    case 'ETHICAL':
    case 'MEDICAL':
      return true;
  }
};

export const newUnknownRestrictions = (
  restrictions: readonly RestrictionKey[],
  stored: readonly RestrictionKey[],
): { index: number; code: string }[] =>
  restrictions.flatMap((r, index) =>
    isKnownRestriction(r) || stored.some((old) => old.type === r.type && old.code === r.code)
      ? []
      : [{ index, code: r.code }],
  );

export const getActiveProfile = async (
  db: DbOrTx,
  clientId: string,
): Promise<DietaryProfile | null> => {
  const [profile] = await db
    .select()
    .from(s.clientDietaryProfiles)
    .where(
      and(
        eq(s.clientDietaryProfiles.clientId, clientId),
        eq(s.clientDietaryProfiles.isActive, true),
      ),
    )
    .limit(1);
  if (!profile) return null;
  const restrictions = await db
    .select({
      type: s.dietaryRestrictions.type,
      code: s.dietaryRestrictions.code,
      note: s.dietaryRestrictions.note,
    })
    .from(s.dietaryRestrictions)
    .where(eq(s.dietaryRestrictions.profileId, profile.id));
  return { id: profile.id, version: profile.version, restrictions };
};

/** Allergen codes (stripped of the `allergen:` prefix) that must hard-filter foods. */
export const restrictedAllergenCodes = (
  restrictions: readonly { type: string; code: string }[],
): string[] =>
  restrictions
    .filter(
      (r) =>
        (r.type === 'ALLERGY_SEVERE' || r.type === 'ALLERGY_MILD' || r.type === 'INTOLERANCE') &&
        r.code.startsWith('allergen:'),
    )
    .map((r) => r.code.slice('allergen:'.length));

/** An item whose food carries an allergen of the restrictions it is checked against. */
export type RestrictionConflict = {
  itemId: string;
  foodId: string;
  foodName: string;
  day: number;
  mealIndex: number;
  allergen: string;
};

/**
 * The items whose food carries one of `allergenCodes`, through the post-solve check generation
 * uses, item by item so every conflicting item is named.
 */
export const restrictionConflicts = (
  items: readonly {
    id: string;
    foodId: string;
    foodName: string;
    day: number;
    mealIndex: number;
  }[],
  foods: Parameters<typeof assertNoRestrictedFoods>[1],
  allergenCodes: readonly string[],
): RestrictionConflict[] =>
  items.flatMap((item) => {
    const check = assertNoRestrictedFoods([item], foods, allergenCodes);
    if (check.ok) return [];
    const { id: itemId, foodId, foodName, day, mealIndex } = item;
    return [{ itemId, foodId, foodName, day, mealIndex, allergen: check.error.allergen }];
  });

const FOOD_RULES: readonly {
  rule: ReligiousCode;
  broken: (flags: Partial<s.DietaryFlags>) => boolean;
}[] = [
  { rule: 'halal', broken: (f) => f.halalStatus !== 'HALAL' },
  { rule: 'vegetarian', broken: (f) => f.vegetarian !== true },
  { rule: 'vegan', broken: (f) => f.vegan !== true },
  { rule: 'no_beef', broken: (f) => f.containsBeef === true },
  { rule: 'no_pork', broken: (f) => f.containsPork === true },
  { rule: 'no_alcohol', broken: (f) => f.containsAlcohol === true },
];

export const brokenFoodRule = (
  food: { dietaryFlags: Partial<s.DietaryFlags> },
  restrictions: readonly { code: string }[],
): ReligiousCode | null => {
  const codes = new Set(restrictions.map((r) => r.code));
  return (
    FOOD_RULES.find(
      ({ rule, broken }) => codes.has(`religious:${rule}`) && broken(food.dietaryFlags),
    )?.rule ?? null
  );
};

export type FoodRuleConflict = Omit<RestrictionConflict, 'allergen'> & { rule: ReligiousCode };

export const foodRuleConflicts = (
  items: Parameters<typeof restrictionConflicts>[0],
  foods: ReadonlyMap<string, { dietaryFlags: Partial<s.DietaryFlags> }>,
  restrictions: readonly { code: string }[],
): FoodRuleConflict[] =>
  items.flatMap(({ id: itemId, foodId, foodName, day, mealIndex }) => {
    const food = foods.get(foodId);
    if (food === undefined) throw new Error(`plan item ${itemId}: food ${foodId} not found`);
    const rule = brokenFoodRule(food, restrictions);
    return rule === null ? [] : [{ itemId, foodId, foodName, day, mealIndex, rule }];
  });

export type PutProfileResult = {
  profile: DietaryProfile;
  planFlagged: boolean;
};

export type PutProfileError =
  | { code: 'DIETARY_PROFILE_CHANGED' }
  | { code: 'UNKNOWN_RESTRICTIONS'; unknown: { index: number; code: string }[] };

export type DietaryPreview = {
  /** Whether saving these restrictions moves `plan` to NEEDS_REVIEW (the save's `planFlagged`). */
  planFlagged: boolean;
  /** The client's PUBLISHED plan, the only one a save re-checks; null without one. */
  plan: { id: string; version: number } | null;
  /** The live plan's items whose food carries an allergen of the restrictions. */
  conflicts: RestrictionConflict[];
  /** The live plan's items whose food breaks a food rule, each with the first rule it breaks. */
  ruleConflicts: FoodRuleConflict[];
};

/**
 * The re-check `putProfile` runs on the client's PUBLISHED plan, for `restrictions`, as a read.
 * `putProfile` calls it after its write, so a preview and a save of one body agree.
 * Its two reads aren't one snapshot, so a concurrent publish can make the answer stale; acceptable
 * for a read-only preview.
 */
export const previewProfile = async (
  db: DbOrTx,
  clientId: string,
  restrictions: readonly { type: string; code: string }[],
): Promise<DietaryPreview> => {
  const [plan] = await db
    .select({ id: s.mealPlans.id, version: s.mealPlans.version })
    .from(s.mealPlans)
    .where(and(eq(s.mealPlans.clientId, clientId), eq(s.mealPlans.status, 'PUBLISHED')))
    .limit(1);
  if (!plan) return { planFlagged: false, plan: null, conflicts: [], ruleConflicts: [] };
  // Inner join: meal_plan_items.food_id is NOT NULL with a foreign key, so no item lacks its food.
  const items = await db
    .select({
      id: s.mealPlanItems.id,
      foodId: s.mealPlanItems.foodId,
      foodName: s.foods.name,
      allergenTags: s.foods.allergenTags,
      dietaryFlags: s.foods.dietaryFlags,
      day: s.mealPlanItems.day,
      mealIndex: s.mealPlanItems.mealIndex,
    })
    .from(s.mealPlanItems)
    .innerJoin(s.foods, eq(s.foods.id, s.mealPlanItems.foodId))
    .where(eq(s.mealPlanItems.planId, plan.id))
    .orderBy(
      asc(s.mealPlanItems.day),
      asc(s.mealPlanItems.mealIndex),
      asc(s.mealPlanItems.position),
    );
  const foods = new Map(
    items.map(({ foodId, allergenTags, dietaryFlags }) => [foodId, { allergenTags, dietaryFlags }]),
  );
  const conflicts = restrictionConflicts(items, foods, restrictedAllergenCodes(restrictions));
  const ruleConflicts = foodRuleConflicts(items, foods, restrictions);
  return {
    planFlagged: conflicts.length > 0 || ruleConflicts.length > 0,
    plan,
    conflicts,
    ruleConflicts,
  };
};

/**
 * Insert a new active dietary profile (and deactivate the previous one).
 * Callers that need plan re-validation should use `putProfile`.
 */
export const writeDietaryProfileTx = async (
  tx: DbOrTx,
  principal: { userId: string; outletId: string },
  clientId: string,
  restrictions: RestrictionInput[],
): Promise<DietaryProfile> => {
  const previous = await getActiveProfile(tx, clientId);
  if (previous) {
    await tx
      .update(s.clientDietaryProfiles)
      .set({ isActive: false })
      .where(eq(s.clientDietaryProfiles.id, previous.id));
  }
  const [created] = await tx
    .insert(s.clientDietaryProfiles)
    .values({
      clientId,
      outletId: principal.outletId,
      version: (previous?.version ?? 0) + 1,
      isActive: true,
      createdBy: principal.userId,
    })
    .returning();
  if (!created) throw new Error('profile insert failed');
  if (restrictions.length > 0) {
    await tx.insert(s.dietaryRestrictions).values(
      restrictions.map((r) => ({
        profileId: created.id,
        type: r.type,
        code: r.code,
        note: r.note ?? null,
      })),
    );
  }
  await writeAudit(tx, {
    actorUserId: principal.userId,
    actorRole: 'COACH',
    action: 'dietary.update',
    resourceType: 'client_dietary_profile',
    resourceId: created.id,
    before: { codes: previous?.restrictions.map((r) => r.code) ?? [] },
    after: { codes: restrictions.map((r) => r.code) },
  });
  return {
    id: created.id,
    version: created.version,
    restrictions: restrictions.map((r) => ({ type: r.type, code: r.code, note: r.note ?? null })),
  };
};

/**
 * Moves a plan to NEEDS_REVIEW and raises the HIGH notification, only while it is still PUBLISHED.
 * Returns whether it changed; a plan a newer publish has superseded since keeps its status.
 */
export const flagPlanForReview = async (
  db: DbOrTx,
  input: { planId: string; clientId: string; recipientUserId: string; violation: unknown },
): Promise<boolean> => {
  const changed = await db
    .update(s.mealPlans)
    .set({ status: 'NEEDS_REVIEW' })
    .where(and(eq(s.mealPlans.id, input.planId), eq(s.mealPlans.status, 'PUBLISHED')))
    .returning({ id: s.mealPlans.id });
  if (changed.length === 0) return false;
  await notify(db, {
    recipientUserId: input.recipientUserId,
    type: 'PLAN_NEEDS_REVIEW',
    priority: 'HIGH',
    payload: { clientId: input.clientId, planId: input.planId, violation: input.violation },
    deepLink: `/clients/${input.clientId}/plan`,
  });
  return true;
};

/**
 * Safety-critical write path (spec FR-M4, coach-authored in the pilot):
 * new version → immediate re-validation of the PUBLISHED plan → violation
 * blocks the plan (NEEDS_REVIEW) and raises a HIGH-priority notification,
 * all in one transaction.
 */
export const putProfile = async (
  db: Db,
  principal: { userId: string; outletId: string },
  clientId: string,
  restrictions: RestrictionInput[],
  madeFromVersion?: number,
): Promise<Result<PutProfileResult, PutProfileError>> =>
  db.transaction(async (tx) => {
    // Locks the client's row, as publishPlan does: a profile write and a publish for one client
    // run one after the other. NO KEY UPDATE, because two of these exclude each other while a
    // foreign-key insert pointing at the client doesn't wait on it.
    await tx
      .select({ id: s.clients.id })
      .from(s.clients)
      .where(eq(s.clients.id, clientId))
      .for('no key update');
    const current = await getActiveProfile(tx, clientId);
    if (madeFromVersion !== undefined && (current?.version ?? 0) !== madeFromVersion) {
      return err({ code: 'DIETARY_PROFILE_CHANGED' });
    }
    const unknown = newUnknownRestrictions(restrictions, current?.restrictions ?? []);
    if (unknown.length > 0) return err({ code: 'UNKNOWN_RESTRICTIONS', unknown });
    const profile = await writeDietaryProfileTx(tx, principal, clientId, restrictions);

    // Re-validates the published plan against the NEW restrictions.
    const { plan, conflicts, ruleConflicts } = await previewProfile(tx, clientId, restrictions);
    const [allergen] = conflicts;
    const [rule] = ruleConflicts;
    const violation =
      allergen !== undefined
        ? {
            code: 'RESTRICTED_FOOD_PRESENT',
            foodId: allergen.foodId,
            allergen: allergen.allergen,
          }
        : rule !== undefined
          ? { code: 'FOOD_RULE_BROKEN', foodId: rule.foodId, rule: rule.rule }
          : null;
    const planFlagged =
      plan !== null &&
      violation !== null &&
      (await flagPlanForReview(tx, {
        planId: plan.id,
        clientId,
        recipientUserId: principal.userId,
        violation,
      }));

    return ok({
      profile,
      planFlagged,
    });
  });
