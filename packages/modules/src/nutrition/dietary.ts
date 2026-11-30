import { and, eq, inArray } from 'drizzle-orm';
import { assertNoRestrictedFoods, type RestrictionType } from '@gymos/core/nutrition';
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

export type PutProfileResult = {
  profile: DietaryProfile;
  planFlagged: boolean;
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
  db: Db,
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
 * blocks the plan (NEEDS_REVIEW) and raises a HIGH-priority notification.
 */
export const putProfile = async (
  db: Db,
  principal: { userId: string; outletId: string },
  clientId: string,
  restrictions: RestrictionInput[],
): Promise<PutProfileResult> => {
  const profile = await db.transaction(async (tx) => {
    // Locks the client's row, as publishPlan does: a profile write and a publish for one client
    // run one after the other. NO KEY UPDATE, because two of these exclude each other while a
    // foreign-key insert pointing at the client doesn't wait on it.
    await tx
      .select({ id: s.clients.id })
      .from(s.clients)
      .where(eq(s.clients.id, clientId))
      .for('no key update');
    return writeDietaryProfileTx(tx, principal, clientId, restrictions);
  });

  // Immediate re-validation of the published plan against the NEW restrictions.
  let planFlagged = false;
  const [published] = await db
    .select({ id: s.mealPlans.id })
    .from(s.mealPlans)
    .where(and(eq(s.mealPlans.clientId, clientId), eq(s.mealPlans.status, 'PUBLISHED')))
    .limit(1);

  if (published) {
    const items = await db
      .select({ foodId: s.mealPlanItems.foodId })
      .from(s.mealPlanItems)
      .where(eq(s.mealPlanItems.planId, published.id));
    const foodIds = [...new Set(items.map((i) => i.foodId))];
    const foodRows =
      foodIds.length > 0
        ? await db
            .select({ id: s.foods.id, allergenTags: s.foods.allergenTags })
            .from(s.foods)
            .where(inArray(s.foods.id, foodIds))
        : [];
    const check = assertNoRestrictedFoods(
      items,
      new Map(foodRows.map((f) => [f.id, { allergenTags: f.allergenTags }])),
      restrictedAllergenCodes(restrictions),
    );
    if (!check.ok) {
      planFlagged = await flagPlanForReview(db, {
        planId: published.id,
        clientId,
        recipientUserId: principal.userId,
        violation: check.error,
      });
    }
  }

  return {
    profile,
    planFlagged,
  };
};
