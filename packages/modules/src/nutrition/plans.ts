import { isDeepStrictEqual } from 'node:util';
import {
  and,
  asc,
  count,
  desc,
  eq,
  gte,
  inArray,
  isNull,
  lt,
  ne,
  or,
  sql,
  type SQL,
} from 'drizzle-orm';
import { DateTime } from 'luxon';
import {
  narrate,
  NARRATE_MAX_MS,
  narrativeOutputSchema,
  resolvePromptPack,
  type AiConfig,
  type NarrativeOutput,
} from '@gymos/ai';
import { err, ok, type Result } from '@gymos/core';
import {
  assertNoRestrictedFoods,
  computeTargets,
  MEAL_TEMPLATES,
  mealTargets,
  solveMeal,
  solveWeek,
  withinBand,
  type GoalPreset,
  type MacroTargets,
  type NutritionRefusal,
  type RefitError,
  type ReligiousCode,
  type SolvedDay,
  type SolverError,
  type Tolerances,
} from '@gymos/core/nutrition';
import {
  iso,
  nowIso,
  schema as s,
  toStrictIso,
  type Db,
  type DbOrTx,
  type MarkSaved,
} from '@gymos/db';
import { notify } from '../notifications';
import { writeAudit } from '../shared/audit';
import { weeklyDeltaKgFromManifest, type TenantManifest } from '../tenancy';
import { getActiveInstructions } from './coach-instructions';
import {
  foodRuleConflicts,
  getActiveProfile,
  restrictedAllergenCodes,
  restrictionConflicts,
  type FoodRuleConflict,
  type RestrictionConflict,
  type RestrictionInput,
} from './dietary';
import { candidatesForRestrictions, foodsById, unitsForFoods } from './foods';
import {
  applyPlanOps,
  isPlanEditable,
  lockClient,
  lockPlan,
  MAX_OPTIONS,
  normalizePlanTitle,
  PatchAllergenConflict,
  PatchFitRefused,
  PatchFoodMissing,
  PatchFoodRuleConflict,
  PatchOptionRefused,
  PatchPlanNotEditable,
  PlanChanged,
  sameOption,
  type CheckableOp,
  type PlanOp,
} from './plan-ops';
import { sameShownOption, sameShownPlan, type ShownFood, type ShownPortion } from './plan-shown';
import { amountIn, portionUnitOf, type PortionUnit } from './portion-units';

export { isCheckableOp, type CheckableOp, type PlanOp } from './plan-ops';

/** A new draft starts with two options per meal; the coach adds a third (ruling O346). */
export const NEW_DRAFT_OPTIONS = 2;

export type GenerateError =
  | { code: 'CLIENT_NOT_FOUND' }
  | { code: 'NO_ACTIVE_GOAL' }
  | { code: 'CLIENT_PROFILE_INCOMPLETE'; missing: string[] }
  | { code: 'BLOCKED_REQUIRES_OVERRIDE'; reasons: string[] }
  | { code: 'NUTRITION_REFUSAL'; refusal: NutritionRefusal }
  | { code: 'SOLVER_FAILED'; error: SolverError }
  | { code: 'ALLERGEN_POSTCHECK_FAILED'; foodId: string; allergen: string }
  | { code: 'QUOTA_EXCEEDED'; limit: number; used: number }
  | { code: 'FOOD_RULES_CHANGED' };

export type GeneratedPlan = NonNullable<Awaited<ReturnType<typeof getPlanWithItems>>> & {
  generationId: string;
};

export type GenerateOptions = {
  kind: 'INITIAL' | 'ADJUSTMENT';
  targetsOverride?: MacroTargets;
  /** The check-in whose adjustment supplies `targetsOverride`; the version shows it as its source. */
  checkInId?: string;
  override?: { reason: string };
  mealCount?: 3 | 4 | 5;
  /** The plan's name, set before the first look (Plan design 10.2 item 5). */
  title?: string;
  ai: AiConfig;
  /** Client-supplied key; same key+client SUCCEEDED within 24h returns that plan. */
  idempotencyKey?: string;
  markSaved?: MarkSaved | undefined;
};

/** Safety gates run in code, before anything else (spec §11). */
const safetyGateReasons = (
  client: typeof s.clients.$inferSelect,
  restrictions: readonly { type: string }[],
): string[] => {
  const reasons: string[] = [];
  if (client.dob !== null) {
    const age = DateTime.utc().diff(DateTime.fromISO(client.dob), 'years').years;
    if (age < 16) reasons.push('UNDER_16');
  }
  if (client.medicalFlags?.pregnant === true) reasons.push('PREGNANCY');
  if (restrictions.some((r) => r.type === 'MEDICAL')) reasons.push('MEDICAL_RESTRICTION');
  return reasons;
};

const REST_OF_RUN_MS = 60_000;
const RUN_MAX_MS = NARRATE_MAX_MS + REST_OF_RUN_MS;

const quotaExceeded = async (
  db: DbOrTx,
  manifest: TenantManifest,
  outletId: string,
): Promise<Extract<GenerateError, { code: 'QUOTA_EXCEEDED' }> | null> => {
  // Monthly quota (UTC calendar month, all of the gym's outlets).
  const monthStart = iso(DateTime.utc().startOf('month'));
  const ownOutlets = db
    .select({ id: s.outlets.id })
    .from(s.outlets)
    .where(
      eq(
        s.outlets.orgId,
        db.select({ orgId: s.outlets.orgId }).from(s.outlets).where(eq(s.outlets.id, outletId)),
      ),
    );
  const [quotaRow] = await db
    .select({ used: count() })
    .from(s.planGenerations)
    .where(
      and(
        inArray(s.planGenerations.outletId, ownOutlets),
        gte(s.planGenerations.createdAt, monthStart),
        or(
          eq(s.planGenerations.status, 'SUCCEEDED'),
          and(
            eq(s.planGenerations.status, 'RUNNING'),
            gte(
              s.planGenerations.createdAt,
              iso(DateTime.utc().minus({ milliseconds: RUN_MAX_MS })),
            ),
          ),
        ),
      ),
    );
  const used = quotaRow?.used ?? 0;
  const limit = manifest.aiConfig.monthlyGenerationQuota;
  return used >= limit ? { code: 'QUOTA_EXCEEDED', limit, used } : null;
};

const generationConfig = (manifest: TenantManifest, ai: AiConfig, mealCount: 3 | 4 | 5) => ({
  mealCount,
  kcalTolerancePct: manifest.aiConfig.kcalTolerancePct,
  macroTolerancePct: manifest.aiConfig.macroTolerancePct,
  budgetTier: manifest.aiConfig.budgetTier,
  prepTimeCeilingMin: manifest.aiConfig.prepTimeCeilingMin,
  aiMode: ai.mode,
  weekMode: manifest.aiConfig.weekMode,
  weekTemplateCount: manifest.aiConfig.weekTemplateCount,
  promptVersion: ai.promptVersion ?? null,
  adapterVersion: ai.adapterVersion ?? null,
});

const startGeneration = (
  db: Db,
  manifest: TenantManifest,
  row: Omit<typeof s.planGenerations.$inferInsert, 'status'>,
) =>
  db.transaction(async (tx) => {
    await tx
      .select({ id: s.organizations.id })
      .from(s.organizations)
      .where(
        eq(
          s.organizations.id,
          tx
            .select({ orgId: s.outlets.orgId })
            .from(s.outlets)
            .where(eq(s.outlets.id, row.outletId)),
        ),
      )
      .for('no key update');
    const overQuota = await quotaExceeded(tx, manifest, row.outletId);
    if (overQuota) return err(overQuota);
    const [generation] = await tx
      .insert(s.planGenerations)
      .values({ ...row, status: 'RUNNING' })
      .returning();
    if (!generation) throw new Error('generation insert failed');
    return ok(generation);
  });

const failGeneration = async <E>(
  db: Db,
  generationId: string,
  { status, error }: FailedGeneration<E>,
) => {
  await db
    .update(s.planGenerations)
    .set({ status, validation: { error } })
    .where(eq(s.planGenerations.id, generationId));
  return err(error);
};

const finishGeneration = async (
  tx: DbOrTx,
  generationId: string,
  planId: string,
  { modelId, adapterVersion, rawLlmOutput, validation }: MadeMeals,
  latencyMs: number,
) => {
  await tx
    .update(s.planGenerations)
    .set({
      status: 'SUCCEEDED',
      planId,
      modelId,
      adapterVersion,
      rawLlmOutput,
      latencyMs,
      validation,
    })
    .where(eq(s.planGenerations.id, generationId));
};

type MadeMeals = {
  items: Omit<typeof s.mealPlanItems.$inferInsert, 'planId'>[];
  modelId: string | null;
  adapterVersion: string | null;
  rawLlmOutput: Record<string, unknown> | null;
  validation: Record<string, unknown>;
};

type FailedGeneration<E = GenerateError> = { status: 'FAILED' | 'REJECTED'; error: E };

