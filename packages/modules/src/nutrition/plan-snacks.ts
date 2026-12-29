import { isDeepStrictEqual } from 'node:util';
import { eq } from 'drizzle-orm';
import { DateTime } from 'luxon';
import { type AiConfig } from '@gymos/ai';
import { err, ok, type Result } from '@gymos/core';
import {
  MEAL_TEMPLATES,
  mealTargets,
  withinBand,
  type MacroTargets,
  type Tolerances,
} from '@gymos/core/nutrition';
import { nowIso, schema as s, type Db, type DbOrTx, type MarkSaved } from '@gymos/db';
import { writeAudit } from '../shared/audit';
import { type TenantManifest } from '../tenancy';
import { getActiveProfile } from './dietary';
import { makeMeal, type MakeMealError } from './make-meal';
import { isPlanEditable, lockPlan, optionRefitter } from './plan-ops';
import { sameShownPlan, type ShownPortion } from './plan-shown';
import { getPlanWithItems } from './plans';
import { safetyGateReasons } from './safety-gate';

type MealCount = 3 | 4 | 5;
type PlanWithItems = NonNullable<Awaited<ReturnType<typeof getPlanWithItems>>>;
type NewItem = Omit<typeof s.mealPlanItems.$inferInsert, 'planId'>;
type OptionRef = { mealIndex: number; option: number };

type ChangeSnackError =
  | { code: 'PLAN_NOT_FOUND' }
  | { code: 'PLAN_NOT_EDITABLE'; status: string }
  | { code: 'PLAN_CHANGED' }
  | { code: 'MEAL_COUNT_UNKNOWN' };

export type AddSnackError =
  | ChangeSnackError
  | { code: 'SNACK_LIMIT' }
  | { code: 'BLOCKED_REQUIRES_OVERRIDE'; reasons: string[] }
  | { code: 'FOOD_RULES_CHANGED' }
  | Extract<MakeMealError, { code: 'ALLERGEN_POSTCHECK_FAILED' }>;

export type RemoveSnackError = ChangeSnackError | { code: 'SNACK_NOT_FOUND' };

export type SnackRemoved = PlanWithItems & { notResized: OptionRef[] };
export type SnackAdded = SnackRemoved & { snack: { mealIndex: number; empty: boolean } };

type SnackInput = {
  mealCount: MealCount;
  shown: readonly ShownPortion[];
  markSaved?: MarkSaved | undefined;
};

const ONE_MORE = { 3: 4, 4: 5 } as const;
const ONE_LESS = { 4: 3, 5: 4 } as const;

const planToChange = async (
  db: Db,
  planId: string,
  { mealCount, shown }: SnackInput,
): Promise<Result<PlanWithItems, ChangeSnackError>> => {
  const existing = await getPlanWithItems(db, planId);
  if (!existing) return err({ code: 'PLAN_NOT_FOUND' });
  const { plan, items } = existing;
  if (!isPlanEditable(plan.status)) return err({ code: 'PLAN_NOT_EDITABLE', status: plan.status });
  if (plan.mealCount === null) return err({ code: 'MEAL_COUNT_UNKNOWN' });
  if (plan.mealCount !== mealCount || !sameShownPlan(shown, items)) {
    return err({ code: 'PLAN_CHANGED' });
  }
  return ok(existing);
};

const movedMeals = (from: MealCount, to: MealCount, removed?: number): Map<number, number> => {
  const moved = new Map<number, number>();
  const taken = new Set<number>();
  for (const [was, { slot }] of MEAL_TEMPLATES[from].entries()) {
    if (was === removed) continue;
    const now = MEAL_TEMPLATES[to].findIndex((meal, i) => meal.slot === slot && !taken.has(i));
    if (now === -1) throw new Error(`no place for the ${slot} in ${to} meals`);
    taken.add(now);
    moved.set(was, now);
  }
  return moved;
};

const itemsInPattern = (
  items: PlanWithItems['items'],
  from: MealCount,
  to: MealCount,
  moved: ReadonlyMap<number, number>,
): NewItem[] =>
  items.map((item) => ({
    day: item.day,
    mealIndex: moved.get(item.mealIndex) ?? item.mealIndex + to - from,
    mealSlot: item.mealSlot,
    mealName: item.mealName,
    foodId: item.foodId,
    portionGrams: item.portionGrams,
    macros: item.macros,
    macrosSource: item.macrosSource,
    prepNotes: item.prepNotes,
    position: item.position,
  }));

