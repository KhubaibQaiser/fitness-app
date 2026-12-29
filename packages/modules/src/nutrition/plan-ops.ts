import { isDeepStrictEqual } from 'node:util';
import { and, eq, sql } from 'drizzle-orm';
import {
  assertNoRestrictedFoods,
  MEAL_TEMPLATES,
  mealTargets,
  portionMacros,
  refitMeal,
  type MacroTargets,
  type MealSlot,
  type RefitError,
  type ReligiousCode,
  type Tolerances,
} from '@gymos/core/nutrition';
import { schema as s, type Db, type DbOrTx, type MarkSaved } from '@gymos/db';
import {
  brokenFoodRule,
  getActiveProfile,
  restrictedAllergenCodes,
  type DietaryProfile,
} from './dietary';
import { foodGroupOf, foodsById, unitsForFoods } from './foods';
import { sameShownOption, sameShownPlan, type ShownFood, type ShownPortion } from './plan-shown';
import { portionForKcal, portionUnitOf } from './portion-units';

/** The most options a new one can make; an older plan can hold up to seven (ADR-0018, Plan 5.4). */
export const MAX_OPTIONS = 3;

export type PlanOp =
  | { op: 'set-portion'; itemId: string; portionGrams: number }
  | { op: 'swap'; itemId: string; foodId: string }
  | { op: 'remove'; itemId: string }
  | {
      op: 'add';
      day: number;
      mealIndex: number;
      mealSlot: 'breakfast' | 'lunch' | 'dinner' | 'snack';
      foodId: string;
      portionGrams?: number | undefined;
      kcal?: number | undefined;
      shown?: readonly ShownFood[] | undefined;
    }
  | {
      op: 'override-macros';
      itemId: string;
      macros: { kcal: number; proteinG: number; fatG: number; carbsG: number };
      reason?: string | undefined;
    }
  | { op: 'apply-day-to-week'; day: number }
  | { op: 'set-title'; title: string }
  /** The solver fills the new option through the regenerate-meal path; it must be the only op. */
  | { op: 'add-option'; mealIndex: number; override?: { reason: string } | undefined }
  | {
      op: 'remove-option';
      mealIndex: number;
      option: number;
      shown?: readonly ShownFood[] | undefined;
    }
  | {
      op: 'fit-amounts';
      mealIndex: number;
      option: number;
      shown?: readonly ShownFood[] | undefined;
    };

export type CheckableOp = Extract<
  PlanOp,
  { op: 'set-portion' | 'swap' | 'remove' | 'add' | 'remove-option' }
>;

export const isCheckableOp = (op: PlanOp): op is CheckableOp =>
  op.op === 'set-portion' ||
  op.op === 'swap' ||
  op.op === 'remove' ||
  op.op === 'add' ||
  op.op === 'remove-option';

export type PlanItemRow = typeof s.mealPlanItems.$inferSelect & { foodName?: string };

export class PatchFoodMissing extends Error {
  constructor(readonly foodId: string) {
    super(`food not found: ${foodId}`);
  }
}

/** A refused option edit: the batch is rolled back and the route answers 422 with this code. */
export class PatchOptionRefused extends Error {
  constructor(
    readonly code: 'LAST_OPTION' | 'OPTION_NOT_FOUND' | 'OPTION_GAP' | 'OPTION_LIMIT',
    readonly mealIndex: number,
    readonly option: number,
  ) {
    super(`${code}: meal ${mealIndex}, option ${option}`);
  }
}

export class PatchFitRefused extends Error {
  constructor(readonly refusal: RefitError) {
    super(`the amounts can't be fitted: ${refusal.code}`);
  }
}

export class PatchAllergenConflict extends Error {
  constructor(
    readonly foodId: string,
    readonly allergen: string,
  ) {
    super(`food ${foodId} contains restricted allergen ${allergen}`);
  }
}

export class PlanChanged extends Error {
  constructor(planId: string) {
    super(`the meals of plan ${planId} changed`);
  }
}

export class PatchPlanNotEditable extends Error {
  constructor(readonly status: string) {
    super(`a ${status} plan can't be edited`);
  }
}

export const isPlanEditable = (status: string): boolean =>
  status === 'DRAFT' || status === 'NEEDS_REVIEW';

export const lockClient = async (tx: DbOrTx, clientId: string) => {
  await tx
    .select({ id: s.clients.id })
    .from(s.clients)
    .where(eq(s.clients.id, clientId))
    .for('no key update');
};