const makeMeals = async (
  db: Db,
  principal: { coachId: string },
  manifest: TenantManifest,
  ai: AiConfig,
  input: {
    generationId: string;
    clientId: string;
    targets: MacroTargets;
    mealCount: 3 | 4 | 5;
    restrictions: readonly RestrictionInput[];
    goalPreset?: GoalPreset;
  },
): Promise<Result<MadeMeals, FailedGeneration>> => {
  const candidates = await candidatesForRestrictions(db, input.restrictions, manifest, {
    ...(input.goalPreset === undefined ? {} : { goalPreset: input.goalPreset }),
    clientId: input.clientId,
    varietyLookback: 3,
  });
  const solved = solveWeek(
    input.targets,
    candidates,
    {
      mealCount: input.mealCount,
      kcalTolerancePct: manifest.aiConfig.kcalTolerancePct,
      macroTolerancePct: manifest.aiConfig.macroTolerancePct,
      seed: input.generationId,
    },
    // Option n of a meal is the solver's template day n: each option is a day solved on its own.
    'rotating_template',
    NEW_DRAFT_OPTIONS,
  );
  if (!solved.ok) {
    return err({ status: 'FAILED', error: { code: 'SOLVER_FAILED', error: solved.error } });
  }
  const optionDays = solved.value.filter((d) => d.day <= NEW_DRAFT_OPTIONS);

  // 4. Independent second allergen check on the final composition.
  const allItems = optionDays.flatMap((d) => d.meals.flatMap((m) => m.items));
  const foodMap = await foodsById(db, [...new Set(allItems.map((i) => i.foodId))]);
  const postCheck = assertNoRestrictedFoods(
    allItems,
    foodMap,
    restrictedAllergenCodes(input.restrictions),
  );
  if (!postCheck.ok) {
    return err({
      status: 'REJECTED',
      error: {
        code: 'ALLERGEN_POSTCHECK_FAILED',
        foodId: postCheck.error.foodId,
        allergen: postCheck.error.allergen,
      },
    });
  }

  // 5. Layer 3 — language only, one day of meals per option.
  const templateDay = optionDays[0];
  if (!templateDay) {
    return err({
      status: 'FAILED',
      error: {
        code: 'SOLVER_FAILED',
        error: { code: 'SOLVER_INFEASIBLE', detail: 'empty template', bestErrorPct: 1 },
      },
    });
  }

  const llmCache = {
    get: async (inputHash: Buffer): Promise<NarrativeOutput | null> => {
      const [row] = await db
        .select()
        .from(s.llmCache)
        .where(eq(s.llmCache.inputHash, inputHash))
        .limit(1);
      if (!row) return null;
      const parsed = narrativeOutputSchema.safeParse(row.output);
      return parsed.success ? parsed.data : null;
    },
    set: async (inputHash: Buffer, output: NarrativeOutput, modelId: string): Promise<void> => {
      await db.insert(s.llmCache).values({ inputHash, output, modelId }).onConflictDoNothing();
    },
  };

  // Coach-level narration override (ADR-0015 D2) — highest precedence,
  // resolved fresh on every generation rather than cached on the plan.
  const coachInstructions = await getActiveInstructions(db, principal.coachId);
  const aiWithCoachAddendum: AiConfig = {
    ...ai,
    ...(coachInstructions ? { coachAddendum: coachInstructions.plainText } : {}),
  };

  const narrative = await narrate(
    {
      locale: manifest.locales.default,
      cuisineContext: manifest.aiConfig.cuisineContext,
      verbosity: manifest.aiConfig.verbosity,
      days: optionDays.map((d) => ({
        day: d.day,
        meals: d.meals.map((m) => ({
          slot: m.slot,
          items: m.items.map((i) => ({ foodName: i.foodName, grams: i.portionGrams })),
        })),
      })),
    },
    aiWithCoachAddendum,
    { cache: llmCache, expectedMealCount: templateDay.meals.length },
  );
  const mealNameOf = (optionIdx: number, mealIdx: number, slot: string, day: number): string =>
    narrative.output.days[optionIdx]?.meals[mealIdx]?.name ?? `${slot}, day ${day}`;
  const templateMealNames = templateDay.meals.map((meal, mealIdx) =>
    mealNameOf(0, mealIdx, meal.slot, 1),
  );

  return ok({
    items: optionDays.flatMap((day: SolvedDay, optionIdx) =>
      day.meals.flatMap((meal, mealIdx) =>
        meal.items.map((item, position) => ({
          day: day.day,
          mealIndex: meal.mealIndex,
          mealSlot: meal.slot,
          mealName: mealNameOf(optionIdx, mealIdx, meal.slot, day.day),
          foodId: item.foodId,
          portionGrams: item.portionGrams,
          macros: item.macros,
          macrosSource: 'food_db' as const,
          prepNotes: null,
          position,
        })),
      ),
    ),
    modelId: narrative.modelId,
    adapterVersion: narrative.adapterVersion,
    rawLlmOutput: narrative.rawLlmOutput,
    validation: {
      allergenPostCheck: 'passed',
      fellBack: narrative.fellBack,
      cacheHit: narrative.cacheHit,
      guardrail: narrative.guardrail,
      promptVersion: narrative.promptVersion,
      circuitOpen: narrative.circuitOpen,
      inputHashHex: narrative.inputHash?.toString('hex') ?? null,
      dayTotals: optionDays.map((d) => d.totals),
      /** Day-1 narrative snapshot for online edit_distance vs published names. */
      templateMealNames,
      templatePrepNotes: templateDay.meals.map(() => ''),
      /**
       * Which of the three narration layers actually contributed
       * non-empty text (ADR-0015 D2) — prompt composition now has three
       * layers to reason about (global → tenant pack → coach); this
       * makes prompt-quality regressions attributable to a specific
       * layer instead of only "the narrative changed."
       */
      promptLayers: {
        base: true,
        tenantPack: resolvePromptPack(manifest.aiConfig.promptPackId).systemAddendum.length > 0,
        coach: coachInstructions !== null && coachInstructions.plainText.length > 0,
      },
    },
  });
};