const optionTotals = (items: readonly NewItem[]) =>
  items.reduce(
    (sum, { macros }) => ({
      kcal: sum.kcal + macros.kcal,
      proteinG: sum.proteinG + macros.proteinG,
      fatG: sum.fatG + macros.fatG,
      carbsG: sum.carbsG + macros.carbsG,
    }),
    { kcal: 0, proteinG: 0, fatG: 0, carbsG: 0 },
  );

const resizeOptions = async (
  db: Db,
  items: readonly NewItem[],
  mealCount: MealCount,
  targets: MacroTargets,
  tolerances: Tolerances,
): Promise<{ items: NewItem[]; notResized: OptionRef[] }> => {
  const template = MEAL_TEMPLATES[mealCount];
  const goals = mealTargets(template, targets);
  const refit = await optionRefitter(db, [...new Set(items.map((i) => i.foodId))]);
  const resized = new Map<NewItem, NewItem>();
  const notResized: OptionRef[] = [];
  for (const [mealIndex, { slot }] of template.entries()) {
    const goal = goals[mealIndex];
    if (goal === undefined) throw new Error(`meal ${mealIndex} has no target`);
    const ofMeal = items.filter((i) => i.mealIndex === mealIndex);
    for (const option of new Set(ofMeal.map((i) => i.day))) {
      const held = ofMeal.filter((i) => i.day === option);
      if (withinBand(optionTotals(held), goal, tolerances)) continue;
      const fitted = held.some((i) => i.macrosSource === 'coach_override')
        ? null
        : refit(slot, held, goal, tolerances);
      if (!fitted?.ok) {
        notResized.push({ mealIndex, option });
        continue;
      }
      for (const { foodId, portionGrams, macros } of fitted.value.items) {
        const item = held.find((i) => i.foodId === foodId);
        if (item === undefined) throw new Error(`food ${foodId} is not in the option`);
        resized.set(item, { ...item, portionGrams, macros });
      }
    }
  }
  return { items: items.map((i) => resized.get(i) ?? i), notResized };
};

const lockUnchanged = async (
  tx: DbOrTx,
  { plan, items }: PlanWithItems,
): Promise<ChangeSnackError | null> => {
  await lockPlan(tx, plan.id);
  const now = await getPlanWithItems(tx, plan.id);
  if (!now) return { code: 'PLAN_NOT_FOUND' };
  if (!isPlanEditable(now.plan.status)) {
    return { code: 'PLAN_NOT_EDITABLE', status: now.plan.status };
  }
  return now.plan.generationId === plan.generationId &&
    now.plan.mealCount === plan.mealCount &&
    isDeepStrictEqual(now.items, items)
    ? null
    : { code: 'PLAN_CHANGED' };
};

const writeMeals = async (
  tx: DbOrTx,
  principal: { userId: string; coachId: string },
  { plan }: PlanWithItems,
  change: {
    op: 'add_snack' | 'remove_snack';
    mealCount: MealCount;
    items: readonly NewItem[];
    before?: Record<string, unknown>;
    after?: Record<string, unknown>;
    markSaved: MarkSaved | undefined;
  },
): Promise<PlanWithItems> => {
  const { op, mealCount, items } = change;
  await tx.delete(s.mealPlanItems).where(eq(s.mealPlanItems.planId, plan.id));
  if (items.length > 0) {
    await tx.insert(s.mealPlanItems).values(items.map((item) => ({ ...item, planId: plan.id })));
  }
  await tx.update(s.mealPlans).set({ mealCount }).where(eq(s.mealPlans.id, plan.id));
  await tx.insert(s.aiFeedbackEvents).values({
    planId: plan.id,
    coachId: principal.coachId,
    generationId: plan.generationId,
    kind: 'EDIT',
    payload: { op },
  });
  await writeAudit(tx, {
    actorUserId: principal.userId,
    actorRole: 'COACH',
    action: `plan.${op}`,
    resourceType: 'meal_plan',
    resourceId: plan.id,
    before: { mealCount: plan.mealCount, ...change.before },
    after: { mealCount, ...change.after },
  });
  const updated = await getPlanWithItems(tx, plan.id);
  if (!updated) throw new Error(`${op}: plan ${plan.id} missing after write`);
  await change.markSaved?.(tx);
  return updated;
};