export const lockPlan = async (tx: DbOrTx, planId: string) => {
  const [owner] = await tx
    .select({ clientId: s.mealPlans.clientId })
    .from(s.mealPlans)
    .where(eq(s.mealPlans.id, planId));
  if (!owner) return null;
  // Locks the client's row, as putProfile does: publishes, edits and dietary profile writes for one
  // client run one after the other, so the checks and the writes that follow see one profile and
  // one set of versions. NO KEY UPDATE, because two of these exclude each other while a foreign-key
  // insert pointing at the client (a new plan version) doesn't wait on it.
  await lockClient(tx, owner.clientId);
  const [plan] = await tx
    .select({
      clientId: s.mealPlans.clientId,
      generationId: s.mealPlans.generationId,
      mealCount: s.mealPlans.mealCount,
      status: s.mealPlans.status,
      version: s.mealPlans.version,
    })
    .from(s.mealPlans)
    .where(eq(s.mealPlans.id, planId))
    .for('update');
  return plan ?? null;
};

type MealPattern = { generationId: string | null; mealCount: number | null };

export const samePattern = (before: MealPattern, locked: MealPattern): boolean =>
  before.generationId === locked.generationId &&
  (locked.mealCount === null || locked.mealCount === before.mealCount);

export class PatchFoodRuleConflict extends Error {
  constructor(
    readonly foodId: string,
    readonly rule: ReligiousCode,
  ) {
    super(`food ${foodId} breaks the client's ${rule} rule`);
  }
}

/** Pure: scale food macros to a portion, rounded as the engine rounds them (core `portionMacros`). */
export const gramsMacros = (per100g: s.Per100g, grams: number) => portionMacros(per100g, grams);

/** Pure: empty / whitespace → null; otherwise trim + cap. */
export const normalizePlanTitle = (title: string, maxLen = 50): string | null => {
  const trimmed = title.trim();
  if (trimmed.length === 0) return null;
  return trimmed.slice(0, maxLen);
};

/** Pure: clone source-option items onto the other options (1 to 3). */
export const clonesForApplyDayToWeek = (
  planId: string,
  sourceDay: number,
  source: readonly PlanItemRow[],
): (typeof s.mealPlanItems.$inferInsert)[] => {
  const clones: (typeof s.mealPlanItems.$inferInsert)[] = [];
  for (let day = 1; day <= MAX_OPTIONS; day += 1) {
    if (day === sourceDay) continue;
    for (const item of source) {
      clones.push({
        planId,
        day,
        mealIndex: item.mealIndex,
        mealSlot: item.mealSlot,
        mealName: item.mealName,
        foodId: item.foodId,
        portionGrams: item.portionGrams,
        macros: item.macros,
        macrosSource: item.macrosSource,
        prepNotes: item.prepNotes,
        position: item.position,
      });
    }
  }
  return clones;
};

type PlanPattern = { mealCount: 3 | 4 | 5 | null; targets: s.PlanTargets };

type ApplyCtx = {
  readonly tx: DbOrTx;
  readonly planId: string;
  readonly coachId: string;
  readonly generationId: string | null;
  readonly working: { items: PlanItemRow[] };
  readonly savedIds: ReadonlySet<string>;
  readonly lastRemoved: Map<number, number>;
  readonly restrictions: DietaryProfile['restrictions'];
  readonly pattern: PlanPattern;
  readonly tolerances: Tolerances | undefined;
};

/** A coach can't put into a plan by hand what generation would exclude (ADR-0001, rulings O16, O501). */
const assertFoodsAllowed = (
  ctx: ApplyCtx,
  items: readonly { foodId: string }[],
  foods: Awaited<ReturnType<typeof foodsById>>,
): void => {
  const check = assertNoRestrictedFoods(items, foods, restrictedAllergenCodes(ctx.restrictions));
  if (!check.ok) throw new PatchAllergenConflict(check.error.foodId, check.error.allergen);
  for (const { foodId } of items) {
    const food = foods.get(foodId);
    if (food === undefined) throw new PatchFoodMissing(foodId);
    const rule = brokenFoodRule(food, ctx.restrictions);
    if (rule !== null) throw new PatchFoodRuleConflict(foodId, rule);
  }
};

const requireItem = (ctx: ApplyCtx, itemId: string): PlanItemRow | null =>
  ctx.working.items.find((i) => i.id === itemId) ?? null;