export const generatePlan = async (
  db: Db,
  principal: { userId: string; coachId: string; outletId: string },
  manifest: TenantManifest,
  clientId: string,
  options: GenerateOptions,
): Promise<Result<GeneratedPlan, GenerateError>> => {
  const [client] = await db.select().from(s.clients).where(eq(s.clients.id, clientId)).limit(1);
  if (!client) return err({ code: 'CLIENT_NOT_FOUND' });

  // Idempotent replay: same key + client with SUCCEEDED generation in 24h.
  if (options.idempotencyKey !== undefined && options.idempotencyKey.length > 0) {
    const since = iso(DateTime.utc().minus({ hours: 24 }));
    const [prior] = await db
      .select({
        id: s.planGenerations.id,
        planId: s.planGenerations.planId,
      })
      .from(s.planGenerations)
      .where(
        and(
          eq(s.planGenerations.clientId, clientId),
          eq(s.planGenerations.status, 'SUCCEEDED'),
          gte(s.planGenerations.createdAt, since),
          sql`${s.planGenerations.config}->>'idempotencyKey' = ${options.idempotencyKey}`,
        ),
      )
      .orderBy(desc(s.planGenerations.createdAt))
      .limit(1);
    if (prior?.planId) {
      const withItems = await getPlanWithItems(db, prior.planId);
      if (withItems) {
        return ok({ ...withItems, generationId: prior.id });
      }
    }
  }

  const overQuota = await quotaExceeded(db, manifest, client.outletId);
  if (overQuota) return err(overQuota);

  const profile = await getActiveProfile(db, clientId);
  const restrictions = profile?.restrictions ?? [];
  const mealCount = options.mealCount ?? manifest.aiConfig.mealCount;

  // 1. Safety gates — blocked unless an explicit, logged coach override exists.
  const gateReasons = safetyGateReasons(client, restrictions);
  if (gateReasons.length > 0 && options.override === undefined) {
    await db.insert(s.planGenerations).values({
      clientId,
      outletId: client.outletId,
      coachId: principal.coachId,
      kind: options.kind,
      status: 'BLOCKED_REQUIRES_OVERRIDE',
      inputs: { gateReasons },
      config: { mealCount },
    });
    return err({ code: 'BLOCKED_REQUIRES_OVERRIDE', reasons: gateReasons });
  }

  // 2. Targets: explicit override (adaptive apply) or fresh Layer 1 from
  //    the active goal + latest recorded weight.
  const [goal] = await db
    .select()
    .from(s.clientGoals)
    .where(and(eq(s.clientGoals.clientId, clientId), eq(s.clientGoals.status, 'ACTIVE')))
    .limit(1);
  if (!goal) return err({ code: 'NO_ACTIVE_GOAL' });

  let targets: MacroTargets;
  if (options.targetsOverride) {
    targets = options.targetsOverride;
  } else {
    const missing: string[] = [];
    if (client.heightCm === null) missing.push('heightCm');
    if (client.activityLevel === null) missing.push('activityLevel');
    if (missing.length > 0) return err({ code: 'CLIENT_PROFILE_INCOMPLETE', missing });

    const weightRows = await db
      .select({ weightKg: s.vitals.weightKg })
      .from(s.vitals)
      .where(
        and(
          eq(s.vitals.clientId, clientId),
          sql`${s.vitals.weightKg} is not null`,
          s.vitalsNotReplaced(s.vitals.id),
        ),
      )
      .orderBy(desc(s.vitals.recordedAt), desc(s.vitals.createdAt))
      .limit(1);
    const weightKg = weightRows[0]?.weightKg ?? goal.startWeightKg;

    const age =
      client.dob !== null && client.dob !== ''
        ? Math.floor(Math.abs(DateTime.fromISO(client.dob).diffNow('years').years))
        : 30;
    const weeklyDeltaKg = weeklyDeltaKgFromManifest(manifest, goal.preset, goal.rate);
    const computation = computeTargets(
      {
        sex: client.sex,
        ageYears: age > 0 ? age : 30,
        heightCm: client.heightCm ?? 0,
        weightKg,
        activity: (client.activityLevel ?? 1.55) as 1.2 | 1.375 | 1.55 | 1.725 | 1.9,
      },
      goal.preset,
      goal.rate,
      {
        ...(weeklyDeltaKg !== undefined ? { weeklyDeltaKg } : {}),
        ...(goal.targetKcal !== null ? { targetKcal: goal.targetKcal } : {}),
      },
    );
    if (!computation.ok) return err({ code: 'NUTRITION_REFUSAL', refusal: computation.error });
    targets = computation.value.targets;
  }

  // 3. Layer 2 — hard-filtered candidates, then the deterministic solver.
  const started = Date.now();
  const running = await startGeneration(db, manifest, {
    clientId,
    outletId: client.outletId,
    coachId: principal.coachId,
    kind: options.kind,
    inputs: {
      sex: client.sex,
      preset: goal.preset,
      rate: goal.rate,
      expectedWeeklyDeltaKg: goal.expectedWeeklyDeltaKg,
      targets,
      restrictionCodes: restrictions.map((r) => r.code),
      ...(options.checkInId !== undefined ? { checkInId: options.checkInId } : {}),
    },
    config: {
      ...generationConfig(manifest, options.ai, mealCount),
      idempotencyKey: options.idempotencyKey ?? null,
    },
    ...(options.override
      ? {
          override: { byUserId: principal.userId, reason: options.override.reason, at: nowIso() },
        }
      : {}),
  });
  if (!running.ok) return running;
  const generation = running.value;

  const made = await makeMeals(db, principal, manifest, options.ai, {
    generationId: generation.id,
    clientId,
    targets,
    mealCount,
    restrictions,
    goalPreset: goal.preset,
  });
  if (!made.ok) return failGeneration(db, generation.id, made.error);
  const title = options.title === undefined ? undefined : normalizePlanTitle(options.title);

  // 6. Persist plan + items + audit trail atomically.
  const planId = await db.transaction(async (tx) => {
    await lockClient(tx, clientId);
    if ((await getActiveProfile(tx, clientId))?.id !== profile?.id) return null;
    // Locked, so two generates can't both fill the same empty draft.
    const [latest] = await tx
      .select()
      .from(s.mealPlans)
      .where(eq(s.mealPlans.clientId, clientId))
      .orderBy(desc(s.mealPlans.version))
      .limit(1)
      .for('update');
    const [latestItems] =
      latest?.status === 'DRAFT'
        ? await tx
            .select({ n: count() })
            .from(s.mealPlanItems)
            .where(eq(s.mealPlanItems.planId, latest.id))
        : [];
    // An empty latest draft is filled in place, so it never leaves a second empty DRAFT (O17).
    const replaced = latest !== undefined && latestItems?.n === 0 ? latest : null;
    const version = replaced?.version ?? (latest?.version ?? 0) + 1;

    const [plan] = replaced
      ? await tx
          .update(s.mealPlans)
          .set({
            targets,
            generationId: generation.id,
            ...(title !== undefined ? { title } : {}),
          })
          .where(eq(s.mealPlans.id, replaced.id))
          .returning()
      : await tx
          .insert(s.mealPlans)
          .values({
            clientId,
            coachId: principal.coachId,
            outletId: principal.outletId,
            version,
            status: 'DRAFT',
            targets,
            generationId: generation.id,
            ...(title !== undefined ? { title } : {}),
          })
          .returning();
    if (!plan) throw new Error('plan write failed');

    await tx
      .insert(s.mealPlanItems)
      .values(made.value.items.map((item) => ({ ...item, planId: plan.id })));

    await finishGeneration(tx, generation.id, plan.id, made.value, Date.now() - started);

    await writeAudit(tx, {
      actorUserId: principal.userId,
      actorRole: 'COACH',
      action: `plan.generate.${options.kind.toLowerCase()}`,
      resourceType: 'meal_plan',
      resourceId: plan.id,
      ...(replaced
        ? { before: { targets: replaced.targets, generationId: replaced.generationId } }
        : {}),
      after: { version, targets, generationId: generation.id },
    });

    if (options.kind === 'ADJUSTMENT') {
      await tx.insert(s.aiFeedbackEvents).values({
        planId: plan.id,
        coachId: principal.coachId,
        kind: 'REGENERATE',
        payload: { previousVersion: version - 1, generationId: generation.id },
      });
    }
    if (options.checkInId !== undefined) {
      await tx.insert(s.aiFeedbackEvents).values({
        planId: plan.id,
        coachId: principal.coachId,
        kind: 'ADJUSTMENT_ACCEPTED',
        payload: { checkInId: options.checkInId },
      });
    }
    await options.markSaved?.(tx);

    return plan.id;
  });

  if (planId === null) {
    return failGeneration(db, generation.id, {
      status: 'FAILED',
      error: { code: 'FOOD_RULES_CHANGED' },
    });
  }

  const withItems = await getPlanWithItems(db, planId);
  if (!withItems) throw new Error(`generatePlan: plan ${planId} missing after commit`);
  return ok({ ...withItems, generationId: generation.id });
};

const isMealCount = (value: unknown): value is 3 | 4 | 5 =>
  value === 3 || value === 4 || value === 5;

/**
 * Plan rows with their generation's meal pattern and the check-in whose adjustment made them, and
 * timestamps as strict ISO (Hermes rejects the SQL form, B6).
 */
const selectPlans = async (db: DbOrTx, where: SQL | undefined) => {
  const rows = await db
    .select({
      plan: s.mealPlans,
      mealCount: sql<unknown>`${s.planGenerations.config}->'mealCount'`,
      checkInId: s.checkIns.id,
      checkInScheduledFor: s.checkIns.scheduledFor,
    })
    .from(s.mealPlans)
    .leftJoin(s.planGenerations, eq(s.planGenerations.id, s.mealPlans.generationId))
    .leftJoin(s.checkIns, eq(s.checkIns.id, sql`(${s.planGenerations.inputs}->>'checkInId')::uuid`))
    .where(where)
    .orderBy(desc(s.mealPlans.version));
  return rows.map(({ plan, mealCount, checkInId, checkInScheduledFor }) => ({
    ...plan,
    publishedAt: plan.publishedAt === null ? null : toStrictIso(plan.publishedAt),
    createdAt: toStrictIso(plan.createdAt),
    updatedAt: toStrictIso(plan.updatedAt),
    mealCount: isMealCount(mealCount) ? mealCount : null,
    checkIn:
      checkInId === null || checkInScheduledFor === null
        ? null
        : { id: checkInId, scheduledFor: checkInScheduledFor },
  }));
};

/** Every version of the client's plan, newest first, except discarded drafts (ARCHIVED). */
export const listPlans = async (db: Db, clientId: string) =>
  selectPlans(db, and(eq(s.mealPlans.clientId, clientId), ne(s.mealPlans.status, 'ARCHIVED')));

/** One meal of a plan's pattern: its share of the day's energy and "about N kcal" (Plan 5.4). */
export type PlanMeal = {
  mealIndex: number;
  mealSlot: 'breakfast' | 'lunch' | 'dinner' | 'snack';
  share: number;
  aboutKcal: number;
};

/** The pattern's meals with their share of `targets.kcal`; none for a plan without a generation. */
export const planMeals = (plan: {
  mealCount: 3 | 4 | 5 | null;
  targets: { kcal: number };
}): PlanMeal[] =>
  plan.mealCount === null
    ? []
    : MEAL_TEMPLATES[plan.mealCount].map((meal, mealIndex) => ({
        mealIndex,
        mealSlot: meal.slot,
        share: meal.share,
        aboutKcal: Math.round(plan.targets.kcal * meal.share),
      }));

