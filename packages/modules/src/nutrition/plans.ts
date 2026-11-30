import { and, asc, count, desc, eq, gte, inArray, ne, sql, type SQL } from 'drizzle-orm';
import { DateTime } from 'luxon';
import {
  narrate,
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
  solveMeal,
  solveWeek,
  type MacroTargets,
  type NutritionRefusal,
  type SolvedDay,
  type SolverError,
} from '@gymos/core/nutrition';
import { iso, nowIso, schema as s, toStrictIso, type Db, type DbOrTx } from '@gymos/db';
import { notify } from '../notifications';
import { writeAudit } from '../shared/audit';
import { weeklyDeltaKgFromManifest, type TenantManifest } from '../tenancy';
import { getActiveInstructions } from './coach-instructions';
import { getActiveProfile, restrictedAllergenCodes } from './dietary';
import { candidatesForRestrictions, foodsById } from './foods';
import { applyPlanOps, PatchAllergenConflict, PatchFoodMissing, type PlanOp } from './plan-ops';

export type { PlanOp } from './plan-ops';

export type GenerateError =
  | { code: 'CLIENT_NOT_FOUND' }
  | { code: 'NO_ACTIVE_GOAL' }
  | { code: 'CLIENT_PROFILE_INCOMPLETE'; missing: string[] }
  | { code: 'BLOCKED_REQUIRES_OVERRIDE'; reasons: string[] }
  | { code: 'NUTRITION_REFUSAL'; refusal: NutritionRefusal }
  | { code: 'SOLVER_FAILED'; error: SolverError }
  | { code: 'ALLERGEN_POSTCHECK_FAILED'; foodId: string; allergen: string }
  | { code: 'QUOTA_EXCEEDED'; limit: number; used: number };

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
  ai: AiConfig;
  /** Client-supplied key; same key+client SUCCEEDED within 24h returns that plan. */
  idempotencyKey?: string;
};