const applyRemove = async (ctx: ApplyCtx, op: Extract<PlanOp, { op: 'remove' }>): Promise<void> => {
  const item = requireItem(ctx, op.itemId);
  if (!item) return;
  await ctx.tx.delete(s.mealPlanItems).where(eq(s.mealPlanItems.id, op.itemId));
  ctx.working.items = ctx.working.items.filter((i) => i.id !== op.itemId);
  ctx.lastRemoved.set(item.mealIndex, item.day);
};

const applySetPortion = async (
  ctx: ApplyCtx,
  op: Extract<PlanOp, { op: 'set-portion' }>,
): Promise<void> => {
  const item = requireItem(ctx, op.itemId);
  if (!item) return;
  const food = await foodsById(ctx.tx, [item.foodId]);
  const per100g = food.get(item.foodId)?.per100g;
  if (!per100g) return;
  const macros = gramsMacros(per100g, op.portionGrams);
  await ctx.tx
    .update(s.mealPlanItems)
    .set({
      portionGrams: op.portionGrams,
      macros,
      macrosSource: 'food_db',
    })
    .where(eq(s.mealPlanItems.id, op.itemId));
  item.portionGrams = op.portionGrams;
  item.macros = macros;
  item.macrosSource = 'food_db';
};

const gramsForKcal = async (
  ctx: ApplyCtx,
  foodId: string,
  food: { maxUnits: number | null; per100g: s.Per100g },
  kcal: number,
): Promise<number> => {
  const units = await unitsForFoods(ctx.tx, [foodId]);
  return portionForKcal(
    portionUnitOf(units.get(foodId)?.[0], food.maxUnits),
    food.per100g.kcal,
    kcal,
  );
};

const applySwap = async (ctx: ApplyCtx, op: Extract<PlanOp, { op: 'swap' }>): Promise<void> => {
  const item = requireItem(ctx, op.itemId);
  if (!item) return;
  const foods = await foodsById(ctx.tx, [op.foodId]);
  const food = foods.get(op.foodId);
  if (!food) throw new PatchFoodMissing(op.foodId);
  assertFoodsAllowed(ctx, [{ foodId: op.foodId }], foods);
  const portionGrams = await gramsForKcal(ctx, op.foodId, food, item.macros.kcal);
  const macros = gramsMacros(food.per100g, portionGrams);
  await ctx.tx
    .update(s.mealPlanItems)
    .set({ foodId: op.foodId, portionGrams, macros, macrosSource: 'food_db' })
    .where(eq(s.mealPlanItems.id, op.itemId));
  await ctx.tx.insert(s.aiFeedbackEvents).values({
    planId: ctx.planId,
    coachId: ctx.coachId,
    generationId: ctx.generationId,
    kind: 'SWAP',
    payload: { from: item.foodId, to: op.foodId, slot: item.mealSlot },
  });
  item.foodId = op.foodId;
  item.portionGrams = portionGrams;
  item.macros = macros;
  item.macrosSource = 'food_db';
};

const applyOverrideMacros = async (
  ctx: ApplyCtx,
  op: Extract<PlanOp, { op: 'override-macros' }>,
): Promise<void> => {
  const item = requireItem(ctx, op.itemId);
  if (!item) return;
  await ctx.tx
    .update(s.mealPlanItems)
    .set({ macros: op.macros, macrosSource: 'coach_override' })
    .where(eq(s.mealPlanItems.id, op.itemId));
  item.macros = op.macros;
  item.macrosSource = 'coach_override';
  await ctx.tx.insert(s.aiFeedbackEvents).values({
    planId: ctx.planId,
    coachId: ctx.coachId,
    generationId: ctx.generationId,
    kind: 'EDIT',
    payload: {
      op: 'override-macros',
      itemId: op.itemId,
      macros: op.macros,
      reason: op.reason ?? null,
    },
  });
};

const applyDayToWeek = async (
  ctx: ApplyCtx,
  op: Extract<PlanOp, { op: 'apply-day-to-week' }>,
): Promise<void> => {
  const source = ctx.working.items.filter((i) => i.day === op.day);
  // Fail closed on a forbidden item already in the plan (from before this check), not copy it.
  assertFoodsAllowed(
    ctx,
    source,
    await foodsById(ctx.tx, [...new Set(source.map((i) => i.foodId))]),
  );
  await ctx.tx
    .delete(s.mealPlanItems)
    .where(and(eq(s.mealPlanItems.planId, ctx.planId), sql`${s.mealPlanItems.day} <> ${op.day}`));
  for (const { mealIndex, day } of ctx.working.items) {
    if (day !== op.day) ctx.lastRemoved.set(mealIndex, day);
  }
  const clones = clonesForApplyDayToWeek(ctx.planId, op.day, source);
  const copied =
    clones.length > 0 ? await ctx.tx.insert(s.mealPlanItems).values(clones).returning() : [];
  ctx.working.items = [...source, ...copied];
};