export const getPlanWithItems = async (db: DbOrTx, planId: string) => {
  const [plan] = await selectPlans(db, eq(s.mealPlans.id, planId));
  if (!plan) return null;
  const rows = await db
    .select({ item: s.mealPlanItems, foodName: s.foods.name, maxUnits: s.foods.maxUnits })
    .from(s.mealPlanItems)
    .innerJoin(s.foods, eq(s.foods.id, s.mealPlanItems.foodId))
    .where(eq(s.mealPlanItems.planId, planId))
    .orderBy(
      asc(s.mealPlanItems.day),
      asc(s.mealPlanItems.mealIndex),
      asc(s.mealPlanItems.position),
      asc(s.mealPlanItems.id),
    );
  const units = await unitsForFoods(db, [...new Set(rows.map(({ item }) => item.foodId))]);
  return {
    plan,
    items: rows.map(({ item, foodName, maxUnits }) => {
      const unit = portionUnitOf(units.get(item.foodId)?.[0], maxUnits);
      return { ...item, foodName, unit, amount: amountIn(unit, item.portionGrams) };
    }),
    meals: planMeals(plan),
  };
};

export type DietPlanPdfError = { code: 'PLAN_NOT_FOUND' };

/** One option of a meal in the locked PDF template. */
export type DietPlanPdfOption = {
  /** e.g. "Option 1"; blank when the meal has a single option, so it reads as a flat list. */
  title: string;
  /** Item lines without the leading bullet (renderer adds "•  "). */
  items: string[];
};

export type DietPlanPdfMeal = { name: string; options: DietPlanPdfOption[] };

/**
 * Inputs for the locked diet-plan PDF template.
 * `clientName` and `coachName` are rendered exactly as provided.
 */
export type DietPlanPdfData = {
  clientName: string;
  coachName: string;
  motivation?: string;
  hydration?: string;
  /** Every meal of the plan in order, with every one of its options. */
  meals: DietPlanPdfMeal[];
  notes?: string[];
};

type PlanItemRow = NonNullable<Awaited<ReturnType<typeof getPlanWithItems>>>['items'][number];

const formatItemLine = (portionGrams: number, foodName: string): string =>
  `${Math.round(portionGrams)} g ${foodName}`;

const SLOT_NAMES = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner', snack: 'Snack' };

/** Pure: each meal (by index) with all its options (by option number), foods in position order. */
export const pdfMeals = (items: readonly PlanItemRow[]): DietPlanPdfMeal[] => {
  const mealIndexes = [...new Set(items.map((i) => i.mealIndex))].sort((a, b) => a - b);
  const slotOf = (mealIndex: number) => items.find((i) => i.mealIndex === mealIndex)?.mealSlot;
  const snacks = mealIndexes.filter((m) => slotOf(m) === 'snack').length;
  let snackNo = 0;
  return mealIndexes.map((mealIndex) => {
    const slot = slotOf(mealIndex) ?? 'snack';
    // Two snacks in one pattern would both read "Snack".
    const name = slot === 'snack' && snacks > 1 ? `Snack ${(snackNo += 1)}` : SLOT_NAMES[slot];
    const ofMeal = items.filter((i) => i.mealIndex === mealIndex);
    const optionNos = [...new Set(ofMeal.map((i) => i.day))].sort((a, b) => a - b);
    return {
      name,
      options: optionNos.map((option) => ({
        title: optionNos.length > 1 ? `Option ${option}` : '',
        items: ofMeal
          .filter((i) => i.day === option)
          .sort((a, b) => a.position - b.position)
          .map((i) => formatItemLine(i.portionGrams, i.foodName)),
      })),
    };
  });
};

/** Aggregate locked-template fields for the diet-plan PDF. */
export const getDietPlanPdfData = async (
  db: Db,
  planId: string,
): Promise<Result<DietPlanPdfData, DietPlanPdfError>> => {
  const withItems = await getPlanWithItems(db, planId);
  if (!withItems) return err({ code: 'PLAN_NOT_FOUND' });

  const [client] = await db
    .select({ name: s.clients.name })
    .from(s.clients)
    .where(eq(s.clients.id, withItems.plan.clientId))
    .limit(1);
  if (!client) return err({ code: 'PLAN_NOT_FOUND' });

  const [coach] = await db
    .select({ name: s.users.name })
    .from(s.coaches)
    .innerJoin(s.users, eq(s.users.id, s.coaches.userId))
    .where(eq(s.coaches.id, withItems.plan.coachId))
    .limit(1);

  const firstToken = client.name.trim().split(/\s+/)[0];
  const firstName = firstToken !== undefined && firstToken !== '' ? firstToken : client.name;
  const coachRaw = coach?.name.trim() ?? '';
  const coachDisplay = coachRaw !== '' ? `Coach ${coachRaw}` : 'Coach';

  return ok({
    clientName: firstName,
    coachName: coachDisplay,
    meals: pdfMeals(withItems.items),
    notes: ['You can have green tea or black coffee without sugar anytime.'],
  });
};

export type PatchError =
  | { code: 'PLAN_NOT_FOUND' }
  | { code: 'PLAN_NOT_EDITABLE'; status: string }
  | { code: 'ITEM_NOT_FOUND'; itemId: string }
  | { code: 'FOOD_NOT_FOUND'; foodId: string }
  | { code: 'ALLERGEN_CONFLICT'; foodId: string; allergen: string }
  | { code: 'FOOD_RULE_CONFLICT'; foodId: string; rule: ReligiousCode }
  | { code: 'DAY_NOT_FOUND'; day: number }
  | { code: 'OPTION_LIMIT'; mealIndex: number; option: number }
  | { code: 'OPTION_NOT_FOUND'; mealIndex: number; option: number }
  | { code: 'LAST_OPTION'; mealIndex: number; option: number }
  | { code: 'OPTION_GAP'; mealIndex: number; option: number }
  | { code: 'ADD_OPTION_NOT_ALONE' }
  | { code: 'FIT_FAILED'; error: RefitError }
  | { code: 'PLAN_CHANGED' }
  | { code: 'FOOD_RULES_CHANGED' }
  | { code: 'MEAL_NOT_FOUND'; day: number; mealIndex: number }
  | { code: 'SOLVER_FAILED'; error: SolverError }
  | { code: 'ALLERGEN_POSTCHECK_FAILED'; foodId: string; allergen: string };

type PlanWithItems = NonNullable<Awaited<ReturnType<typeof getPlanWithItems>>>;

/** What `add-option` needs beyond the database: the solver's pool and the narration config. */
export type PatchSolver = { manifest: TenantManifest; ai: AiConfig };

/**
 * Coach edits — food_db macros from catalog; override-macros is audited coach judgment.
 * `add-option` runs the solver and a model call, so it is the only op of its request and needs `solver`.
 */
export const patchPlan = async (
  db: Db,
  principal: { userId: string; coachId: string },
  planId: string,
  ops: PlanOp[],
  solver?: PatchSolver,
  markSaved?: MarkSaved,
  shown?: readonly ShownPortion[],
): Promise<Result<PlanWithItems, PatchError>> => {
  const existing = await getPlanWithItems(db, planId);
  if (!existing) return err({ code: 'PLAN_NOT_FOUND' });
  if (!isPlanEditable(existing.plan.status)) {
    return err({ code: 'PLAN_NOT_EDITABLE', status: existing.plan.status });
  }
  if (shown !== undefined && !sameShownPlan(shown, existing.items)) {
    return err({ code: 'PLAN_CHANGED' });
  }

  const adding = ops.find((op) => op.op === 'add-option');
  if (adding !== undefined) {
    if (ops.length !== 1) return err({ code: 'ADD_OPTION_NOT_ALONE' });
    if (solver === undefined) throw new Error('patchPlan: add-option needs the solver context');
    return addOption(
      db,
      principal,
      solver.manifest,
      solver.ai,
      planId,
      adding.mealIndex,
      markSaved,
      shown,
    );
  }

  for (const op of ops) {
    if (
      op.op === 'set-portion' ||
      op.op === 'swap' ||
      op.op === 'remove' ||
      op.op === 'override-macros'
    ) {
      const item = existing.items.find((i) => i.id === op.itemId);
      if (!item) return err({ code: 'ITEM_NOT_FOUND', itemId: op.itemId });
    }
    if (op.op === 'apply-day-to-week') {
      if (!existing.items.some((i) => i.day === op.day)) {
        return err({ code: 'DAY_NOT_FOUND', day: op.day });
      }
    }
  }

  try {
    await applyPlanOps(
      db,
      principal,
      planId,
      existing,
      ops,
      solver?.manifest.aiConfig,
      markSaved,
      shown,
    );
  } catch (error) {
    if (error instanceof PatchFoodMissing) {
      return err({ code: 'FOOD_NOT_FOUND', foodId: error.foodId });
    }
    if (error instanceof PatchAllergenConflict) {
      return err({ code: 'ALLERGEN_CONFLICT', foodId: error.foodId, allergen: error.allergen });
    }
    if (error instanceof PatchFoodRuleConflict) {
      return err({ code: 'FOOD_RULE_CONFLICT', foodId: error.foodId, rule: error.rule });
    }
    if (error instanceof PatchOptionRefused) {
      return err({ code: error.code, mealIndex: error.mealIndex, option: error.option });
    }
    if (error instanceof PatchFitRefused) return err({ code: 'FIT_FAILED', error: error.refusal });
    if (error instanceof PlanChanged) return err({ code: 'PLAN_CHANGED' });
    if (error instanceof PatchPlanNotEditable) {
      return err({ code: 'PLAN_NOT_EDITABLE', status: error.status });
    }
    throw error;
  }

  const updated = await getPlanWithItems(db, planId);
  if (!updated) return err({ code: 'PLAN_NOT_FOUND' });
  return ok(updated);
};