/** Safety gates run in code, before anything else (spec §11). */
const safetyGateReasons = (
  client: typeof s.clients.$inferSelect,
  restrictions: readonly { type: string }[],
): string[] => {
  const reasons: string[] = [];
  if (client.dob !== null) {
    const age = Math.abs(DateTime.fromISO(client.dob).diffNow('years').years);
    if (age < 16) reasons.push('UNDER_16');
  }
  if (client.medicalFlags?.pregnant === true) reasons.push('PREGNANCY');
  if (restrictions.some((r) => r.type === 'MEDICAL')) reasons.push('MEDICAL_RESTRICTION');
  return reasons;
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
        return ok({
          plan: withItems.plan,
          items: withItems.items,
          generationId: prior.id,
        });
      }
    }
  }

  // Monthly SUCCEEDED quota (UTC calendar month, tenant-wide).
  const monthStart = iso(DateTime.utc().startOf('month'));
  const [quotaRow] = await db
    .select({ used: count() })
    .from(s.planGenerations)
    .where(
      and(eq(s.planGenerations.status, 'SUCCEEDED'), gte(s.planGenerations.createdAt, monthStart)),
    );
  const used = quotaRow?.used ?? 0;
  const limit = manifest.aiConfig.monthlyGenerationQuota;
  if (used >= limit) {
    return err({ code: 'QUOTA_EXCEEDED', limit, used });
  }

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
      .where(and(eq(s.vitals.clientId, clientId), sql`${s.vitals.weightKg} is not null`))
      .orderBy(desc(s.vitals.recordedAt))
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
  const [generation] = await db
    .insert(s.planGenerations)
    .values({
      clientId,
      outletId: client.outletId,
      coachId: principal.coachId,
      kind: options.kind,
      status: 'RUNNING',
      inputs: {
        sex: client.sex,
        preset: goal.preset,
        rate: goal.rate,
        targets,
        restrictionCodes: restrictions.map((r) => r.code),
        ...(options.checkInId !== undefined ? { checkInId: options.checkInId } : {}),
      },
      config: {
        mealCount,
        kcalTolerancePct: manifest.aiConfig.kcalTolerancePct,
        macroTolerancePct: manifest.aiConfig.macroTolerancePct,
        budgetTier: manifest.aiConfig.budgetTier,
        prepTimeCeilingMin: manifest.aiConfig.prepTimeCeilingMin,
        aiMode: options.ai.mode,
        weekMode: manifest.aiConfig.weekMode,
        weekTemplateCount: manifest.aiConfig.weekTemplateCount,
        promptVersion: options.ai.promptVersion ?? null,
        adapterVersion: options.ai.adapterVersion ?? null,
        idempotencyKey: options.idempotencyKey ?? null,
      },
      ...(options.override
        ? {
            override: { byUserId: principal.userId, reason: options.override.reason, at: nowIso() },
          }
        : {}),
    })
    .returning();
  if (!generation) throw new Error('generation insert failed');

  const fail = async (status: 'FAILED' | 'REJECTED', error: GenerateError) => {
    await db
      .update(s.planGenerations)
      .set({ status, validation: { error } })
      .where(eq(s.planGenerations.id, generation.id));
    return err(error);
  };

  const candidates = await candidatesForRestrictions(db, restrictions, manifest, {
    goalPreset: goal.preset,
    clientId,
    varietyLookback: 3,
  });
  const solved = solveWeek(
    targets,
    candidates,
    {
      mealCount,
      kcalTolerancePct: manifest.aiConfig.kcalTolerancePct,
      macroTolerancePct: manifest.aiConfig.macroTolerancePct,
      seed: generation.id,
    },
    manifest.aiConfig.weekMode,
    manifest.aiConfig.weekTemplateCount,
  );
  if (!solved.ok) {
    return fail('FAILED', { code: 'SOLVER_FAILED', error: solved.error });
  }

  // 4. Independent second allergen check on the final composition.
  const allItems = solved.value.flatMap((d) => d.meals.flatMap((m) => m.items));
  const foodMap = await foodsById(db, [...new Set(allItems.map((i) => i.foodId))]);
  const postCheck = assertNoRestrictedFoods(
    allItems,
    foodMap,
    restrictedAllergenCodes(restrictions),
  );
  if (!postCheck.ok) {
    return fail('REJECTED', {
      code: 'ALLERGEN_POSTCHECK_FAILED',
      foodId: postCheck.error.foodId,
      allergen: postCheck.error.allergen,
    });
  }

  // 5. Layer 3 — language only for the template day; clone names onto all days.
  const templateDay = solved.value[0];
  if (!templateDay) {
    return fail('FAILED', {
      code: 'SOLVER_FAILED',
      error: { code: 'SOLVER_INFEASIBLE', detail: 'empty template', bestErrorPct: 1 },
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
    ...options.ai,
    ...(coachInstructions ? { coachAddendum: coachInstructions.plainText } : {}),
  };

  const narrative = await narrate(
    {
      locale: manifest.locales.default,
      cuisineContext: manifest.aiConfig.cuisineContext,
      verbosity: manifest.aiConfig.verbosity,
      days: [
        {
          day: 1,
          meals: templateDay.meals.map((m) => ({
            slot: m.slot,
            items: m.items.map((i) => ({ foodName: i.foodName, grams: i.portionGrams })),
          })),
        },
      ],
    },
    aiWithCoachAddendum,
    { cache: llmCache, expectedMealCount: templateDay.meals.length },
  );
  const templateMealNames = templateDay.meals.map(
    (meal, mealIdx) => narrative.output.days[0]?.meals[mealIdx]?.name ?? `${meal.slot}, day 1`,
  );

  // 6. Persist plan + items + audit trail atomically.
  const planId = await db.transaction(async (tx) => {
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
          .set({ targets, generationId: generation.id })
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
          })
          .returning();
    if (!plan) throw new Error('plan write failed');

    const itemRows = solved.value.flatMap((day: SolvedDay) =>
      day.meals.flatMap((meal, mealIdx) =>
        meal.items.map((item, position) => ({
          planId: plan.id,
          day: day.day,
          mealIndex: meal.mealIndex,
          mealSlot: meal.slot,
          mealName: templateMealNames[mealIdx] ?? `${meal.slot}, day ${day.day}`,
          foodId: item.foodId,
          portionGrams: item.portionGrams,
          macros: item.macros,
          macrosSource: 'food_db' as const,
          prepNotes: null,
          position,
        })),
      ),
    );
    await tx.insert(s.mealPlanItems).values(itemRows);

    await tx
      .update(s.planGenerations)
      .set({
        status: 'SUCCEEDED',
        planId: plan.id,
        modelId: narrative.modelId,
        adapterVersion: narrative.adapterVersion,
        rawLlmOutput: narrative.rawLlmOutput,
        latencyMs: Date.now() - started,
        validation: {
          allergenPostCheck: 'passed',
          fellBack: narrative.fellBack,
          cacheHit: narrative.cacheHit,
          guardrail: narrative.guardrail,
          promptVersion: narrative.promptVersion,
          circuitOpen: narrative.circuitOpen,
          inputHashHex: narrative.inputHash?.toString('hex') ?? null,
          dayTotals: solved.value.map((d) => d.totals),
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
      })
      .where(eq(s.planGenerations.id, generation.id));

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

    return plan.id;
  });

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

export const getPlanWithItems = async (db: DbOrTx, planId: string) => {
  const [plan] = await selectPlans(db, eq(s.mealPlans.id, planId));
  if (!plan) return null;
  const rows = await db
    .select({ item: s.mealPlanItems, foodName: s.foods.name })
    .from(s.mealPlanItems)
    .innerJoin(s.foods, eq(s.foods.id, s.mealPlanItems.foodId))
    .where(eq(s.mealPlanItems.planId, planId))
    .orderBy(
      asc(s.mealPlanItems.day),
      asc(s.mealPlanItems.mealIndex),
      asc(s.mealPlanItems.position),
    );
  return { plan, items: rows.map(({ item, foodName }) => ({ ...item, foodName })) };
};

export type DietPlanPdfError = { code: 'PLAN_NOT_FOUND' };

/** One Breakfast/Lunch option block for the locked PDF template. */
export type DietPlanPdfOption = {
  /** e.g. "Option 1" — omit/blank to skip the title line. */
  title: string;
  /** Item lines without the leading bullet (renderer adds "•  "). */
  items: string[];
};

/**
 * Inputs for the locked diet-plan PDF template.
 * `clientName` and `coachName` are rendered exactly as provided.
 */
export type DietPlanPdfData = {
  clientName: string;
  coachName: string;
  motivation?: string;
  hydration?: string;
  breakfast: DietPlanPdfOption[];
  lunch: DietPlanPdfOption[];
  dinner: string[];
  notes?: string[];
};

type PlanItemRow = NonNullable<Awaited<ReturnType<typeof getPlanWithItems>>>['items'][number];

const formatItemLine = (portionGrams: number, foodName: string): string =>
  `${Math.round(portionGrams)} g ${foodName}`;

const itemsForDaySlot = (
  items: readonly PlanItemRow[],
  day: number,
  slot: PlanItemRow['mealSlot'],
): string[] => {
  const dayItems = items.filter((i) => i.day === day && i.mealSlot === slot);
  if (dayItems.length === 0) return [];
  const mealIndex = dayItems.reduce((a, b) => (a.mealIndex <= b.mealIndex ? a : b)).mealIndex;
  return dayItems
    .filter((i) => i.mealIndex === mealIndex)
    .sort((a, b) => a.position - b.position)
    .map((i) => formatItemLine(i.portionGrams, i.foodName));
};

const optionsForSlot = (
  items: readonly PlanItemRow[],
  slot: 'breakfast' | 'lunch',
): DietPlanPdfOption[] => {
  const options: DietPlanPdfOption[] = [];
  const day1 = itemsForDaySlot(items, 1, slot);
  if (day1.length > 0) options.push({ title: 'Option 1', items: day1 });
  const day2 = itemsForDaySlot(items, 2, slot);
  if (day2.length > 0) options.push({ title: 'Option 2', items: day2 });
  // Single option: drop the title so the section reads like a flat list.
  if (options.length === 1) {
    const only = options[0];
    if (only) return [{ title: '', items: only.items }];
  }
  return options;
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
    breakfast: optionsForSlot(withItems.items, 'breakfast'),
    lunch: optionsForSlot(withItems.items, 'lunch'),
    dinner: itemsForDaySlot(withItems.items, 1, 'dinner'),
    notes: ['You can have green tea or black coffee without sugar anytime.'],
  });
};