export const addSnack = async (
  db: Db,
  principal: { userId: string; coachId: string },
  manifest: TenantManifest,
  planId: string,
  input: SnackInput & { ai: AiConfig; override?: { reason: string } },
): Promise<Result<SnackAdded, AddSnackError>> => {
  const found = await planToChange(db, planId, input);
  if (!found.ok) return found;
  const existing = found.value;
  const { plan } = existing;
  const from = input.mealCount;
  if (from === 5) return err({ code: 'SNACK_LIMIT' });
  const to = ONE_MORE[from];

  const [[client], profile] = await Promise.all([
    db.select().from(s.clients).where(eq(s.clients.id, plan.clientId)),
    getActiveProfile(db, plan.clientId),
  ]);
  if (!client) throw new Error(`addSnack: plan ${planId} has no client`);
  const restrictions = profile?.restrictions ?? [];
  const missingReason = (
    ...person: Parameters<typeof safetyGateReasons>
  ): Extract<AddSnackError, { code: 'BLOCKED_REQUIRES_OVERRIDE' }> | null => {
    const reasons = safetyGateReasons(...person);
    return reasons.length > 0 && input.override === undefined
      ? { code: 'BLOCKED_REQUIRES_OVERRIDE', reasons }
      : null;
  };
  const blocked = missingReason(client, restrictions);
  if (blocked) return err(blocked);

  const moved = movedMeals(from, to);
  const places = new Set(moved.values());
  const mealIndex = MEAL_TEMPLATES[to].findIndex((_, i) => !places.has(i));
  const made = await makeMeal(db, principal, manifest, input.ai, {
    clientId: plan.clientId,
    restrictions,
    targets: plan.targets,
    mealCount: to,
    mealIndex,
    option: 1,
    usedElsewhere: new Set(existing.items.filter((i) => i.day === 1).map((i) => i.foodId)),
    seed: `${plan.generationId ?? planId}:snack:${mealIndex}:${DateTime.utc().toMillis()}`,
  });
  if (!made.ok && made.error.code === 'ALLERGEN_POSTCHECK_FAILED') return err(made.error);
  const snackItems: NewItem[] = made.ok
    ? made.value.items.map(({ foodId, portionGrams, macros }, position) => ({
        day: 1,
        mealIndex,
        mealSlot: made.value.slot,
        mealName: made.value.mealName,
        foodId,
        portionGrams,
        macros,
        position,
      }))
    : [];
  const { items, notResized } = await resizeOptions(
    db,
    itemsInPattern(existing.items, from, to, moved),
    to,
    plan.targets,
    manifest.aiConfig,
  );

  return db.transaction(async (tx): Promise<Result<SnackAdded, AddSnackError>> => {
    const refusal = await lockUnchanged(tx, existing);
    if (refusal) return err(refusal);
    const [clientNow] = await tx.select().from(s.clients).where(eq(s.clients.id, plan.clientId));
    if (!clientNow) throw new Error(`addSnack: client ${plan.clientId} is gone`);
    const profileNow = await getActiveProfile(tx, plan.clientId);
    const blockedNow = missingReason(clientNow, profileNow?.restrictions ?? []);
    if (blockedNow) return err(blockedNow);
    if (profileNow?.id !== profile?.id) return err({ code: 'FOOD_RULES_CHANGED' });
    const updated = await writeMeals(tx, principal, existing, {
      op: 'add_snack',
      mealCount: to,
      items: [...items, ...snackItems],
      after: {
        mealIndex,
        ...(input.override
          ? {
              override: {
                byUserId: principal.userId,
                reason: input.override.reason,
                at: nowIso(),
              },
            }
          : {}),
      },
      markSaved: input.markSaved,
    });
    return ok({ ...updated, snack: { mealIndex, empty: snackItems.length === 0 }, notResized });
  });
};

export const removeSnack = async (
  db: Db,
  principal: { userId: string; coachId: string },
  manifest: TenantManifest,
  planId: string,
  input: SnackInput & { mealIndex: number },
): Promise<Result<SnackRemoved, RemoveSnackError>> => {
  const found = await planToChange(db, planId, input);
  if (!found.ok) return found;
  const existing = found.value;
  const { mealCount: from, mealIndex } = input;
  if (from === 3 || MEAL_TEMPLATES[from][mealIndex]?.slot !== 'snack') {
    return err({ code: 'SNACK_NOT_FOUND' });
  }
  const to = ONE_LESS[from];
  const kept = existing.items.filter((i) => i.mealIndex !== mealIndex);
  const { items, notResized } = await resizeOptions(
    db,
    itemsInPattern(kept, from, to, movedMeals(from, to, mealIndex)),
    to,
    existing.plan.targets,
    manifest.aiConfig,
  );

  return db.transaction(async (tx): Promise<Result<SnackRemoved, RemoveSnackError>> => {
    const refusal = await lockUnchanged(tx, existing);
    if (refusal) return err(refusal);
    const updated = await writeMeals(tx, principal, existing, {
      op: 'remove_snack',
      mealCount: to,
      items,
      before: { mealIndex },
      markSaved: input.markSaved,
    });
    return ok({ ...updated, notResized });
  });
};