type PlanCheck = Pick<PlanWithItems, 'plan' | 'items'> & {
  drift: Awaited<ReturnType<typeof planDriftReport>>;
};

class PlanChecked extends Error {
  constructor(readonly answer: PlanCheck) {
    super('a check is rolled back');
  }
}

export const checkPlan = async (
  db: Db,
  principal: { userId: string; coachId: string },
  planId: string,
  ops: CheckableOp[],
  tolerances: Tolerances,
  shown?: readonly ShownPortion[],
): Promise<Result<PlanCheck, PatchError>> => {
  const answerAndRollBack = async (tx: DbOrTx): Promise<never> => {
    const changed = await getPlanWithItems(tx, planId);
    if (!changed) throw new Error(`checkPlan: plan ${planId} missing in its own check`);
    const { plan, items } = changed;
    throw new PlanChecked({ plan, items, drift: await planDriftReport(tx, changed, tolerances) });
  };
  try {
    const result = await patchPlan(db, principal, planId, ops, undefined, answerAndRollBack, shown);
    if (result.ok) throw new Error(`checkPlan: the check of plan ${planId} was saved`);
    return result;
  } catch (error) {
    if (error instanceof PlanChecked) return ok(error.answer);
    throw error;
  }
};

export type DiscardError =
  { code: 'PLAN_NOT_FOUND' } | { code: 'PLAN_NOT_DISCARDABLE'; status: string };

/** Discards a draft: it becomes ARCHIVED, keeps its items, and leaves the version list. */
export const discardPlan = async (
  db: Db,
  principal: { userId: string },
  planId: string,
): Promise<Result<{ id: string; version: number }, DiscardError>> =>
  db.transaction(async (tx) => {
    const plan = await lockPlan(tx, planId);
    if (!plan) return err({ code: 'PLAN_NOT_FOUND' });
    if (plan.status !== 'DRAFT') return err({ code: 'PLAN_NOT_DISCARDABLE', status: plan.status });
    await tx.update(s.mealPlans).set({ status: 'ARCHIVED' }).where(eq(s.mealPlans.id, planId));
    await writeAudit(tx, {
      actorUserId: principal.userId,
      actorRole: 'COACH',
      action: 'plan.discard',
      resourceType: 'meal_plan',
      resourceId: planId,
      before: { status: 'DRAFT', version: plan.version },
      after: { status: 'ARCHIVED' },
    });
    return ok({ id: planId, version: plan.version });
  });

export type RegenerateMealError =
  | { code: 'PLAN_NOT_FOUND' }
  | { code: 'PLAN_CHANGED' }
  | { code: 'FOOD_RULES_CHANGED' }
  | { code: 'PLAN_NOT_EDITABLE'; status: string }
  | { code: 'MEAL_NOT_FOUND'; day: number; mealIndex: number }
  | { code: 'OPTION_GAP'; mealIndex: number; option: number }
  | { code: 'OPTION_LIMIT'; mealIndex: number; option: number }
  | { code: 'SOLVER_FAILED'; error: SolverError }
  | { code: 'ALLERGEN_POSTCHECK_FAILED'; foodId: string; allergen: string };

/**
 * Regenerate a single meal in isolation — no other meal, option, or plan is
 * touched (ADR-0015 D3). Reuses D1's `solveMeal` entry point and the exact
 * same Layer 2 candidate pool / allergen post-check `generatePlan` uses,
 * scoped to one meal instead of a full week.
 */
export const regenerateMeal = async (
  db: Db,
  principal: { userId: string; coachId: string },
  manifest: TenantManifest,
  ai: AiConfig,
  planId: string,
  /** The option's number, stored in the items' `day`. */
  day: number,
  mealIndex: number,
  shown?: readonly ShownFood[],
  markSaved?: MarkSaved,
  shownPlan?: readonly ShownPortion[],
): Promise<Result<PlanWithItems, RegenerateMealError>> => {
  const existing = await getPlanWithItems(db, planId);
  if (!existing) return err({ code: 'PLAN_NOT_FOUND' });
  if (!isPlanEditable(existing.plan.status)) {
    return err({ code: 'PLAN_NOT_EDITABLE', status: existing.plan.status });
  }

  const dayItems = existing.items.filter((i) => i.day === day);
  const optionItems = dayItems.filter((i) => i.mealIndex === mealIndex);
  if (shown !== undefined && !sameShownOption(shown, optionItems)) {
    return err({ code: 'PLAN_CHANGED' });
  }
  // The generation's pattern, not the day's: a day missing a meal would pick the wrong template.
  // Any meal of the pattern can be regenerated, an empty one included.
  const { mealCount } = existing.plan;
  const template = mealCount === null ? undefined : MEAL_TEMPLATES[mealCount][mealIndex];
  if (!template || mealCount === null) return err({ code: 'MEAL_NOT_FOUND', day, mealIndex });

  // Options stay 1..k: only an existing option or the next one can be regenerated.
  const held = new Set(existing.items.filter((i) => i.mealIndex === mealIndex).map((i) => i.day));
  if (!held.has(day)) {
    if (day > held.size + 1) return err({ code: 'OPTION_GAP', mealIndex, option: day });
    if (day > MAX_OPTIONS) return err({ code: 'OPTION_LIMIT', mealIndex, option: day });
  }

  const profile = await getActiveProfile(db, existing.plan.clientId);
  const restrictions = profile?.restrictions ?? [];
  const [goal] = await db
    .select({ preset: s.clientGoals.preset })
    .from(s.clientGoals)
    .where(
      and(eq(s.clientGoals.clientId, existing.plan.clientId), eq(s.clientGoals.status, 'ACTIVE')),
    )
    .limit(1);

  const candidates = await candidatesForRestrictions(db, restrictions, manifest, {
    ...(goal ? { goalPreset: goal.preset } : {}),
    clientId: existing.plan.clientId,
    varietyLookback: 3,
  });

  // Never duplicate a food already placed in another meal that day.
  const usedElsewhereThatDay = new Set(
    dayItems.filter((i) => i.mealIndex !== mealIndex).map((i) => i.foodId),
  );

  // Fresh sub-seed per call so two regenerates of the same meal differ.
  const regenSeed = `${existing.plan.generationId ?? planId}:regen:${day}:${mealIndex}:${DateTime.utc().toMillis()}`;
  const mealSolverConfig = {
    mealCount,
    kcalTolerancePct: manifest.aiConfig.kcalTolerancePct,
    macroTolerancePct: manifest.aiConfig.macroTolerancePct,
    seed: regenSeed,
  };
  // The search is exhaustive over the pool, so a retry with another seed can't find a plate in band.
  const solved = solveMeal(
    mealIndex,
    existing.plan.targets,
    candidates,
    mealSolverConfig,
    usedElsewhereThatDay,
  );
  if (!solved.ok) return err({ code: 'SOLVER_FAILED', error: solved.error });

  // Independent second allergen check on the regenerated composition, same
  // as generatePlan — never delegated, never skipped for a smaller-scoped op.
  const foodMap = await foodsById(db, [...new Set(solved.value.items.map((i) => i.foodId))]);
  const postCheck = assertNoRestrictedFoods(
    solved.value.items,
    foodMap,
    restrictedAllergenCodes(restrictions),
  );
  if (!postCheck.ok) {
    return err({
      code: 'ALLERGEN_POSTCHECK_FAILED',
      foodId: postCheck.error.foodId,
      allergen: postCheck.error.allergen,
    });
  }

  // Coach-level narration override (ADR-0015 D2) — same precedence rule as generatePlan.
  const coachInstructions = await getActiveInstructions(db, principal.coachId);
  const aiWithCoachAddendum: AiConfig = {
    ...ai,
    ...(coachInstructions ? { coachAddendum: coachInstructions.plainText } : {}),
  };

  // Layer 3 — name only this one meal; never touches portions/macros.
  const narrative = await narrate(
    {
      locale: manifest.locales.default,
      cuisineContext: manifest.aiConfig.cuisineContext,
      verbosity: manifest.aiConfig.verbosity,
      days: [
        {
          day: 1,
          meals: [
            {
              slot: solved.value.slot,
              items: solved.value.items.map((i) => ({
                foodName: i.foodName,
                grams: i.portionGrams,
              })),
            },
          ],
        },
      ],
    },
    aiWithCoachAddendum,
    { expectedMealCount: 1 },
  );
  const mealName = narrative.output.days[0]?.meals[0]?.name ?? `${solved.value.slot}, day ${day}`;

  const refusal = await db.transaction(async (tx): Promise<RegenerateMealError | null> => {
    const plan = await lockPlan(tx, planId);
    if (!plan) return { code: 'PLAN_NOT_FOUND' };
    if (!isPlanEditable(plan.status)) return { code: 'PLAN_NOT_EDITABLE', status: plan.status };
    if (plan.generationId !== existing.plan.generationId) return { code: 'PLAN_CHANGED' };
    const items = await tx.select().from(s.mealPlanItems).where(eq(s.mealPlanItems.planId, planId));
    if (
      !sameOption(existing.items, items, mealIndex, day) ||
      (shownPlan !== undefined && !sameShownPlan(shownPlan, items))
    ) {
      return { code: 'PLAN_CHANGED' };
    }
    if ((await getActiveProfile(tx, plan.clientId))?.id !== profile?.id) {
      return { code: 'FOOD_RULES_CHANGED' };
    }
    await tx
      .delete(s.mealPlanItems)
      .where(
        and(
          eq(s.mealPlanItems.planId, planId),
          eq(s.mealPlanItems.day, day),
          eq(s.mealPlanItems.mealIndex, mealIndex),
        ),
      );
    await tx.insert(s.mealPlanItems).values(
      solved.value.items.map((item, position) => ({
        planId,
        day,
        mealIndex,
        mealSlot: solved.value.slot,
        mealName,
        foodId: item.foodId,
        portionGrams: item.portionGrams,
        macros: item.macros,
        macrosSource: 'food_db' as const,
        prepNotes: null,
        position,
      })),
    );
    await tx.insert(s.aiFeedbackEvents).values({
      planId,
      coachId: principal.coachId,
      kind: 'REGENERATE_MEAL',
      payload: { day, mealIndex, mealSlot: solved.value.slot },
    });
    await writeAudit(tx, {
      actorUserId: principal.userId,
      actorRole: 'COACH',
      action: 'plan.regenerate_meal',
      resourceType: 'meal_plan',
      resourceId: planId,
      after: { day, mealIndex, mealSlot: solved.value.slot },
    });
    await markSaved?.(tx);
    return null;
  });
  if (refusal) return err(refusal);

  const updated = await getPlanWithItems(db, planId);
  if (!updated) return err({ code: 'PLAN_NOT_FOUND' });
  return ok(updated);
};