const assertOptionShown = (
  ctx: ApplyCtx,
  mealIndex: number,
  option: number,
  shown: readonly ShownFood[] | undefined,
): void => {
  if (shown === undefined) return;
  const held = ctx.working.items.filter(
    (i) => i.mealIndex === mealIndex && i.day === option && ctx.savedIds.has(i.id),
  );
  if (!sameShownOption(shown, held)) throw new PlanChanged(ctx.planId);
};

const applyRemoveOption = async (
  ctx: ApplyCtx,
  op: Extract<PlanOp, { op: 'remove-option' }>,
): Promise<void> => {
  assertOptionShown(ctx, op.mealIndex, op.option, op.shown);
  const ofMeal = ctx.working.items.filter((i) => i.mealIndex === op.mealIndex);
  const options = [...new Set(ofMeal.map((i) => i.day))];
  if (!options.includes(op.option)) {
    throw new PatchOptionRefused('OPTION_NOT_FOUND', op.mealIndex, op.option);
  }
  const meal = and(
    eq(s.mealPlanItems.planId, ctx.planId),
    eq(s.mealPlanItems.mealIndex, op.mealIndex),
  );
  await ctx.tx.delete(s.mealPlanItems).where(and(meal, eq(s.mealPlanItems.day, op.option)));
  // Later options move up, so a meal's options stay 1..k.
  await ctx.tx
    .update(s.mealPlanItems)
    .set({ day: sql`${s.mealPlanItems.day} - 1` })
    .where(and(meal, sql`${s.mealPlanItems.day} > ${op.option}`));
  ctx.working.items = ctx.working.items
    .filter((i) => !(i.mealIndex === op.mealIndex && i.day === op.option))
    .map((i) => (i.mealIndex === op.mealIndex && i.day > op.option ? { ...i, day: i.day - 1 } : i));
  ctx.lastRemoved.set(op.mealIndex, op.option);
};

const assertMealsKeepAnOption = ({ lastRemoved, working }: ApplyCtx): void => {
  for (const [mealIndex, option] of lastRemoved) {
    if (!working.items.some((i) => i.mealIndex === mealIndex)) {
      throw new PatchOptionRefused('LAST_OPTION', mealIndex, option);
    }
  }
};

export const optionRefitter = async (db: DbOrTx, foodIds: readonly string[]) => {
  const [foods, units] = await Promise.all([foodsById(db, foodIds), unitsForFoods(db, foodIds)]);
  const candidate = (id: string) => {
    const food = foods.get(id);
    if (food === undefined) throw new PatchFoodMissing(id);
    const { maxUnits, foodGroup, ...rest } = food;
    return {
      ...rest,
      id,
      foodGroup: foodGroupOf(foodGroup),
      servingUnits: units.get(id) ?? [],
      allowedSlots: [],
      ...(maxUnits === null ? {} : { maxUnits }),
    };
  };
  return (
    slot: MealSlot,
    items: readonly { foodId: string }[],
    target: MacroTargets,
    tolerances: Tolerances,
  ) =>
    refitMeal(
      slot,
      items.map((i) => candidate(i.foodId)),
      target,
      tolerances,
    );
};