export type PatchError =
  | { code: 'PLAN_NOT_FOUND' }
  | { code: 'PLAN_NOT_EDITABLE'; status: string }
  | { code: 'ITEM_NOT_FOUND'; itemId: string }
  | { code: 'FOOD_NOT_FOUND'; foodId: string }
  | { code: 'ALLERGEN_CONFLICT'; foodId: string; allergen: string }
  | { code: 'DAY_NOT_FOUND'; day: number };

/** Coach edits — food_db macros from catalog; override-macros is audited coach judgment. */
export const patchPlan = async (
  db: Db,
  principal: { userId: string; coachId: string },
  planId: string,
  ops: PlanOp[],
): Promise<Result<NonNullable<Awaited<ReturnType<typeof getPlanWithItems>>>, PatchError>> => {
  const existing = await getPlanWithItems(db, planId);
  if (!existing) return err({ code: 'PLAN_NOT_FOUND' });
  if (existing.plan.status !== 'DRAFT' && existing.plan.status !== 'NEEDS_REVIEW') {
    return err({ code: 'PLAN_NOT_EDITABLE', status: existing.plan.status });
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
    await applyPlanOps(db, principal, planId, existing.items, ops);
  } catch (error) {
    if (error instanceof PatchFoodMissing) {
      return err({ code: 'FOOD_NOT_FOUND', foodId: error.foodId });
    }
    if (error instanceof PatchAllergenConflict) {
      return err({ code: 'ALLERGEN_CONFLICT', foodId: error.foodId, allergen: error.allergen });
    }
    throw error;
  }

  const updated = await getPlanWithItems(db, planId);
  if (!updated) return err({ code: 'PLAN_NOT_FOUND' });
  return ok(updated);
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
    const [plan] = await tx
      .select({ status: s.mealPlans.status, version: s.mealPlans.version })
      .from(s.mealPlans)
      .where(eq(s.mealPlans.id, planId))
      .for('update');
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
  | { code: 'PLAN_NOT_EDITABLE'; status: string }
  | { code: 'MEAL_NOT_FOUND'; day: number; mealIndex: number }
  | { code: 'SOLVER_FAILED'; error: SolverError }
  | { code: 'ALLERGEN_POSTCHECK_FAILED'; foodId: string; allergen: string };

/**
 * Regenerate a single meal in isolation — no other meal, day, or plan is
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
  day: number,
  mealIndex: number,
): Promise<
  Result<NonNullable<Awaited<ReturnType<typeof getPlanWithItems>>>, RegenerateMealError>
> => {
  const existing = await getPlanWithItems(db, planId);
  if (!existing) return err({ code: 'PLAN_NOT_FOUND' });
  if (existing.plan.status !== 'DRAFT' && existing.plan.status !== 'NEEDS_REVIEW') {
    return err({ code: 'PLAN_NOT_EDITABLE', status: existing.plan.status });
  }

  const dayItems = existing.items.filter((i) => i.day === day);
  // The generation's pattern, not the day's: a day missing a meal would pick the wrong template.
  // Any meal of the pattern can be regenerated, an empty one included.
  const { mealCount } = existing.plan;
  const template = mealCount === null ? undefined : MEAL_TEMPLATES[mealCount][mealIndex];
  if (!template || mealCount === null) return err({ code: 'MEAL_NOT_FOUND', day, mealIndex });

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
  // Same recovery policy as `solveDayWithRecovery`: excluding foods already
  // used that day can make one seed miss tolerance; retry with `:rN`.
  const regenSeed = `${existing.plan.generationId ?? planId}:regen:${day}:${mealIndex}:${DateTime.utc().toMillis()}`;
  const mealSolverConfig = {
    mealCount,
    kcalTolerancePct: manifest.aiConfig.kcalTolerancePct,
    macroTolerancePct: manifest.aiConfig.macroTolerancePct,
    seed: regenSeed,
  };
  let solved = solveMeal(
    mealIndex,
    template,
    existing.plan.targets,
    candidates,
    mealSolverConfig,
    usedElsewhereThatDay,
  );
  for (let recovery = 0; !solved.ok && recovery < 8; recovery += 1) {
    if (solved.error.code !== 'SOLVER_INFEASIBLE') {
      return err({ code: 'SOLVER_FAILED', error: solved.error });
    }
    solved = solveMeal(
      mealIndex,
      template,
      existing.plan.targets,
      candidates,
      { ...mealSolverConfig, seed: `${regenSeed}:r${recovery}` },
      usedElsewhereThatDay,
    );
  }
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

  await db.transaction(async (tx) => {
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
  });

  const updated = await getPlanWithItems(db, planId);
  if (!updated) return err({ code: 'PLAN_NOT_FOUND' });
  return ok(updated);
};

export type PublishOptions = {
  reviewed: boolean;
  acknowledgeDrift?: boolean;
};

/** An item whose food carries an allergen of the client's current dietary profile. */
export type RestrictionConflict = {
  itemId: string;
  foodId: string;
  foodName: string;
  day: number;
  mealIndex: number;
  allergen: string;
};

/**
 * The plan's items checked against the client's current dietary profile, with the same post-solve
 * check generation uses, item by item so every conflicting item is named. `solvedWith` is the
 * restriction codes the generation filtered the catalog on before solving.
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
  const checkedAgainst = restrictedAllergenCodes(profile?.restrictions ?? []);
  const conflicts = items.flatMap((item): RestrictionConflict[] => {
    const check = assertNoRestrictedFoods([item], foods, checkedAgainst);
    if (check.ok) return [];
    const { id: itemId, foodId, foodName, day, mealIndex } = item;
    return [{ itemId, foodId, foodName, day, mealIndex, allergen: check.error.allergen }];
  });
  const codes = generation?.inputs.restrictionCodes;
  return {
    solvedWith: Array.isArray(codes)
      ? codes.filter((c): c is string => typeof c === 'string')
      : null,
    checkedAgainst,
    conflicts,
  };
};

export type PublishError =
  | { code: 'PLAN_NOT_FOUND' }
  | { code: 'PLAN_NOT_PUBLISHABLE'; status: string }
  | { code: 'PLAN_EMPTY' }
  | { code: 'REVIEW_REQUIRED' }
  | { code: 'ALLERGEN_CONFLICT'; conflicts: RestrictionConflict[] }
  | {
      code: 'DRIFT_ACK_REQUIRED';
      days: number[];
      kcalTolerancePct: number;
      macroTolerancePct: number;
    };

export type DayTotals = {
  day: number;
  kcal: number;
  proteinG: number;
  fatG: number;
  carbsG: number;
};

/**
 * A day's totals against the plan's targets. A day with no items is off target (O17). Fiber is
 * shown against its target but isn't part of the band.
 */
export type DayDrift = DayTotals & { fiberG: number; empty: boolean; inBand: boolean };

/** Each day's fiber from the catalog (items carry no fiber), in one aggregate query. */
export const planFiberByDay = async (db: Db, planId: string): Promise<Map<number, number>> => {
  const rows = await db
    .select({
      day: s.mealPlanItems.day,
      fiberG: sql<number>`sum(${s.mealPlanItems.portionGrams}::float8 * (${s.foods.per100g}->>'fiberG')::float8 / 100)::float8`,
    })
    .from(s.mealPlanItems)
    .innerJoin(s.foods, eq(s.foods.id, s.mealPlanItems.foodId))
    .where(eq(s.mealPlanItems.planId, planId))
    .groupBy(s.mealPlanItems.day);
  return new Map(rows.map((r) => [r.day, r.fiberG]));
};

export type PlanDrift = {
  kcalTolerancePct: number;
  macroTolerancePct: number;
  /** Days 1–7, the solver's week, in order. */
  days: DayDrift[];
  daysInBand: number;
};

const pctOff = (value: number, target: number): number => Math.abs((value - target) / target) * 100;

/** The drift rule publish applies: kcal within its tolerance, each targeted macro within its. */
export const planDrift = (
  targets: s.PlanTargets,
  items: readonly { day: number; macros: s.ItemMacros }[],
  { kcalTolerancePct, macroTolerancePct }: { kcalTolerancePct: number; macroTolerancePct: number },
  fiberByDay: ReadonlyMap<number, number> = new Map(),
): PlanDrift => {
  const macroInBand = (value: number, target: number) =>
    target <= 0 || pctOff(value, target) <= macroTolerancePct;
  const days = [1, 2, 3, 4, 5, 6, 7].map((day): DayDrift => {
    const dayItems = items.filter((i) => i.day === day);
    const totals = {
      day,
      kcal: dayItems.reduce((sum, i) => sum + i.macros.kcal, 0),
      proteinG: dayItems.reduce((sum, i) => sum + i.macros.proteinG, 0),
      fatG: dayItems.reduce((sum, i) => sum + i.macros.fatG, 0),
      carbsG: dayItems.reduce((sum, i) => sum + i.macros.carbsG, 0),
    };
    const empty = dayItems.length === 0;
    const inBand =
      !empty &&
      pctOff(totals.kcal, targets.kcal) <= kcalTolerancePct &&
      macroInBand(totals.proteinG, targets.proteinG) &&
      macroInBand(totals.fatG, targets.fatG) &&
      macroInBand(totals.carbsG, targets.carbsG);
    // A day without items has no fiber.
    return { ...totals, fiberG: fiberByDay.get(day) ?? 0, empty, inBand };
  });
  return {
    kcalTolerancePct,
    macroTolerancePct,
    days,
    daysInBand: days.filter((d) => d.inBand).length,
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
      const [owner] = await tx
        .select({ clientId: s.mealPlans.clientId })
        .from(s.mealPlans)
        .where(eq(s.mealPlans.id, planId));
      if (!owner) return err({ code: 'PLAN_NOT_FOUND' });
      // Locks the client's row, as putProfile does: publishes and dietary profile writes for one
      // client run one after the other, so the checks and the status change below see one profile
      // and one set of versions. NO KEY UPDATE, because two of these exclude each other while a
      // foreign-key insert pointing at the client (a new plan version) doesn't wait on it.
      await tx
        .select({ id: s.clients.id })
        .from(s.clients)
        .where(eq(s.clients.id, owner.clientId))
        .for('no key update');

      const withItems = await getPlanWithItems(tx, planId);
      if (!withItems) return err({ code: 'PLAN_NOT_FOUND' });
      const { plan, items } = withItems;
      if (plan.status !== 'DRAFT' && plan.status !== 'NEEDS_REVIEW') {
        return err({ code: 'PLAN_NOT_PUBLISHABLE', status: plan.status });
      }
      // A plan with no items at all can't be published, even with the drift acknowledgement.
      if (items.length === 0) return err({ code: 'PLAN_EMPTY' });

      // Publish checks the plan against the client's current dietary profile; no acknowledgement
      // overrides it.
      const { conflicts } = await planRestrictionCheck(tx, plan, items);
      if (conflicts.length > 0) return err({ code: 'ALLERGEN_CONFLICT', conflicts });

      // Off-target days, empty ones included (O17).
      const drift = planDrift(plan.targets, items, tolerances)
        .days.filter((d) => !d.inBand)
        .map((d) => d.day);
      if (drift.length > 0 && options.acknowledgeDrift !== true) {
        return err({
          code: 'DRIFT_ACK_REQUIRED',
          days: drift,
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
          driftedDays: drift,
          publishSignal: editEvent ? 'EDITED' : 'PUBLISH_UNCHANGED',
        },
      });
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

export type PlanDiffEntry = {
  day: number;
  slot: string;
  foodId: string;
  foodName: string;
  kind: 'portion' | 'added' | 'removed';
  fromGrams?: number;
  toGrams?: number;
  kcalDelta: number;
};

/** Structured diff between two plans' items — the adjustment-review payload. */
export const diffPlanItems = (
  before: readonly (typeof s.mealPlanItems.$inferSelect)[],
  after: readonly (typeof s.mealPlanItems.$inferSelect)[],
  foodNames: ReadonlyMap<string, string>,
): PlanDiffEntry[] => {
  const key = (i: typeof s.mealPlanItems.$inferSelect) => `${i.day}:${i.mealSlot}:${i.foodId}`;
  const beforeMap = new Map(before.map((i) => [key(i), i]));
  const afterMap = new Map(after.map((i) => [key(i), i]));
  const entries: PlanDiffEntry[] = [];

  for (const [k, b] of beforeMap) {
    const a = afterMap.get(k);
    if (a === undefined) {
      entries.push({
        day: b.day,
        slot: b.mealSlot,
        foodId: b.foodId,
        foodName: foodNames.get(b.foodId) ?? 'unknown',
        kind: 'removed',
        fromGrams: b.portionGrams,
        kcalDelta: -b.macros.kcal,
      });
    } else if (Math.abs(a.portionGrams - b.portionGrams) > 0.01) {
      entries.push({
        day: b.day,
        slot: b.mealSlot,
        foodId: b.foodId,
        foodName: foodNames.get(b.foodId) ?? 'unknown',
        kind: 'portion',
        fromGrams: b.portionGrams,
        toGrams: a.portionGrams,
        kcalDelta: a.macros.kcal - b.macros.kcal,
      });
    }
  }
  for (const [k, a] of afterMap) {
    if (!beforeMap.has(k)) {
      entries.push({
        day: a.day,
        slot: a.mealSlot,
        foodId: a.foodId,
        foodName: foodNames.get(a.foodId) ?? 'unknown',
        kind: 'added',
        toGrams: a.portionGrams,
        kcalDelta: a.macros.kcal,
      });
    }
  }
  return entries.sort((x, y) => x.day - y.day || x.slot.localeCompare(y.slot));
};

/** A version's items against the client's live version; without a live version, no entries. */
export const diffAgainstLive = async (
  db: Db,
  plan: { id: string; clientId: string },
  items: readonly (typeof s.mealPlanItems.$inferSelect & { foodName: string })[],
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