/**
 * Adds the next option to a meal: the solver fills it through the regenerate-meal path, so it gets
 * the same candidate pool, tolerance and allergen post-check. Refuses a fourth option.
 */
export const addOption = async (
  db: Db,
  principal: { userId: string; coachId: string },
  manifest: TenantManifest,
  ai: AiConfig,
  planId: string,
  mealIndex: number,
  markSaved?: MarkSaved,
  shown?: readonly ShownPortion[],
): Promise<Result<PlanWithItems, RegenerateMealError>> => {
  const existing = await getPlanWithItems(db, planId);
  if (!existing) return err({ code: 'PLAN_NOT_FOUND' });
  if (!isPlanEditable(existing.plan.status)) {
    return err({ code: 'PLAN_NOT_EDITABLE', status: existing.plan.status });
  }
  const next =
    Math.max(0, ...existing.items.filter((i) => i.mealIndex === mealIndex).map((i) => i.day)) + 1;
  return regenerateMeal(
    db,
    principal,
    manifest,
    ai,
    planId,
    next,
    mealIndex,
    undefined,
    markSaved,
    shown,
  );
};

export type ReplaceMealsInput = {
  ai: AiConfig;
  expectedGenerationId: string | null;
  shown?: readonly ShownPortion[];
  override?: { reason: string };
  markSaved?: MarkSaved | undefined;
};

export type ReplaceMealsError =
  | GenerateError
  | { code: 'PLAN_NOT_FOUND' }
  | { code: 'PLAN_NOT_EDITABLE'; status: string }
  | { code: 'PLAN_CHANGED' };

const alreadyReplaced = async (
  db: DbOrTx,
  generationId: string | null,
  expected: string | null,
): Promise<boolean> => {
  if (generationId === null) return false;
  const [generation] = await db
    .select({ config: s.planGenerations.config })
    .from(s.planGenerations)
    .where(eq(s.planGenerations.id, generationId));
  return generation?.config.replacesGenerationId === expected;
};

export const replaceMeals = async (
  db: Db,
  principal: { userId: string; coachId: string },
  manifest: TenantManifest,
  planId: string,
  { ai, expectedGenerationId, shown, override, markSaved }: ReplaceMealsInput,
): Promise<Result<PlanWithItems, ReplaceMealsError>> => {
  const existing = await getPlanWithItems(db, planId);
  if (!existing) return err({ code: 'PLAN_NOT_FOUND' });
  const { plan } = existing;
  if (await alreadyReplaced(db, plan.generationId, expectedGenerationId)) return ok(existing);
  if (plan.status !== 'DRAFT') return err({ code: 'PLAN_NOT_EDITABLE', status: plan.status });
  if (
    plan.generationId !== expectedGenerationId ||
    (shown !== undefined && !sameShownPlan(shown, existing.items))
  ) {
    return err({ code: 'PLAN_CHANGED' });
  }

  const overQuota = await quotaExceeded(db, manifest, plan.outletId);
  if (overQuota) return err(overQuota);

  const [[client], profile, [goal], [previous]] = await Promise.all([
    db.select().from(s.clients).where(eq(s.clients.id, plan.clientId)),
    getActiveProfile(db, plan.clientId),
    db
      .select({ preset: s.clientGoals.preset })
      .from(s.clientGoals)
      .where(and(eq(s.clientGoals.clientId, plan.clientId), eq(s.clientGoals.status, 'ACTIVE'))),
    plan.generationId === null
      ? []
      : db
          .select({ kind: s.planGenerations.kind, inputs: s.planGenerations.inputs })
          .from(s.planGenerations)
          .where(eq(s.planGenerations.id, plan.generationId)),
  ]);
  if (!client) throw new Error(`replaceMeals: plan ${planId} has no client`);
  const restrictions = profile?.restrictions ?? [];
  const mealCount = plan.mealCount ?? manifest.aiConfig.mealCount;
  const row = {
    clientId: plan.clientId,
    outletId: client.outletId,
    coachId: principal.coachId,
    kind: previous?.kind ?? ('INITIAL' as const),
  };

  const gateReasons = safetyGateReasons(client, restrictions);
  if (gateReasons.length > 0 && override === undefined) {
    await db.insert(s.planGenerations).values({
      ...row,
      status: 'BLOCKED_REQUIRES_OVERRIDE',
      inputs: { gateReasons },
      config: { mealCount },
    });
    return err({ code: 'BLOCKED_REQUIRES_OVERRIDE', reasons: gateReasons });
  }

  const started = Date.now();
  const running = await startGeneration(db, manifest, {
    ...row,
    inputs: {
      ...previous?.inputs,
      targets: plan.targets,
      restrictionCodes: restrictions.map((r) => r.code),
    },
    config: {
      ...generationConfig(manifest, ai, mealCount),
      replacesGenerationId: expectedGenerationId,
    },
    ...(override
      ? { override: { byUserId: principal.userId, reason: override.reason, at: nowIso() } }
      : {}),
  });
  if (!running.ok) return running;
  const generation = running.value;

  const made = await makeMeals(db, principal, manifest, ai, {
    generationId: generation.id,
    clientId: plan.clientId,
    targets: plan.targets,
    mealCount,
    restrictions,
    ...(goal ? { goalPreset: goal.preset } : {}),
  });
  if (!made.ok) return failGeneration(db, generation.id, made.error);

  const written = await db.transaction(
    async (tx): Promise<Result<PlanWithItems, ReplaceMealsError>> => {
      await lockPlan(tx, planId);
      const now = await getPlanWithItems(tx, planId);
      if (!now) return err({ code: 'PLAN_NOT_FOUND' });
      if (await alreadyReplaced(tx, now.plan.generationId, expectedGenerationId)) return ok(now);
      if (now.plan.status !== 'DRAFT') {
        return err({ code: 'PLAN_NOT_EDITABLE', status: now.plan.status });
      }
      if (
        now.plan.generationId !== expectedGenerationId ||
        !isDeepStrictEqual(now.items, existing.items)
      ) {
        return err({ code: 'PLAN_CHANGED' });
      }
      if ((await getActiveProfile(tx, plan.clientId))?.id !== profile?.id) {
        return err({ code: 'FOOD_RULES_CHANGED' });
      }

      await tx.delete(s.mealPlanItems).where(eq(s.mealPlanItems.planId, planId));
      await tx
        .insert(s.mealPlanItems)
        .values(made.value.items.map((item) => ({ ...item, planId })));
      await tx
        .update(s.mealPlans)
        .set({ generationId: generation.id })
        .where(eq(s.mealPlans.id, planId));
      await finishGeneration(tx, generation.id, planId, made.value, Date.now() - started);
      await tx.insert(s.aiFeedbackEvents).values({
        planId,
        coachId: principal.coachId,
        generationId: generation.id,
        kind: 'REGENERATE',
        payload: { replacesGenerationId: expectedGenerationId },
      });
      await writeAudit(tx, {
        actorUserId: principal.userId,
        actorRole: 'COACH',
        action: 'plan.replace_meals',
        resourceType: 'meal_plan',
        resourceId: planId,
        before: { generationId: expectedGenerationId },
        after: { generationId: generation.id },
      });
      const updated = await getPlanWithItems(tx, planId);
      if (!updated) throw new Error(`replaceMeals: plan ${planId} missing after write`);
      await markSaved?.(tx);
      return ok(updated);
    },
  );
  if (!written.ok || written.value.plan.generationId !== generation.id) {
    await failGeneration(db, generation.id, {
      status: 'FAILED',
      error: written.ok ? { code: 'ALREADY_REPLACED' } : written.error,
    });
  }
  return written;
};