const applyFitAmounts = async (
  ctx: ApplyCtx,
  op: Extract<PlanOp, { op: 'fit-amounts' }>,
): Promise<void> => {
  const { mealCount, targets } = ctx.pattern;
  if (ctx.tolerances === undefined) throw new Error('fit-amounts needs the tolerances');
  assertOptionShown(ctx, op.mealIndex, op.option, op.shown);
  const held = await ctx.tx
    .select()
    .from(s.mealPlanItems)
    .where(
      and(
        eq(s.mealPlanItems.planId, ctx.planId),
        eq(s.mealPlanItems.mealIndex, op.mealIndex),
        eq(s.mealPlanItems.day, op.option),
      ),
    );
  const template = mealCount === null ? [] : MEAL_TEMPLATES[mealCount];
  const meal = template[op.mealIndex];
  if (held.length === 0 || meal === undefined) {
    throw new PatchOptionRefused('OPTION_NOT_FOUND', op.mealIndex, op.option);
  }
  const target = mealTargets(template, targets)[op.mealIndex];
  if (target === undefined) throw new Error(`fit-amounts: meal ${op.mealIndex} has no target`);
  const refit = await optionRefitter(
    ctx.tx,
    held.map((i) => i.foodId),
  );
  const fitted = refit(meal.slot, held, target, ctx.tolerances);
  if (!fitted.ok) throw new PatchFitRefused(fitted.error);
  for (const { foodId, portionGrams, macros } of fitted.value.items) {
    const item = held.find((i) => i.foodId === foodId);
    if (item === undefined) throw new Error(`fit-amounts: food ${foodId} is not in the option`);
    await ctx.tx
      .update(s.mealPlanItems)
      .set({ portionGrams, macros, macrosSource: 'food_db' })
      .where(eq(s.mealPlanItems.id, item.id));
    ctx.working.items = ctx.working.items.map((i) =>
      i.id === item.id ? { ...i, portionGrams, macros, macrosSource: 'food_db' } : i,
    );
  }
};

const applySetTitle = async (
  ctx: ApplyCtx,
  op: Extract<PlanOp, { op: 'set-title' }>,
): Promise<void> => {
  await ctx.tx
    .update(s.mealPlans)
    .set({ title: normalizePlanTitle(op.title) })
    .where(eq(s.mealPlans.id, ctx.planId));
};

const FIRST_ADDED_POSITION = 99;

const addedGrams = async (
  ctx: ApplyCtx,
  op: Extract<PlanOp, { op: 'add' }>,
  food: { maxUnits: number | null; per100g: s.Per100g },
): Promise<number> => {
  if (op.portionGrams !== undefined) return op.portionGrams;
  if (op.kcal === undefined) throw new Error('add needs portionGrams or kcal');
  return gramsForKcal(ctx, op.foodId, food, op.kcal);
};

const applyAdd = async (ctx: ApplyCtx, op: Extract<PlanOp, { op: 'add' }>): Promise<void> => {
  assertOptionShown(ctx, op.mealIndex, op.day, op.shown);
  // Options stay 1..k: a new option can only be the next one.
  const held = new Set(
    ctx.working.items.filter((i) => i.mealIndex === op.mealIndex).map((i) => i.day),
  );
  if (!held.has(op.day)) {
    if (op.day > held.size + 1) throw new PatchOptionRefused('OPTION_GAP', op.mealIndex, op.day);
    if (op.day > MAX_OPTIONS) throw new PatchOptionRefused('OPTION_LIMIT', op.mealIndex, op.day);
  }
  const foods = await foodsById(ctx.tx, [op.foodId]);
  const food = foods.get(op.foodId);
  if (!food) throw new PatchFoodMissing(op.foodId);
  assertFoodsAllowed(ctx, [{ foodId: op.foodId }], foods);
  const portionGrams = await addedGrams(ctx, op, food);
  const positions = ctx.working.items
    .filter((i) => i.mealIndex === op.mealIndex && i.day === op.day)
    .map((i) => i.position);
  const added = await ctx.tx
    .insert(s.mealPlanItems)
    .values({
      planId: ctx.planId,
      day: op.day,
      mealIndex: op.mealIndex,
      mealSlot: op.mealSlot,
      mealName: `${op.mealSlot}, day ${op.day}`,
      foodId: op.foodId,
      portionGrams,
      macros: gramsMacros(food.per100g, portionGrams),
      macrosSource: 'food_db',
      position: Math.max(FIRST_ADDED_POSITION, ...positions.map((p) => p + 1)),
    })
    .returning();
  ctx.working.items = [...ctx.working.items, ...added];
};

/** Dispatch one op — exhaustive switch, no if/else ladder. */
export const applyPlanOp = async (ctx: ApplyCtx, op: PlanOp): Promise<void> => {
  switch (op.op) {
    case 'remove':
      return applyRemove(ctx, op);
    case 'set-portion':
      return applySetPortion(ctx, op);
    case 'swap':
      return applySwap(ctx, op);
    case 'override-macros':
      return applyOverrideMacros(ctx, op);
    case 'apply-day-to-week':
      return applyDayToWeek(ctx, op);
    case 'set-title':
      return applySetTitle(ctx, op);
    case 'add':
      return applyAdd(ctx, op);
    case 'remove-option':
      return applyRemoveOption(ctx, op);
    case 'fit-amounts':
      return applyFitAmounts(ctx, op);
    case 'add-option':
      // Needs the solver and a model call, which can't run inside this transaction (patchPlan).
      throw new Error('add-option is applied by addOption, not in a batch');
    default: {
      const _exhaustive: never = op;
      throw new Error('unreachable plan op');
    }
  }
};