export type PublishOptions = {
  reviewed: boolean;
  acknowledgeDrift?: boolean;
  shown?: readonly ShownPortion[];
  markSaved?: MarkSaved | undefined;
};

/**
 * The plan's items checked against the client's current dietary profile: allergens and food rules.
 * `solvedWith` is the restriction codes the generation filtered the catalog on before solving.
 */
export const planRestrictionCheck = async (
  db: DbOrTx,
  plan: { clientId: string; generationId: string | null },
  items: readonly {
    id: string;
    foodId: string;
    foodName: string;
    day: number;
    mealIndex: number;
  }[],
) => {
  const [profile, foods, generation] = await Promise.all([
    getActiveProfile(db, plan.clientId),
    foodsById(db, [...new Set(items.map((i) => i.foodId))]),
    plan.generationId === null
      ? undefined
      : db
          .select({ inputs: s.planGenerations.inputs })
          .from(s.planGenerations)
          .where(eq(s.planGenerations.id, plan.generationId))
          .then(([row]) => row),
  ]);
  const restrictions = profile?.restrictions ?? [];
  const checkedAgainst = restrictedAllergenCodes(restrictions);
  const conflicts = restrictionConflicts(items, foods, checkedAgainst);
  const codes = generation?.inputs.restrictionCodes;
  return {
    solvedWith: Array.isArray(codes)
      ? codes.filter((c): c is string => typeof c === 'string')
      : null,
    checkedAgainst,
    conflicts,
    ruleConflicts: foodRuleConflicts(items, foods, restrictions),
  };
};

export type PublishError =
  | { code: 'PLAN_NOT_FOUND' }
  | { code: 'PLAN_NOT_PUBLISHABLE'; status: string }
  | { code: 'PLAN_CHANGED' }
  | { code: 'PLAN_EMPTY' }
  | { code: 'REVIEW_REQUIRED' }
  | { code: 'ALLERGEN_CONFLICT'; conflicts: RestrictionConflict[] }
  | { code: 'FOOD_RULE_CONFLICT'; conflicts: FoodRuleConflict[] }
  | {
      code: 'DRIFT_ACK_REQUIRED';
      /** The options out of range, and meals with no option at all. */
      options: { mealIndex: number; option: number }[];
      kcalTolerancePct: number;
      macroTolerancePct: number;
    };

/**
 * An option's totals against its meal's share of the day's energy. A meal with no option shows as
 * one empty option 1; a plan without a generation has no pattern, so its options can't be checked
 * and are never in range.
 */
export type OptionDrift = {
  mealIndex: number;
  mealSlot: PlanMeal['mealSlot'];
  option: number;
  /** The meal's share × the plan's kcal; null without a generation. */
  aboutKcal: number | null;
  kcal: number;
  proteinG: number;
  fatG: number;
  carbsG: number;
  fiberG: number;
  empty: boolean;
  /** Signed whole percent off `aboutKcal` ("+7" over, "-4" under); null when there's nothing to compare. */
  offPct: number | null;
  inRange: boolean;
};

const optionFiberKey = (mealIndex: number, option: number) => `${mealIndex}:${option}`;

/** Each option's fiber from the catalog (items carry no fiber), in one aggregate query. */
export const planFiberByOption = async (
  db: DbOrTx,
  planId: string,
): Promise<Map<string, number>> => {
  const rows = await db
    .select({
      mealIndex: s.mealPlanItems.mealIndex,
      day: s.mealPlanItems.day,
      fiberG: sql<number>`sum(${s.mealPlanItems.portionGrams}::float8 * (${s.foods.per100g}->>'fiberG')::float8 / 100)::float8`,
    })
    .from(s.mealPlanItems)
    .innerJoin(s.foods, eq(s.foods.id, s.mealPlanItems.foodId))
    .where(eq(s.mealPlanItems.planId, planId))
    .groupBy(s.mealPlanItems.mealIndex, s.mealPlanItems.day);
  return new Map(rows.map((r) => [optionFiberKey(r.mealIndex, r.day), r.fiberG]));
};

export type PlanDrift = {
  kcalTolerancePct: number;
  macroTolerancePct: number;
  /** Every option of every meal, in meal order then option order. */
  options: OptionDrift[];
  optionsInRange: number;
};

/**
 * The rule publish applies: an option is in range when its kcal are within `kcalTolerancePct` of its
 * meal's share of the day's kcal (Plan design 5.5) and each targeted macro within `macroTolerancePct`
 * of the meal's macro target. Meal targets come from the engine (`mealTargets`): the equal share of
 * each macro, except a snack, which has its own macro shape while the main meals share the rest.
 * A meal with no option is off, so publish asks for the acknowledgement.
 */
export const planDrift = (
  plan: { targets: s.PlanTargets; mealCount: 3 | 4 | 5 | null },
  items: readonly {
    day: number;
    mealIndex: number;
    mealSlot: PlanMeal['mealSlot'];
    macros: s.ItemMacros;
  }[],
  { kcalTolerancePct, macroTolerancePct }: Tolerances,
  fiberByOption: ReadonlyMap<string, number> = new Map(),
): PlanDrift => {
  // The targets the engine aims each meal at (core `mealTargets`), checked with the engine's band.
  // The default template for the plan's meal count: generation passes no `SolverConfig.template`.
  // A kitchen template (ADR-0024) must be stored with the plan and read here, or publish would
  // measure a different template than the engine solved.
  const goals =
    plan.mealCount === null ? [] : mealTargets(MEAL_TEMPLATES[plan.mealCount], plan.targets);
  const pattern = planMeals(plan);
  const meals: {
    mealIndex: number;
    mealSlot: PlanMeal['mealSlot'];
    aboutKcal: number | null;
  }[] =
    pattern.length > 0
      ? pattern
      : [...new Map(items.map((i) => [i.mealIndex, i.mealSlot] as const))]
          .sort(([a], [b]) => a - b)
          .map(([mealIndex, mealSlot]) => ({ mealIndex, mealSlot, aboutKcal: null }));
  const options = meals.flatMap(({ mealIndex, mealSlot, aboutKcal }): OptionDrift[] => {
    const ofMeal = items.filter((i) => i.mealIndex === mealIndex);
    const numbers = [...new Set(ofMeal.map((i) => i.day))].sort((a, b) => a - b);
    return (numbers.length > 0 ? numbers : [1]).map((option) => {
      const own = ofMeal.filter((i) => i.day === option);
      const goal = goals[mealIndex];
      const kcal = own.reduce((sum, i) => sum + i.macros.kcal, 0);
      const proteinG = own.reduce((sum, i) => sum + i.macros.proteinG, 0);
      const fatG = own.reduce((sum, i) => sum + i.macros.fatG, 0);
      const carbsG = own.reduce((sum, i) => sum + i.macros.carbsG, 0);
      const empty = own.length === 0;
      // Nothing to compare an empty option, or a meal without a pattern, against.
      const about = empty || aboutKcal === null || aboutKcal <= 0 ? null : aboutKcal;
      return {
        mealIndex,
        mealSlot,
        option,
        aboutKcal,
        kcal,
        proteinG,
        fatG,
        carbsG,
        fiberG: fiberByOption.get(optionFiberKey(mealIndex, option)) ?? 0,
        empty,
        // Off the unrounded target, as `inRange` measures it ("about N kcal" is only the label).
        offPct:
          about === null || goal === undefined
            ? null
            : Math.round(((kcal - goal.kcal) / goal.kcal) * 100),
        inRange:
          about !== null &&
          goal !== undefined &&
          withinBand({ kcal, proteinG, fatG, carbsG }, goal, {
            kcalTolerancePct,
            macroTolerancePct,
          }),
      };
    });
  });
  return {
    kcalTolerancePct,
    macroTolerancePct,
    options,
    optionsInRange: options.filter((o) => o.inRange).length,
  };
};

export const planDriftReport = async (
  db: DbOrTx,
  { plan, items }: Pick<PlanWithItems, 'plan' | 'items'>,
  tolerances: Tolerances,
) => {
  const [fiberByOption, { ruleConflicts, ...allergens }] = await Promise.all([
    planFiberByOption(db, plan.id),
    planRestrictionCheck(db, plan, items),
  ]);
  return {
    planId: plan.id,
    ...planDrift(plan, items, tolerances, fiberByOption),
    allergens,
    ruleConflicts,
  };
};

export const publishPlan = async (
  db: Db,
  principal: { userId: string; coachId: string },
  planId: string,
  options: PublishOptions,
  tolerances: { kcalTolerancePct: number; macroTolerancePct: number },
): Promise<Result<typeof s.mealPlans.$inferSelect, PublishError>> => {
  if (!options.reviewed) {
    return err({ code: 'REVIEW_REQUIRED' });
  }

  const published = await db.transaction(
    async (tx): Promise<Result<typeof s.mealPlans.$inferSelect, PublishError>> => {
      await lockPlan(tx, planId);
      const withItems = await getPlanWithItems(tx, planId);
      if (!withItems) return err({ code: 'PLAN_NOT_FOUND' });
      const { plan, items } = withItems;
      if (plan.status !== 'DRAFT' && plan.status !== 'NEEDS_REVIEW') {
        return err({ code: 'PLAN_NOT_PUBLISHABLE', status: plan.status });
      }
      if (options.shown !== undefined && !sameShownPlan(options.shown, items)) {
        return err({ code: 'PLAN_CHANGED' });
      }
      // A plan with no items at all can't be published, even with the drift acknowledgement.
      if (items.length === 0) return err({ code: 'PLAN_EMPTY' });

      // Publish checks the plan against the client's current dietary profile; no acknowledgement
      // overrides it.
      const { conflicts, ruleConflicts } = await planRestrictionCheck(tx, plan, items);
      if (conflicts.length > 0) return err({ code: 'ALLERGEN_CONFLICT', conflicts });
      if (ruleConflicts.length > 0) {
        return err({ code: 'FOOD_RULE_CONFLICT', conflicts: ruleConflicts });
      }

      // Options out of range, and meals with none (O17).
      const drift = planDrift(plan, items, tolerances)
        .options.filter((o) => !o.inRange)
        .map((o) => ({ mealIndex: o.mealIndex, option: o.option }));
      if (drift.length > 0 && options.acknowledgeDrift !== true) {
        return err({
          code: 'DRIFT_ACK_REQUIRED',
          options: drift,
          kcalTolerancePct: tolerances.kcalTolerancePct,
          macroTolerancePct: tolerances.macroTolerancePct,
        });
      }

      // The new live version replaces the old one, and any older version waiting for review.
      await tx
        .update(s.mealPlans)
        .set({ status: 'SUPERSEDED' })
        .where(
          and(
            eq(s.mealPlans.clientId, plan.clientId),
            inArray(s.mealPlans.status, ['PUBLISHED', 'NEEDS_REVIEW']),
            ne(s.mealPlans.id, planId),
          ),
        );
      const closedDrafts = await tx
        .update(s.mealPlans)
        .set({ status: 'ARCHIVED' })
        .where(
          and(
            eq(s.mealPlans.clientId, plan.clientId),
            eq(s.mealPlans.status, 'DRAFT'),
            lt(s.mealPlans.version, plan.version),
          ),
        )
        .returning({ id: s.mealPlans.id, version: s.mealPlans.version });
      const [row] = await tx
        .update(s.mealPlans)
        .set({ status: 'PUBLISHED', publishedAt: nowIso() })
        .where(eq(s.mealPlans.id, planId))
        .returning();
      if (!row) throw new Error('publish failed');

      const [editEvent] = await tx
        .select({ id: s.aiFeedbackEvents.id })
        .from(s.aiFeedbackEvents)
        .where(
          and(
            eq(s.aiFeedbackEvents.planId, planId),
            inArray(s.aiFeedbackEvents.kind, ['EDIT', 'SWAP']),
            plan.generationId === null
              ? undefined
              : or(
                  isNull(s.aiFeedbackEvents.generationId),
                  eq(s.aiFeedbackEvents.generationId, plan.generationId),
                ),
          ),
        )
        .limit(1);

      if (!editEvent) {
        const day1Foods = items
          .filter((i) => i.day === 1)
          .map((i) => ({ foodId: i.foodId, slot: i.mealSlot }));
        await tx.insert(s.aiFeedbackEvents).values({
          planId,
          coachId: principal.coachId,
          ...(plan.generationId !== null ? { generationId: plan.generationId } : {}),
          kind: 'PUBLISH_UNCHANGED',
          payload: { foods: day1Foods },
        });
      }

      await writeAudit(tx, {
        actorUserId: principal.userId,
        actorRole: 'COACH',
        action: 'plan.publish',
        resourceType: 'meal_plan',
        resourceId: planId,
        after: {
          version: row.version,
          reviewed: true,
          acknowledgeDrift: options.acknowledgeDrift === true,
          driftedOptions: drift,
          publishSignal: editEvent ? 'EDITED' : 'PUBLISH_UNCHANGED',
          closedDrafts,
        },
      });
      await options.markSaved?.(tx);
      return ok(row);
    },
  );
  if (!published.ok) return published;

  await notify(db, {
    recipientUserId: principal.userId,
    type: 'PLAN_PUBLISHED',
    payload: { clientId: published.value.clientId, planId, version: published.value.version },
    deepLink: `/clients/${published.value.clientId}/plan`,
  });

  return published;
};

type MeasuredItem = typeof s.mealPlanItems.$inferSelect & { unit: PortionUnit; amount: number };

export type PlanDiffEntry = {
  mealIndex: number;
  option: number;
  slot: string;
  foodId: string;
  foodName: string;
  kind: 'portion' | 'added' | 'removed';
  unit: PortionUnit;
  fromGrams?: number;
  fromAmount?: number;
  toGrams?: number;
  toAmount?: number;
  kcalDelta: number;
};

/** Structured diff between two plans' items — the adjustment-review payload. */
export const diffPlanItems = (
  before: readonly MeasuredItem[],
  after: readonly MeasuredItem[],
  foodNames: ReadonlyMap<string, string>,
): PlanDiffEntry[] => {
  const key = (i: typeof s.mealPlanItems.$inferSelect) =>
    `${i.mealIndex}:${i.mealSlot}:${i.day}:${i.foodId}`;
  const beforeMap = new Map(before.map((i) => [key(i), i]));
  const afterMap = new Map(after.map((i) => [key(i), i]));
  const entries: PlanDiffEntry[] = [];
  const at = (i: MeasuredItem) => ({
    mealIndex: i.mealIndex,
    option: i.day,
    slot: i.mealSlot,
    unit: i.unit,
  });

  for (const [k, b] of beforeMap) {
    const a = afterMap.get(k);
    if (a === undefined) {
      entries.push({
        ...at(b),
        foodId: b.foodId,
        foodName: foodNames.get(b.foodId) ?? 'unknown',
        kind: 'removed',
        fromGrams: b.portionGrams,
        fromAmount: b.amount,
        kcalDelta: -b.macros.kcal,
      });
    } else if (Math.abs(a.portionGrams - b.portionGrams) > 0.01) {
      entries.push({
        ...at(b),
        foodId: b.foodId,
        foodName: foodNames.get(b.foodId) ?? 'unknown',
        kind: 'portion',
        fromGrams: b.portionGrams,
        fromAmount: b.amount,
        toGrams: a.portionGrams,
        toAmount: a.amount,
        kcalDelta: a.macros.kcal - b.macros.kcal,
      });
    }
  }
  for (const [k, a] of afterMap) {
    if (!beforeMap.has(k)) {
      entries.push({
        ...at(a),
        foodId: a.foodId,
        foodName: foodNames.get(a.foodId) ?? 'unknown',
        kind: 'added',
        toGrams: a.portionGrams,
        toAmount: a.amount,
        kcalDelta: a.macros.kcal,
      });
    }
  }
  return entries.sort((x, y) => x.mealIndex - y.mealIndex || x.option - y.option);
};

/** A version's items against the client's live version; without a live version, no entries. */
export const diffAgainstLive = async (
  db: Db,
  plan: { id: string; clientId: string },
  items: readonly (MeasuredItem & { foodName: string })[],
) => {
  const [live] = await db
    .select({ id: s.mealPlans.id, version: s.mealPlans.version })
    .from(s.mealPlans)
    .where(and(eq(s.mealPlans.clientId, plan.clientId), eq(s.mealPlans.status, 'PUBLISHED')));
  if (!live) return { planId: plan.id, live: null, entries: [] };
  const liveWithItems = await getPlanWithItems(db, live.id);
  if (!liveWithItems) throw new Error(`diffAgainstLive: live plan ${live.id} vanished`);
  const names = new Map([...liveWithItems.items, ...items].map((i) => [i.foodId, i.foodName]));
  return { planId: plan.id, live, entries: diffPlanItems(liveWithItems.items, items, names) };
};