type ItemContent = Pick<
  PlanItemRow,
  'id' | 'day' | 'mealIndex' | 'foodId' | 'portionGrams' | 'macros'
>;

const sameItems = (before: readonly ItemContent[], now: readonly ItemContent[]): boolean =>
  before.length === now.length &&
  before.every((item) => {
    const other = now.find((i) => i.id === item.id);
    return (
      other?.foodId === item.foodId &&
      other.portionGrams === item.portionGrams &&
      isDeepStrictEqual(other.macros, item.macros)
    );
  });

const sameOptionNumbers = (
  before: readonly ItemContent[],
  now: readonly ItemContent[],
  mealIndex: number,
): boolean => {
  const numbers = (items: readonly ItemContent[]) =>
    new Set(items.filter((i) => i.mealIndex === mealIndex).map((i) => i.day));
  return isDeepStrictEqual(numbers(before), numbers(now));
};

export const sameOption = (
  before: readonly ItemContent[],
  now: readonly ItemContent[],
  mealIndex: number,
  option: number,
): boolean => {
  const held = (i: ItemContent) => i.mealIndex === mealIndex && i.day === option;
  return (
    sameOptionNumbers(before, now, mealIndex) && sameItems(before.filter(held), now.filter(held))
  );
};

const samePart = (
  op: PlanOp,
  before: readonly ItemContent[],
  now: readonly ItemContent[],
): boolean => {
  switch (op.op) {
    case 'set-portion':
    case 'swap':
    case 'remove':
    case 'override-macros': {
      const named = (i: ItemContent) => i.id === op.itemId;
      return sameItems(before.filter(named), now.filter(named));
    }
    case 'apply-day-to-week': {
      const copied = (i: ItemContent) => i.day === op.day;
      return sameItems(before.filter(copied), now.filter(copied));
    }
    case 'add':
      return sameOptionNumbers(before, now, op.mealIndex);
    case 'remove-option':
    case 'fit-amounts':
      return sameOption(before, now, op.mealIndex, op.option);
    case 'set-title':
    case 'add-option':
      return true;
    default: {
      const _exhaustive: never = op;
      throw new Error('unreachable plan op');
    }
  }
};

/** Run a batch of coach edits in one transaction + audit EDIT event. */
export const applyPlanOps = async (
  db: Db,
  principal: { userId: string; coachId: string },
  planId: string,
  existing: {
    plan: { generationId: string | null } & PlanPattern;
    items: readonly PlanItemRow[];
  },
  ops: PlanOp[],
  tolerances?: Tolerances,
  markSaved?: MarkSaved,
  shown?: readonly ShownPortion[],
): Promise<void> => {
  await db.transaction(async (tx) => {
    const plan = await lockPlan(tx, planId);
    if (!plan) throw new Error(`applyPlanOps: plan ${planId} not found`);
    if (!isPlanEditable(plan.status)) throw new PatchPlanNotEditable(plan.status);
    if (!samePattern(existing.plan, plan)) throw new PlanChanged(planId);
    const items = await tx.select().from(s.mealPlanItems).where(eq(s.mealPlanItems.planId, planId));
    if (shown !== undefined && !sameShownPlan(shown, items)) throw new PlanChanged(planId);
    if (!ops.every((op) => samePart(op, existing.items, items))) throw new PlanChanged(planId);
    const profile = await getActiveProfile(tx, plan.clientId);
    const ctx: ApplyCtx = {
      tx,
      planId,
      coachId: principal.coachId,
      generationId: plan.generationId,
      working: { items },
      savedIds: new Set(items.map((i) => i.id)),
      lastRemoved: new Map(),
      restrictions: profile?.restrictions ?? [],
      pattern: existing.plan,
      tolerances,
    };
    for (const op of ops) {
      await applyPlanOp(ctx, op);
    }
    assertMealsKeepAnOption(ctx);
    await tx.insert(s.aiFeedbackEvents).values({
      planId,
      coachId: principal.coachId,
      generationId: plan.generationId,
      kind: 'EDIT',
      payload: { ops: ops.map((o) => o.op) },
    });
    await markSaved?.(tx);
  });
};
