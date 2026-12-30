import { z } from '@hono/zod-openapi';
import { RELIGIOUS_CODES } from '@gymos/core/nutrition';
import {
  isAtMostTenYearsAgo,
  isMeasuredAtInRange,
  isSignedAtInRange,
  PROGRESS_LIMIT,
  ROSTER_PAGE_SIZE,
  ROSTER_PLAN_STATUSES,
  ROSTER_SORTS,
  ROSTER_STATUS_FILTERS,
} from '@gymos/modules/coaching';
import { isKnownRestriction, MAX_PORTION_GRAMS, MAX_PORTION_KCAL } from '@gymos/modules/nutrition';
import { CURRENCY_CODES, LOCALE_CODES } from '@gymos/modules/tenancy';
import { unknownFoodRuleCode } from './problems';
import { readSignature, UnreadableSignatureError } from './signature';

/** Request/response DTOs — the OpenAPI contract source. */

export const idParam = z.object({ id: z.uuid() });
export const clientIdParam = z.object({ clientId: z.uuid() });

export const macroTargetsSchema = z.object({
  kcal: z.number(),
  proteinG: z.number(),
  fatG: z.number(),
  carbsG: z.number(),
  fiberG: z.number(),
});

const clientIntakeObject = z.object({
  signaturePngBase64: z
    .string()
    .min(40, { abort: true })
    .max(2_000_000, { abort: true })
    .superRefine(async (stored, ctx) => {
      try {
        await readSignature(stored);
      } catch (error) {
        if (!(error instanceof UnreadableSignatureError)) throw error;
        ctx.addIssue({ code: 'custom', message: 'Must be a readable PNG image' });
      }
    }),
  signedAt: z.iso
    .datetime({ offset: true, abort: true })
    .refine(isSignedAtInRange, 'Must be at most 24 hours ahead and at most 1 year ago'),
  heightDisplayUnit: z.enum(['cm', 'ft_in']).optional(),
});

/** Required e-sign payload (onboarding). */
export const signedClientIntakeSchema = clientIntakeObject.openapi('SignedClientIntake');

export const unsignedClientIntakeSchema = clientIntakeObject
  .pick({ heightDisplayUnit: true })
  .strict()
  .openapi('UnsignedClientIntake', {
    description:
      'Intake fields that need no signature. A signature is stored only by onboarding or `POST /v1/clients/{clientId}/signature`, which keep the signed answers with it.',
  });

/** A signature collected after onboarding (F7.7): the client it signed, and when. */
export const clientSignature = z
  .object({ clientId: z.uuid(), signedAt: z.string() })
  .openapi('ClientSignature');

const clientName = z
  .string()
  .trim()
  .min(1)
  .max(120)
  .refine((name) => /[\p{L}\p{N}]/u.test(name), 'Enter a name with at least one letter or number.');

export const createClientBody = z.object({
  name: clientName,
  sex: z.enum(['F', 'M']),
  dob: z.iso.date().optional(),
  phone: z.string().max(32).optional(),
  email: z.email().max(254).optional(),
  heightCm: z.number().min(100).max(305).optional(),
  activityLevel: z
    .union([z.literal(1.2), z.literal(1.375), z.literal(1.55), z.literal(1.725), z.literal(1.9)])
    .optional(),
  medicalFlags: z
    .object({
      pregnant: z.boolean().optional(),
      conditions: z.array(z.string()).optional(),
      physicianClearanceRequired: z.boolean().optional(),
    })
    .optional(),
  intake: unsignedClientIntakeSchema.optional(),
});

export const updateClientBody = createClientBody
  .partial()
  .extend({
    status: z.enum(['active', 'archived']).optional(),
  })
  .refine((body) => Object.values(body).some((value) => value !== undefined), {
    error: 'Provide at least one field to update',
  });

export const activityLevelSchema = z.union([
  z.literal(1.2),
  z.literal(1.375),
  z.literal(1.55),
  z.literal(1.725),
  z.literal(1.9),
]);

export const restrictionSchema = z.object({
  type: z.enum([
    'ALLERGY_SEVERE',
    'ALLERGY_MILD',
    'INTOLERANCE',
    'DISLIKE',
    'RELIGIOUS',
    'ETHICAL',
    'MEDICAL',
    // The one non-exclusion type (ADR-0015 D6) — boosts rank, never excludes.
    'PREFERRED',
  ]),
  code: z.string().min(1).max(80),
  note: z.string().max(500).nullish(),
});

export const onboardClientBody = z.object({
  client: z.object({
    name: clientName,
    sex: z.enum(['F', 'M']),
    dob: z.iso.date().optional(),
    phone: z.string().max(32).optional(),
    email: z.email().max(254).optional(),
    heightCm: z.number().min(100).max(305),
    activityLevel: activityLevelSchema,
    medicalFlags: z
      .object({
        pregnant: z.boolean().optional(),
        conditions: z.array(z.string()).optional(),
        physicianClearanceRequired: z.boolean().optional(),
      })
      .optional(),
    intake: signedClientIntakeSchema,
  }),
  vitals: z.object({
    weightKg: z.number().min(20).max(400),
    bodyFatPct: z.number().min(2).max(70).optional(),
    chestCm: z.number().min(30).max(220).optional(),
    waistCm: z.number().min(30).max(220).optional(),
    hipCm: z.number().min(30).max(220).optional(),
    armCm: z.number().min(10).max(90).optional(),
    armLeftCm: z.number().min(10).max(90).optional(),
    armRightCm: z.number().min(10).max(90).optional(),
    thighCm: z.number().min(20).max(120).optional(),
    thighLeftCm: z.number().min(20).max(120).optional(),
    thighRightCm: z.number().min(20).max(120).optional(),
  }),
  goal: z.object({
    preset: z.enum(['LOSE', 'GAIN', 'MAINTAIN', 'RECOMP']),
    rate: z.enum(['CONSERVATIVE', 'STANDARD', 'AGGRESSIVE']),
    startWeightKg: z.number().min(20).max(400),
    targetWeightKg: z.number().min(20).max(400),
    targetDate: z.iso.date().optional(),
    checkinWeekday: z.number().int().min(0).max(6).optional(),
    bodyFatPct: z.number().min(2).max(70).optional(),
    targetKcal: z.number().int().min(800).max(8000).optional(),
  }),
  dietary: z
    .array(
      restrictionSchema.superRefine((restriction, ctx) => {
        if (isKnownRestriction(restriction)) return;
        ctx.addIssue({
          code: 'custom',
          path: ['code'],
          message: unknownFoodRuleCode(restriction.code),
        });
      }),
    )
    .max(50)
    .optional(),
  draftId: z.uuid().optional().openapi({
    description:
      "The intake draft this finishes. It is deleted with the create and the client takes its id, so one draft makes one client. Any id that is not a live draft of the signed-in coach's answers 409 `DRAFT_GONE` and creates nothing.",
  }),
});

const looseNumber = z.number().optional();

/**
 * What an intake draft holds: the onboarding fields, every one optional, with type and length
 * checks only, so a half-typed value still saves. Unknown fields are refused, which keeps the
 * signature (`signaturePngBase64`, `signedAt`) out: it goes straight to onboarding.
 */
export const intakeDraftData = z
  .strictObject({
    client: z
      .strictObject({
        name: z.string().max(120).optional(),
        sex: z.enum(['F', 'M']).optional(),
        dob: z.string().max(10).optional(),
        phone: z.string().max(32).optional(),
        email: z.string().max(254).optional(),
        heightCm: looseNumber,
        activityLevel: activityLevelSchema.optional(),
        medicalFlags: z
          .strictObject({
            pregnant: z.boolean().optional(),
            conditions: z.array(z.string()).optional(),
            physicianClearanceRequired: z.boolean().optional(),
          })
          .optional(),
        intake: z
          .strictObject({ heightDisplayUnit: z.enum(['cm', 'ft_in']).optional() })
          .optional(),
      })
      .optional(),
    vitals: z
      .strictObject({
        weightKg: looseNumber,
        bodyFatPct: looseNumber,
        chestCm: looseNumber,
        waistCm: looseNumber,
        hipCm: looseNumber,
        armCm: looseNumber,
        armLeftCm: looseNumber,
        armRightCm: looseNumber,
        thighCm: looseNumber,
        thighLeftCm: looseNumber,
        thighRightCm: looseNumber,
      })
      .optional(),
    goal: z
      .strictObject({
        preset: z.enum(['LOSE', 'GAIN', 'MAINTAIN', 'RECOMP']).optional(),
        rate: z.enum(['CONSERVATIVE', 'STANDARD', 'AGGRESSIVE']).optional(),
        startWeightKg: looseNumber,
        targetWeightKg: looseNumber,
        targetDate: z.string().max(10).optional(),
        checkinWeekday: z.number().int().optional(),
        bodyFatPct: looseNumber,
        targetKcal: z.number().int().optional(),
      })
      .optional(),
    dietary: z
      .array(
        z.strictObject({
          type: restrictionSchema.shape.type,
          code: z.string().max(80),
          note: z.string().max(500).nullish(),
        }),
      )
      .max(50)
      .optional(),
  })
  .openapi('IntakeDraftData');

export const intakeDraftBody = z
  .strictObject({
    step: z.number().int().min(1).max(5).openapi({ description: "S08's step, 1 to 5." }),
    data: intakeDraftData,
  })
  .openapi('IntakeDraftInput', {
    description: '`data` is at most 32 KB as JSON; a larger draft answers 422 DRAFT_TOO_LARGE.',
  });

export const draftIdParam = z.object({ draftId: z.uuid() });

export const intakeDraftSummary = z
  .object({
    id: z.uuid(),
    clientName: z
      .string()
      .nullable()
      .openapi({ description: "The draft's client name, trimmed; null while it is empty." }),
    step: z.number().int().min(1).max(5),
    updatedAt: z.iso.datetime({ offset: true }).openapi({ description: 'The last save.' }),
    expiresAt: z.iso
      .datetime({ offset: true })
      .openapi({ description: 'updatedAt plus 30 days; after it the draft is gone.' }),
  })
  .openapi('IntakeDraftSummary');

export const intakeDraftResponse = intakeDraftSummary
  .extend({ data: intakeDraftData })
  .openapi('IntakeDraft');

export const intakeDraftList = z
  .object({ items: z.array(intakeDraftSummary) })
  .openapi('IntakeDraftList', { description: "The signed-in coach's drafts, newest save first." });

export const recordVitalsBody = z.object({
  recordedAt: z.iso
    .datetime({ offset: true, abort: true })
    .refine(isMeasuredAtInRange, 'Must be at most 5 minutes ahead and at most 10 years ago')
    .optional(),
  weightKg: z.number().min(20).max(400).optional(),
  bodyFatPct: z.number().min(2).max(70).optional(),
  muscleMassKg: z.number().min(5).max(120).optional(),
  chestCm: z.number().min(30).max(220).optional(),
  waistCm: z.number().min(30).max(220).optional(),
  hipCm: z.number().min(30).max(220).optional(),
  armCm: z.number().min(10).max(90).optional(),
  armLeftCm: z.number().min(10).max(90).optional(),
  armRightCm: z.number().min(10).max(90).optional(),
  thighCm: z.number().min(20).max(120).optional(),
  thighLeftCm: z.number().min(20).max(120).optional(),
  thighRightCm: z.number().min(20).max(120).optional(),
  restingHr: z.number().int().min(25).max(220).optional(),
  bpSystolic: z.number().int().min(60).max(260).optional(),
  bpDiastolic: z.number().int().min(30).max(180).optional(),
  notes: z.string().max(2000).optional(),
});

export const newVitalsBody = recordVitalsBody
  .extend({
    recordedAt: z.iso
      .datetime({ offset: true, abort: true })
      .refine(isAtMostTenYearsAgo, 'Must be at most 10 years ago')
      .optional()
      .openapi({
        description:
          "When the reading was taken, if it is sent later. A time ahead of the server's is stored as the server's.",
      }),
    recordedOn: z.iso.date().optional().openapi({
      description:
        "The day of the reading at the client's outlet, today or earlier. Send it instead of recordedAt when only the day is known.",
    }),
  })
  .refine(
    ({ recordedAt: _at, recordedOn: _on, ...readings }) =>
      Object.values(readings).some((value) => value !== undefined),
    'Enter at least one reading or a note',
  )
  .refine(({ recordedAt, recordedOn }) => recordedAt === undefined || recordedOn === undefined, {
    path: ['recordedOn'],
    error: 'Send recordedOn or recordedAt, not both',
  });

export const previewDietaryBody = z.object({
  restrictions: z.array(restrictionSchema).max(50),
});

export const putDietaryBody = previewDietaryBody.extend({
  version: z.number().int().min(0).optional().openapi({
    description:
      "The profile version these restrictions were made from, 0 for none. When it is not the client's current one, nothing is saved: 409 DIETARY_PROFILE_CHANGED. Without it the save replaces the current profile.",
  }),
});

export const createGoalBody = z.object({
  preset: z.enum(['LOSE', 'GAIN', 'MAINTAIN', 'RECOMP']),
  rate: z.enum(['CONSERVATIVE', 'STANDARD', 'AGGRESSIVE']),
  startWeightKg: z.number().min(20).max(400),
  targetWeightKg: z.number().min(20).max(400).optional(),
  targetDate: z.iso.date().optional(),
  checkinWeekday: z.number().int().min(0).max(6).optional(),
  bodyFatPct: z.number().min(2).max(70).optional(),
  targetKcal: z.number().int().min(800).max(8000).optional(),
});

export const saveActiveGoalBody = z.object({
  activityLevel: activityLevelSchema,
  preset: z.enum(['LOSE', 'GAIN', 'MAINTAIN', 'RECOMP']),
  rate: z.enum(['CONSERVATIVE', 'STANDARD', 'AGGRESSIVE']),
  startWeightKg: z.number().min(20).max(400),
  targetWeightKg: z.number().min(20).max(400),
  targetKcal: z.number().int().min(800).max(8000).optional(),
});

export const goalStatusBody = z.object({ status: z.enum(['ACHIEVED', 'ABANDONED']) });

/** Rulings O9: today's weight and the week's adherence are always required. */
export const completeCheckInBody = z.object({
  checkInId: z.uuid().optional(),
  vitals: recordVitalsBody.required({ weightKg: true }),
  adherenceRating: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]),
  coachNotes: z.string().max(2000).optional(),
});

/**
 * PATCH /v1/check-ins/{id} (S07 fix round 1): a reading left out keeps the check-in's stored value, a
 * reading sent as `null` is cleared, and `coachNotes: null` clears the notes.
 */
const vitalsShape = recordVitalsBody.shape;
export const updateCheckInBody = completeCheckInBody.omit({ checkInId: true }).extend({
  vitals: recordVitalsBody.extend({
    bodyFatPct: vitalsShape.bodyFatPct.nullable(),
    muscleMassKg: vitalsShape.muscleMassKg.nullable(),
    chestCm: vitalsShape.chestCm.nullable(),
    waistCm: vitalsShape.waistCm.nullable(),
    hipCm: vitalsShape.hipCm.nullable(),
    armCm: vitalsShape.armCm.nullable(),
    armLeftCm: vitalsShape.armLeftCm.nullable(),
    armRightCm: vitalsShape.armRightCm.nullable(),
    thighCm: vitalsShape.thighCm.nullable(),
    thighLeftCm: vitalsShape.thighLeftCm.nullable(),
    thighRightCm: vitalsShape.thighRightCm.nullable(),
    restingHr: vitalsShape.restingHr.nullable(),
    bpSystolic: vitalsShape.bpSystolic.nullable(),
    bpDiastolic: vitalsShape.bpDiastolic.nullable(),
    notes: vitalsShape.notes.nullable(),
  }),
  coachNotes: z.string().max(2000).nullable().optional(),
});

export const generateBody = z.object({
  override: z.object({ reason: z.string().min(5).max(500) }).optional(),
  mealCount: z.union([z.literal(3), z.literal(4), z.literal(5)]).default(4),
  title: z.string().max(50).optional().openapi({
    description: "The plan's name, set before the first look; blank is no name.",
  }),
  idempotencyKey: z.string().min(8).max(128).optional(),
});

const shownFood = z.object({ id: z.uuid(), foodId: z.uuid() });
const shownPlan = z
  .array(shownFood.extend({ portionGrams: z.number() }))
  .max(1050)
  .optional();

export const replaceMealsBody = z.object({
  generationId: z.uuid().nullable().openapi({
    description:
      'The `generationId` of the plan on screen. Once its meals are replaced, a repeat answers with the new ones; any other value answers 409 `PLAN_CHANGED`.',
  }),
  shown: shownPlan.openapi({
    description:
      'Every food of the draft on screen, in any order, with the amounts this API returned. When the draft holds anything else, nothing is replaced: 409 PLAN_CHANGED. Without it the draft is not compared.',
  }),
  override: z.object({ reason: z.string().min(5).max(500) }).optional(),
});

export const applyAdjustmentBody = z.object({
  override: z.object({ reason: z.string().min(5).max(500) }).optional(),
});

const mealCount = z.union([z.literal(3), z.literal(4), z.literal(5)]);
const snackBody = z.object({
  mealCount: mealCount.openapi({
    description: 'Meals a day of the plan on screen. Any other number answers 409 PLAN_CHANGED.',
  }),
  shown: z
    .array(shownFood.extend({ portionGrams: z.number() }))
    .max(1050)
    .openapi({
      description:
        'Every food of the plan on screen, in any order, with the amounts this API returned. When the plan holds anything else, nothing changes: 409 PLAN_CHANGED.',
    }),
});

export const addSnackBody = snackBody.extend({
  override: z
    .object({ reason: z.string().min(5).max(500) })
    .optional()
    .openapi({
      description:
        'Why the planner may make a snack for a client who is under 16, pregnant or has a medical restriction. Asked for each snack.',
    }),
});

export const removeSnackBody = snackBody.extend({
  mealIndex: z.number().int().min(0).max(4).openapi({ description: "The snack's `mealIndex`." }),
});

export const startNewDraftBody = z.object({
  override: z
    .object({ reason: z.string().min(5).max(500) })
    .optional()
    .openapi({
      description:
        'Why a draft may be made for a client who is under 16, pregnant or has a medical restriction.',
    }),
});

/** Option n of a meal is stored in the item's `day`: a new plan stops at three, an older one can hold seven. */
const optionNumber = z.number().int().min(1).max(7);

const shownOption = z.array(shownFood).max(50).optional().openapi({
  description:
    "The option's foods on screen, in any order; empty for an option that does not exist yet. When they are not the option's foods any more, nothing is saved: 409 PLAN_CHANGED. Without it the option is not compared.",
});

export const regenerateMealBody = z.object({
  shown: shownOption,
  override: z
    .object({ reason: z.string().min(5).max(500) })
    .optional()
    .openapi({
      description:
        'Why the planner may make a meal for a client who is under 16, pregnant or has a medical restriction. Asked for each meal.',
    }),
});

export const planOpSchema = z.discriminatedUnion('op', [
  z.object({
    op: z.literal('set-portion'),
    itemId: z.uuid(),
    portionGrams: z.number().min(1).max(MAX_PORTION_GRAMS),
  }),
  z.object({ op: z.literal('swap'), itemId: z.uuid(), foodId: z.uuid() }).openapi({
    description:
      "The new food starts at the whole number of steps of its unit with the calories closest to the old item's, at least one step and never over the unit's max.",
  }),
  z.object({ op: z.literal('remove'), itemId: z.uuid() }).openapi({
    description:
      'Removes a food. Refused with LAST_OPTION when its meal has no food left after all the changes of the request.',
  }),
  z
    .object({
      op: z.literal('add'),
      day: optionNumber.openapi({
        description:
          "The option's number: one the meal holds, or the next one up to 3. A new one past 3 is refused with OPTION_LIMIT.",
      }),
      mealIndex: z.number().int().min(0).max(6),
      mealSlot: z.enum(['breakfast', 'lunch', 'dinner', 'snack']),
      foodId: z.uuid(),
      portionGrams: z.number().min(1).max(MAX_PORTION_GRAMS).optional(),
      kcal: z.number().min(0).max(MAX_PORTION_KCAL).optional().openapi({
        description:
          "In place of portionGrams: the amount is the one a swap picks for this energy, on whole steps of the food's unit and never over its max.",
      }),
      shown: shownOption,
    })
    .refine(
      ({ portionGrams, kcal }) => (portionGrams === undefined) !== (kcal === undefined),
      'Send exactly one of portionGrams and kcal.',
    )
    .openapi({ description: 'Takes exactly one of portionGrams and kcal.' }),
  z.object({
    op: z.literal('override-macros'),
    itemId: z.uuid(),
    macros: z.object({
      kcal: z.number().min(0).max(10000),
      proteinG: z.number().min(0).max(1000),
      fatG: z.number().min(0).max(1000),
      carbsG: z.number().min(0).max(1000),
    }),
    reason: z.string().min(1).max(500).optional(),
  }),
  z.object({
    op: z.literal('apply-day-to-week'),
    day: z.number().int().min(1).max(3).openapi({
      description: 'Copies this option onto the other options (1 to 3) of every meal.',
    }),
  }),
  z.object({
    op: z.literal('set-title'),
    title: z.string().max(50),
  }),
  z
    .object({
      op: z.literal('add-option'),
      mealIndex: z.number().int().min(0).max(4),
      override: z
        .object({ reason: z.string().min(5).max(500) })
        .optional()
        .openapi({
          description:
            'Why the planner may make an option for a client who is under 16, pregnant or has a medical restriction. Asked for each option.',
        }),
    })
    .openapi({
      description:
        'Adds the next option to a meal; the solver fills it like regenerate-meal. Must be the only op of its request. Refused with OPTION_LIMIT when the meal has three.',
    }),
  z
    .object({
      op: z.literal('remove-option'),
      mealIndex: z.number().int().min(0).max(4),
      option: optionNumber,
      shown: shownOption,
    })
    .openapi({
      description:
        'Removes an option; the later ones move up. Refused with LAST_OPTION when the meal has no option left after all the changes of the request, and OPTION_NOT_FOUND when the meal has none with that number.',
    }),
  z
    .object({
      op: z.literal('fit-amounts'),
      mealIndex: z.number().int().min(0).max(4),
      option: optionNumber,
      shown: shownOption,
    })
    .openapi({
      description:
        "Changes the amounts of the option's foods, in half units, so its calories come within the tolerance of the meal's share; protein, fat and carbs get as close as they can. The foods stay. One request fits one option. Refused with OPTION_NOT_FOUND when the meal has no such option or the plan was not generated, and FIT_FAILED otherwise. The detail of FIT_FAILED starts with the reason: reason=TARGET_OUT_OF_REACH or reason=NO_AMOUNTS_IN_RANGE when no amounts reach the share; reason=DUPLICATE_FOOD when the option holds a food twice, followed by its foodId; reason=TOO_MANY_FOODS above eight foods; reason=SEARCH_LIMIT when the search ended without an answer.",
    }),
]);

export const patchPlanBody = z.object({
  ops: z
    .array(planOpSchema)
    .min(1)
    .max(50)
    .refine(
      (ops) => ops.filter((op) => op.op === 'fit-amounts').length <= 1,
      'One request fits one option.',
    ),
  shown: shownPlan.openapi({
    description:
      'Every food of the plan on screen as last saved, in any order, with the amounts this API returned. When the plan holds anything else, nothing is saved: 409 PLAN_CHANGED. Without it the plan is not compared.',
  }),
});

export const publishBody = z.object({
  reviewed: z.literal(true),
  acknowledgeDrift: z.boolean().optional(),
  shown: shownPlan.openapi({
    description:
      'Every food of the plan the coach reviewed, in any order, with the amounts this API returned. When the plan holds anything else, it is not published: 409 PLAN_CHANGED. Without it the plan is not compared.',
  }),
});

export const putMealInstructionsBody = z.object({
  text: z.string().max(20000), // sanitize+cap happens server-side (saveInstructions); this bounds request size only
});

export const regenerateMealParam = z.object({
  id: z.uuid(),
  day: z.coerce.number().int().min(1).max(7).openapi({
    description:
      "The option's number: one the meal holds, or the next one up to 3. The name is kept from when a plan had seven days.",
  }),
  mealIndex: z.coerce.number().int().min(0).max(4),
});

export const noteBody = z.object({
  body: z.string().min(1).max(4000),
  writtenAt: z.iso
    .datetime({ offset: true, abort: true })
    .refine(isAtMostTenYearsAgo, 'Must be at most 10 years ago')
    .optional()
    .openapi({
      description:
        "When the note was written, if it is sent later. A time ahead of the server's is stored as the server's.",
    }),
});

export const enterBody = z.object({ key: z.string().min(8).max(200) });
const HUMAN_TOKEN_MAX = 2048;
const humanToken = z.string().min(1).max(HUMAN_TOKEN_MAX).optional();

export const loginBody = z.object({
  email: z.email().max(320),
  password: z.string().min(8).max(200),
  humanToken,
});
export const refreshBody = z.object({ refreshToken: z.string().optional() }).nullable();

export const signupCoachStartBody = z.object({
  name: z.string().trim().min(1).max(120),
  email: z.email().max(320),
  phone: z.string().trim().min(7).max(32),
  password: z.string().min(8).max(200),
  joinCode: z.string().trim().min(4).max(16).optional(),
  timezone: z.string().trim().min(1).max(64).optional(),
  humanToken,
});

export const signupCoachConfirmBody = z.object({
  email: z.email().max(320),
  code: z.string().regex(/^\d{6}$/),
});

export const signupCoachResendBody = z.object({
  email: z.email().max(320),
});

export const forgotPasswordBody = z.object({
  email: z.email().max(320),
  humanToken,
});

export const resetPasswordBody = z.object({
  email: z.email().max(320),
  code: z.string().regex(/^\d{6}$/),
  newPassword: z.string().min(8).max(200),
});

export const changePasswordBody = z
  .object({
    currentPassword: z.string().min(1).max(200),
    newPassword: resetPasswordBody.shape.newPassword,
  })
  .refine((body) => body.newPassword !== body.currentPassword, {
    path: ['newPassword'],
    error: 'Choose a password different from the current one',
  });

const unitPrefsSchema = z.object({
  weight: z.enum(['kg', 'lb']),
  height: z.enum(['cm', 'ft_in']),
  length: z.enum(['cm', 'in']),
});

export const updateMeBody = z
  .object({
    locale: z.enum(['en', 'ur']).optional(),
    currencyPref: z.enum(['PKR', 'USD', 'EUR', 'GBP', 'AED', 'SAR']).optional(),
    unitPrefs: unitPrefsSchema.optional(),
    defaultCountry: z
      .string()
      .length(2)
      .regex(/^[A-Z]{2}$/)
      .optional(),
  })
  .refine(
    (body) =>
      body.locale !== undefined ||
      body.currencyPref !== undefined ||
      body.unitPrefs !== undefined ||
      body.defaultCountry !== undefined,
    { error: 'Provide at least one preference to update' },
  );

/** Loose-but-typed response envelopes (tightened in the contracts milestone). */
export const anyObject = z.record(z.string(), z.unknown());

/** RFC 9457-shaped body every error status returns (see `problemResponse` in problems.ts). */
export const problem = z
  .object({
    type: z.string(),
    title: z.string(),
    status: z.number().int(),
    code: z.string(),
    detail: z.string().optional(),
    errors: z
      .array(z.object({ pointer: z.string(), detail: z.string() }))
      .optional()
      .openapi({
        description:
          'Validation failures (422): one per failing field, `pointer` a JSON pointer such as `#/clientId` (RFC 9457 section 3).',
      }),
    retryAfterSeconds: z.number().int().optional().openapi({
      description:
        'Whole seconds to wait before trying again; also sent as the Retry-After header.',
    }),
    requestId: z.string().optional().openapi({
      description: 'Request reference the API logs under; also sent as the x-request-id header.',
    }),
  })
  .openapi('Problem');
export const objectList = z.object({ items: z.array(anyObject) });
export const okResponse = z.object({ ok: z.boolean() });

const isoInstant = z.iso.datetime({ offset: true });

/** One notice in the Inbox list (Inbox design 10.1, 10.2). */
export const notificationItem = z
  .object({
    id: z.string(),
    type: z.enum([
      'CHECKIN_DUE',
      'CHECKIN_OVERDUE',
      'OFF_TRACK',
      'RED_FLAG',
      'PLAN_NEEDS_REVIEW',
      'PLAN_PUBLISHED',
      'MILESTONE',
      'SYSTEM',
    ]),
    priority: z.enum(['HIGH', 'NORMAL']),
    payload: anyObject,
    deepLink: z.string().nullable(),
    readAt: isoInstant.nullable(),
    createdAt: isoInstant,
    clientName: z.string().nullable().openapi({
      description:
        "The client's name: the payload's, or the client row's for a plan-blocked notice (its payload has none).",
    }),
    overdueDays: z.number().int().nullable().openapi({
      description:
        "An overdue check-in's calendar days overdue today in its outlet's zone; null for other kinds.",
    }),
  })
  .openapi('Notification');
export const notificationList = z.object({ items: z.array(notificationItem) });

const clientScopeChoice = z.enum(['mine', 'all']).openapi('ClientScope', {
  description:
    "mine: the signed-in coach's assigned clients. all: every client the principal's roles may list (a COACH-only principal still gets only their own).",
});

export const clientScopeQuery = z.object({
  scope: clientScopeChoice.optional().openapi({
    description: 'Defaults to mine with a coach profile and all without one.',
  }),
});

export const rosterQuery = clientScopeQuery
  .extend({
    q: z.string().trim().max(120).optional(),
    sort: z.enum(ROSTER_SORTS).default('status').openapi({
      description:
        'status is most urgent first: red flag, overdue (longest first), off track, due today, new, on track, then name.',
    }),
    dir: z.enum(['asc', 'desc']).default('asc'),
    status: z.enum(ROSTER_STATUS_FILTERS).optional().openapi({
      description:
        'Only the rows whose status matches this chip. Rows whose status the role may not read match none.',
    }),
    cursor: z.string().max(1024).optional().openapi({
      description:
        "The previous page's nextCursor, issued for the same sort and dir. 422 INVALID_CURSOR when its row has left the list: reload from the first page.",
    }),
    position: z
      .string()
      .regex(/^\d+$/, 'Send whole digits only')
      .transform(Number)
      .pipe(z.number().int().max(Number.MAX_SAFE_INTEGER))
      .optional()
      .openapi({
        type: 'integer',
        minimum: 0,
        description:
          'A 0-based place in the sorted, filtered list. The answer is the page of 50 that holds it (no rows past the end), so a jump need not walk the pages before it. Not with cursor.',
      }),
  })
  .refine((query) => query.position === undefined || query.cursor === undefined, {
    path: ['position'],
    error: 'Send a position or a cursor, not both',
  });

export const rosterStatus = z
  .object({
    code: z.string().nullable().openapi({
      description:
        'The one reason the row shows (attentionStatus: RED_FLAG, CHECKIN_OVERDUE, OFF_TRACK, CHECKIN_DUE, NEW_CLIENT); null is on track. Check-in state is live, as on Today.',
    }),
    needsAttention: z.boolean(),
    daysOverdue: z.number().int().min(1).nullable().openapi({
      description:
        "Days since the earliest due check-in, in its outlet's calendar; null when none is overdue.",
    }),
  })
  .openapi('RosterStatus');

export const rosterRow = z
  .object({
    id: z.uuid(),
    name: z.string(),
    goalPreset: z
      .enum(['LOSE', 'GAIN', 'MAINTAIN', 'RECOMP'])
      .nullable()
      .openapi({ description: 'Null without goal.read.' }),
    status: rosterStatus.nullable().openapi({ description: 'Null without checkin.read.' }),
    lastCheckInOn: z.iso.date().nullable().openapi({
      description:
        'Scheduled date (YYYY-MM-DD) of the latest completed check-in. Null without checkin.read.',
    }),
    lastAdherence: z.number().int().min(1).max(5).nullable().openapi({
      description: "That check-in's adherence rating, 1–5. Null without checkin.read.",
    }),
    nextDueOn: z.iso.date().nullable().openapi({
      description:
        'Scheduled date (YYYY-MM-DD) of the earliest due check-in. Null without checkin.read.',
    }),
    weightKg: z
      .number()
      .nullable()
      .openapi({ description: 'Latest recorded weight, in kg. Null without vitals.read.' }),
    weightChangeKg: z.number().nullable().openapi({
      description:
        "Latest weight minus the active goal's start weight, in kg. Null without vitals.read and goal.read.",
    }),
    plan: z
      .object({
        status: z.enum(ROSTER_PLAN_STATUSES),
        version: z.number().int(),
      })
      .nullable()
      .openapi({
        description:
          'Latest plan version that is not superseded or archived. Null without plan.read.',
      }),
  })
  .openapi('RosterRow');

export const rosterCounts = z
  .object({
    all: z.number().int(),
    attention: z.number().int(),
    redFlag: z.number().int(),
    overdue: z.number().int(),
    new: z.number().int(),
    onTrack: z.number().int(),
  })
  .openapi('RosterCounts', {
    description:
      "Rows per status chip for the scope and the search, whatever the status filter. attention is every row that needs the coach plus a check-in due today; onTrack is the rest that is not new. redFlag equals Today's redFlags for the same scope.",
  });

export const rosterPage = z
  .object({
    scope: clientScopeChoice,
    items: z.array(rosterRow).max(ROSTER_PAGE_SIZE),
    nextCursor: z.string().nullable().openapi({ description: 'Null on the last page.' }),
    counts: rosterCounts,
  })
  .openapi('RosterPage');

export const todayReasonSchema = z
  .discriminatedUnion('kind', [
    z.object({ kind: z.literal('RED_FLAG'), since: isoInstant }),
    z.object({
      kind: z.literal('PLAN_NEEDS_REVIEW'),
      planId: z.uuid(),
      planVersion: z.number().int(),
    }),
    z.object({
      kind: z.literal('CHECKIN_OVERDUE'),
      checkInId: z.uuid(),
      scheduledFor: z.iso.date(),
      daysOverdue: z.number().int().min(1),
    }),
    z.object({ kind: z.literal('CHECKIN_DUE'), checkInId: z.uuid(), scheduledFor: z.iso.date() }),
    z.object({
      kind: z.literal('DRAFT_AWAITING_PUBLISH'),
      planId: z.uuid(),
      planVersion: z.number().int(),
      madeAt: isoInstant.openapi({ description: 'When this draft version was made.' }),
    }),
  ])
  .openapi('TodayReason');

export const todayCoachSchema = z
  .object({ name: z.string(), isViewer: z.boolean() })
  .openapi('TodayCoach', {
    description: "A client's coach; isViewer when it is the signed-in coach.",
  });

export const flaggedReadingSchema = z
  .discriminatedUnion('flag', [
    z.object({
      flag: z.enum(['BP_CRISIS', 'BP_ELEVATED_WITH_MEDICAL']),
      systolic: z.number().int(),
      diastolic: z.number().int(),
    }),
    z.object({ flag: z.literal('RHR_SPIKE'), bpm: z.number().int() }),
    z.object({
      flag: z.literal('RAPID_LOSS'),
      changeKg: z.number().openapi({
        description: 'Weight minus the previous weighed check-in of the goal (negative is a loss).',
      }),
      days: z.number().int().openapi({ description: 'Days between those two weights.' }),
    }),
  ])
  .openapi('FlaggedReading');

export const todayReasonDetailSchema = z
  .discriminatedUnion('kind', [
    z.object({
      kind: z.literal('RED_FLAG'),
      checkInId: z.uuid(),
      scheduledFor: z.iso.date(),
      flags: z.array(z.string()),
      reading: flaggedReadingSchema.nullable().openapi({
        description:
          "The first flag's figure; null when the check-in holds no such reading. Same grant as the detail itself (checkin.read and vitals.read).",
      }),
      moreFlags: z.number().int().min(0).openapi({ description: 'Flags after the first.' }),
    }),
    z.object({
      kind: z.literal('PLAN_NEEDS_REVIEW'),
      conflicts: z.array(z.object({ foodName: z.string(), allergen: z.string() })),
      ruleConflicts: z.array(z.object({ foodName: z.string(), rule: z.enum(RELIGIOUS_CODES) })),
    }),
  ])
  .openapi('TodayReasonDetail', {
    description:
      "RED_FLAG: the flags of the latest check-in whose verdict raised the flag. PLAN_NEEDS_REVIEW: each food on the plan that clashes with the client's restrictions now, once per allergen in conflicts or, without an allergen, once with the first food rule it breaks in ruleConflicts.",
  });

export const todayItemSchema = z
  .object({
    clientId: z.uuid(),
    clientName: z.string(),
    lastWeight: z.object({ kg: z.number(), at: isoInstant }).nullable().openapi({
      description: 'The latest weigh-in; null when there is none or the role may not read vitals.',
    }),
    weights: z
      .array(z.object({ kg: z.number(), at: isoInstant, recordedOn: z.iso.date() }))
      .max(8)
      .openapi({
        description:
          "The newest 8 weigh-ins, oldest first (the last is lastWeight), each with its day in the client's outlet; empty when none or the role may not read vitals.",
      }),
    notes: z
      .array(z.object({ id: z.uuid(), body: z.string(), createdAt: isoInstant }))
      .max(3)
      .openapi({
        description:
          'The newest 3 coach notes, deleted ones left out, newest first; empty without notes.read. createdAt is when the note was written, if that was sent, else when it was stored.',
      }),
    livePlan: z.object({ version: z.number().int(), publishedAt: isoInstant }).nullable().openapi({
      description: 'The published plan; null when there is none or the role may not read plans.',
    }),
    reason: todayReasonSchema,
    coach: todayCoachSchema
      .nullable()
      .openapi({ description: "The client's active coach; null when unassigned." }),
    detail: todayReasonDetailSchema.nullable().openapi({
      description:
        'Null for other reasons, and where the role may not read it: a red flag needs checkin.read and vitals.read, a blocked plan needs plan.read and dietary.read.',
    }),
  })
  .openapi('TodayItem');

export const todayWeekSchema = z
  .object({
    done: z.number().int(),
    total: z.number().int(),
    endsOn: z.iso.date(),
  })
  .openapi('TodayWeek', {
    description:
      "This week's check-ins, Monday to Sunday in each client's outlet, that the role may read (checkin.read): completed ones (done) out of completed and due ones (total). endsOn is the week's last day.",
  });

export const todayActivitySchema = z
  .object({
    kind: z.enum(['PLAN_PUBLISHED', 'CLIENT_ADDED']),
    clientId: z.uuid(),
    clientName: z.string(),
    planVersion: z.number().int().optional().openapi({ description: 'Only on PLAN_PUBLISHED.' }),
    at: isoInstant,
    coach: todayCoachSchema.nullable().openapi({
      description: "PLAN_PUBLISHED: the plan's coach. CLIENT_ADDED: the client's active coach.",
    }),
  })
  .openapi('TodayActivity');

export const todayCountsSchema = z
  .object({
    redFlags: z.number().int(),
    plansBlocked: z.number().int(),
    overdue: z.number().int(),
    dueToday: z.number().int(),
    drafts: z.number().int(),
    intakeDrafts: z.number().int(),
  })
  .openapi('TodayCounts');

export const todayResponse = z
  .object({
    scope: clientScopeChoice,
    groups: z
      .object({
        redFlags: z.array(todayItemSchema),
        plansBlocked: z.array(todayItemSchema),
        overdue: z.array(todayItemSchema),
        dueToday: z.array(todayItemSchema),
        drafts: z.array(todayItemSchema),
        intakeDrafts: z.array(intakeDraftSummary).openapi({
          description:
            "The signed-in coach's own intake drafts to resume, newest save first, whatever the scope; empty without a coach profile.",
        }),
      })
      .openapi({
        description:
          'In urgency order. Overdue is sorted by days overdue, most first; red flags by oldest flag. Items the role may not read (check-ins without checkin.read, plans without plan.read) are left out, and the counts follow.',
      }),
    counts: todayCountsSchema,
    nextDueOn: z.iso.date().nullable().openapi({
      description:
        "The soonest check-in due after today in its outlet's calendar, for the all-clear state; null when none is scheduled.",
    }),
    week: todayWeekSchema
      .nullable()
      .openapi({ description: 'Null when the role may read no check-in in the scope.' }),
    activity: z.array(todayActivitySchema).max(5).openapi({
      description:
        "At most 5 plan publishes and new clients of the last 7 days, newest first. Under mine, only the signed-in coach's own; a publish needs plan.read.",
    }),
  })
  .openapi('Today');

export const pulseResponse = z
  .object({
    scope: clientScopeChoice,
    unreadCount: z.number().int(),
    counts: todayCountsSchema,
    etag: z.string().openapi({
      description: 'Same value as the ETag header; send it back as If-None-Match.',
    }),
  })
  .openapi('Pulse');

const GOAL_PRESETS = ['LOSE', 'GAIN', 'MAINTAIN', 'RECOMP'] as const;
const GOAL_RATES = ['CONSERVATIVE', 'STANDARD', 'AGGRESSIVE'] as const;
const VERDICT_TYPES = [
  'INSUFFICIENT_DATA',
  'HOLD',
  'ADHERENCE_FOCUS',
  'PLATEAU_PROTOCOL',
  'ADJUST_TARGETS',
  'REFER_REVIEW',
] as const;

/** Matches the contracts' `Goal`. */
export const progressGoal = z
  .object({
    id: z.uuid(),
    preset: z.enum(GOAL_PRESETS),
    rate: z.enum(GOAL_RATES),
    startDate: z.iso.date(),
    startWeightKg: z.number(),
    targetWeightKg: z.number().nullable(),
    targetDate: z.iso.date().nullable(),
    expectedWeeklyDeltaKg: z.number(),
    targetKcal: z.number().int().nullable(),
    initialTargets: macroTargetsSchema.nullable(),
    tdeeEstimate: z.number().int().nullable(),
    checkinWeekday: z.number().int().min(0).max(6),
    status: z.enum(['ACTIVE', 'ACHIEVED', 'ABANDONED', 'SUPERSEDED']),
  })
  .openapi('ProgressGoal');

const nullableNumber = z.number().nullable();

/** Matches core's `VerdictReason`: each number is the one the verdict's `reasons` string prints. */
export const verdictReasonSchema = z
  .discriminatedUnion('code', [
    z.object({
      code: z.literal('NOT_ENOUGH_WEIGH_INS'),
      weighIns: z.number().int(),
      spanDays: z.number(),
      minWeighIns: z.number().int(),
      minSpanDays: z.number(),
    }),
    z.object({
      code: z.literal('TOO_EARLY_TO_TELL'),
      lowKgPerWeek: z.number(),
      highKgPerWeek: z.number(),
      expectedKgPerWeek: z.number(),
    }),
    z.object({
      code: z.literal('RED_FLAG'),
      flag: z.enum(['BP_CRISIS', 'BP_ELEVATED_WITH_MEDICAL', 'RHR_SPIKE', 'RAPID_LOSS']),
    }),
    z.object({
      code: z.literal('ON_TRACK'),
      actualKgPerWeek: z.number(),
      expectedKgPerWeek: z.number(),
      bandKgPerWeek: z.number(),
    }),
    z.object({
      code: z.literal('PLATEAU'),
      trendChangeKg: z.number(),
      spanDays: z.number(),
      meanAdherence: z.number().openapi({ description: 'On the 1–5 rating.' }),
    }),
    z.object({
      code: z.literal('LOW_ADHERENCE'),
      meanAdherence: z.number().openapi({ description: 'On the 1–5 rating.' }),
      minAdherence: z.number(),
    }),
    z.object({
      code: z.literal('OFF_TARGET'),
      deviationKgPerWeek: z.number(),
      energyGapKcalPerDay: z.number().int(),
      stepKcalPerDay: z
        .number()
        .int()
        .openapi({ description: 'Positive lowers the kcal target, negative raises it.' }),
      clampedBySafety: z.boolean(),
    }),
  ])
  .openapi('VerdictReason');

export const progressEventSchema = z
  .discriminatedUnion('kind', [
    z.object({
      kind: z.literal('CHECK_IN'),
      id: z.uuid(),
      goalId: z.uuid(),
      date: z.iso.date().openapi({
        description: "The check-in's own day (scheduledFor), never the day it was submitted.",
      }),
      status: z.enum(['DUE', 'COMPLETED', 'SKIPPED']),
      completedAt: isoInstant.nullable(),
      weightKg: nullableNumber.openapi({ description: 'From the linked vitals entry, in kg.' }),
      changeKg: nullableNumber.openapi({
        description:
          "weightKg minus the previous weighed check-in of the same goal (the goal's start weight for its first), in kg. Null without a weight.",
      }),
      adherenceRating: z.number().int().min(1).max(5).nullable(),
      verdict: z.enum(VERDICT_TYPES).nullable(),
      verdictReasons: z.array(verdictReasonSchema).nullable().openapi({
        description:
          "The verdict's reasonData. Null without a verdict or for one stored before F7.8.",
      }),
      coachNotes: z.string().nullable(),
    }),
    z
      .object({
        kind: z.literal('VITALS'),
        id: z.uuid(),
        date: z.iso.date().openapi({ description: "The reading's day in the client's outlet." }),
        recordedAt: isoInstant,
        weightKg: nullableNumber,
        bodyFatPct: nullableNumber,
        muscleMassKg: nullableNumber,
        chestCm: nullableNumber,
        waistCm: nullableNumber,
        hipCm: nullableNumber,
        armCm: nullableNumber,
        armLeftCm: nullableNumber,
        armRightCm: nullableNumber,
        thighCm: nullableNumber,
        thighLeftCm: nullableNumber,
        thighRightCm: nullableNumber,
        restingHr: z.number().int().nullable(),
        bpSystolic: z.number().int().nullable(),
        bpDiastolic: z.number().int().nullable(),
        notes: z.string().nullable(),
      })
      .openapi({
        description: 'A vitals entry no check-in links to (a linked one is its weight).',
      }),
    z.object({
      kind: z.literal('PLAN_PUBLISHED'),
      id: z.uuid().openapi({ description: 'The plan version.' }),
      version: z.number().int(),
      status: z.enum(['DRAFT', 'PUBLISHED', 'SUPERSEDED', 'NEEDS_REVIEW', 'ARCHIVED']).openapi({
        description: "The version's status now.",
      }),
      publishedAt: isoInstant.openapi({ description: "The version's last publish." }),
      date: z.iso.date().openapi({ description: "That publish's day in the client's outlet." }),
    }),
  ])
  .openapi('ProgressEvent');

export const progressResponse = z
  .object({
    today: z.iso.date().openapi({
      description: "Today in the client's outlet, for the Today rule and overdue check-ins.",
    }),
    goal: progressGoal.nullable().openapi({ description: 'The active goal; null without one.' }),
    events: z.array(progressEventSchema).openapi({
      description: `Oldest first; on one day, plan publishes, then readings in the order they were measured and saved (a check-in stands where its own reading does), then check-ins without one. Reads the newest ${PROGRESS_LIMIT} check-ins and the newest ${PROGRESS_LIMIT} vitals entries, and every plan version.`,
    }),
  })
  .openapi('ProgressSeries', {
    description:
      "One client's progress on one time axis. Dates are YYYY-MM-DD in the client's outlet; instants are ISO 8601 with an offset.",
  });

const PLAN_STATUSES = ['DRAFT', 'PUBLISHED', 'SUPERSEDED', 'NEEDS_REVIEW', 'ARCHIVED'] as const;
const itemMacros = z.object({
  kcal: z.number(),
  proteinG: z.number(),
  fatG: z.number(),
  carbsG: z.number(),
});

const portionUnit = z
  .object({
    name: z.string().openapi({
      description: "The food's own serving unit; `g` for a food without one.",
    }),
    grams: z.number().openapi({ description: 'Grams in one unit.' }),
    step: z.number().openapi({ description: 'What one press of + or - moves the amount by.' }),
    max: z.number().nullable().openapi({
      description: 'The most for one meal, in this unit; null when the catalog holds none.',
    }),
    maxGrams: z.number().nullable().openapi({ description: '`max` in grams.' }),
  })
  .openapi('PortionUnit');

export const foodList = z
  .object({
    items: z.array(
      z.object({
        id: z.uuid(),
        name: z.string(),
        nameUr: z.string().nullable(),
        foodGroup: z.string(),
        per100g: itemMacros.extend({ fiberG: z.number() }),
        allergenTags: z.array(z.string()),
        servingUnits: z.array(z.object({ name: z.string(), grams: z.number() })),
        unit: portionUnit,
        brokenRule: z.enum(RELIGIOUS_CODES).nullable().optional().openapi({
          description:
            "The client's dietary rule this food breaks, so swap, add and publish refuse it; null when it breaks none. Only with clientId. A food not recorded as halal, vegetarian or vegan breaks that rule.",
        }),
      }),
    ),
  })
  .openapi('FoodList');

/** Matches the contracts' `PlanVersion`. */
export const planVersion = z
  .object({
    id: z.uuid(),
    clientId: z.uuid(),
    coachId: z.uuid(),
    outletId: z.uuid(),
    version: z.number().int(),
    title: z.string().nullable(),
    status: z.enum(PLAN_STATUSES).openapi({
      description: 'PUBLISHED is the live version; the client has at most one.',
    }),
    targets: macroTargetsSchema,
    generationId: z.uuid().nullable(),
    startsOn: z.iso.date().nullable(),
    publishedAt: isoInstant.nullable().openapi({
      description: "The version's last publish; a superseded version keeps it.",
    }),
    createdAt: isoInstant,
    updatedAt: isoInstant,
    mealCount: z
      .union([z.literal(3), z.literal(4), z.literal(5)])
      .nullable()
      .openapi({
        description:
          "Meals per day, from the version's generation or its last snack change; null without either.",
      }),
    checkIn: z.object({ id: z.uuid(), scheduledFor: z.iso.date() }).nullable().openapi({
      description:
        'The check-in whose adjustment produced this version; null when it was generated from the goal.',
    }),
    startedFrom: z.object({ id: z.uuid(), version: z.number().int() }).nullable().openapi({
      description:
        "The version this one's meals were copied from (startNewDraft); null for any other, and after new meals.",
    }),
  })
  .openapi('PlanVersion');

export const planVersionList = z
  .object({ items: z.array(planVersion) })
  .openapi('PlanVersionList', {
    description: 'Every version, newest first.',
  });

export const planResult = z
  .object({
    planId: z.uuid(),
    version: z.number().int(),
    from: z.iso.date().openapi({
      description: "The day the version was last published, in the client's outlet.",
    }),
    to: z.iso.date().nullable().openapi({
      description: 'The day the next version was published; null for the latest one.',
    }),
    weeks: z
      .number()
      .int()
      .openapi({ description: 'Whole weeks from `from` to `to`, or to today.' }),
    weeklyChangeKg: z.number().nullable().openapi({
      description:
        'Weight change a week in those dates, from the straight line through the weigh-ins. Null with under 4 weigh-ins or under 20 days between the first and the last.',
    }),
    progress: z
      .object({
        change: z
          .object({ changeKg: z.number(), days: z.number(), weighIns: z.number().int() })
          .nullable()
          .openapi({ description: 'First to last weigh-in; null under a day apart.' }),
        pace: z
          .object({
            kgPerWeek: z.number(),
            lowKgPerWeek: z.number(),
            highKgPerWeek: z.number(),
            marginKgPerWeek: z.number(),
          })
          .nullable()
          .openapi({ description: 'Null with under 3 weigh-ins or under 13 days.' }),
      })
      .openapi({
        description:
          'Read from all the weigh-ins in those dates, however long the version was live.',
      }),
    enoughData: z.boolean().openapi({
      description: 'True from 4 weigh-ins over 20 days; before that the pace is an early estimate.',
    }),
    tooEarlyToTell: z.boolean().openapi({
      description: "True when the pace can't be told from no change yet.",
    }),
    rapidLoss: z.boolean().openapi({
      description: 'True when the pace is a loss of over 1.5% of body weight a week.',
    }),
    goal: z
      .object({
        preset: z.enum(GOAL_PRESETS),
        rate: z.enum(GOAL_RATES),
        expectedWeeklyDeltaKg: z.number().openapi({
          description:
            'Stored with the version; worked out from its goal type, speed and calories for one made before it was stored.',
        }),
        estimated: z.boolean().openapi({
          description:
            'True when `expectedWeeklyDeltaKg` was not stored with the version and is worked out; it can then be far from the real goal.',
        }),
      })
      .nullable()
      .openapi({
        description: 'The goal the version was made from; null when it was made without one.',
      }),
    checkIns: z.object({ done: z.number().int(), expected: z.number().int() }).openapi({
      description: 'Completed check-ins, of one a week.',
    }),
    adherence: z.number().nullable().openapi({
      description: 'Mean adherence of those check-ins, 1 to 5; null without a rating.',
    }),
    weighIns: z.array(z.object({ date: z.iso.date(), weightKg: z.number() })).openapi({
      description: "The weigh-ins `progress` is read from, oldest first, in the outlet's days.",
    }),
    ratings: z.array(z.number().int()).openapi({
      description: 'The adherence of each of those check-ins that has one, oldest first.',
    }),
  })
  .openapi('PlanResult');

export const planResultList = z
  .object({ items: z.array(planResult) })
  .openapi('PlanResultList', { description: 'Published versions only, newest first.' });

export const planWithItems = z
  .object({
    plan: planVersion,
    items: z.array(
      z.object({
        id: z.uuid(),
        planId: z.uuid(),
        day: optionNumber.openapi({ description: "The option's number within its meal." }),
        mealIndex: z.number().int(),
        mealSlot: z.enum(['breakfast', 'lunch', 'dinner', 'snack']),
        mealName: z.string(),
        foodId: z.uuid(),
        foodName: z.string(),
        portionGrams: z.number(),
        unit: portionUnit,
        amount: z.number().openapi({
          description: '`portionGrams` in `unit`, to two decimal places.',
        }),
        macros: itemMacros,
        macrosSource: z.enum(['food_db', 'coach_override']),
        prepNotes: z.string().nullable(),
        position: z.number().int(),
      }),
    ),
    meals: z
      .array(
        z.object({
          mealIndex: z.number().int(),
          mealSlot: z.enum(['breakfast', 'lunch', 'dinner', 'snack']),
          share: z.number().openapi({ description: "The meal's share of the day's energy." }),
          aboutKcal: z.number().int().openapi({ description: 'share × the plan targets kcal.' }),
        }),
      )
      .openapi({
        description:
          "The plan's meal pattern in order, from its generation; empty for a plan without one.",
      }),
  })
  .openapi('PlanWithItems', {
    description:
      'Items ordered by option, meal and position; each meal has one to three options, up to seven in an older plan.',
  });

const restrictionConflict = z.object({
  itemId: z.uuid(),
  foodId: z.uuid(),
  foodName: z.string(),
  day: optionNumber,
  mealIndex: z.number().int(),
  allergen: z.string(),
});

const foodRuleConflict = restrictionConflict
  .omit({ allergen: true })
  .extend({ rule: z.enum(RELIGIOUS_CODES) });

export const planDriftResponse = z
  .object({
    planId: z.uuid(),
    kcalTolerancePct: z.number(),
    macroTolerancePct: z.number(),
    options: z.array(
      itemMacros.extend({
        mealIndex: z.number().int(),
        mealSlot: z.enum(['breakfast', 'lunch', 'dinner', 'snack']),
        option: optionNumber,
        aboutKcal: z.number().int().nullable().openapi({
          description: "The meal's share × the plan's kcal; null for a plan without a generation.",
        }),
        fiberG: z.number().openapi({
          description: "From the catalog's fiber per 100 g; shown, not banded.",
        }),
        empty: z
          .boolean()
          .openapi({ description: 'The meal has no option; one empty option 1 stands for it.' }),
        offPct: z.number().int().nullable().openapi({
          description:
            'Signed whole percent off aboutKcal (+ over, - under); null when empty or unchecked.',
        }),
        inRange: z.boolean().openapi({
          description:
            "kcal within kcalTolerancePct of the meal's share and each targeted macro within macroTolerancePct of its share. An empty option, or one of a plan without a generation, is never in range.",
        }),
      }),
    ),
    optionsInRange: z.number().int().min(0),
    allergens: z
      .object({
        solvedWith: z.array(z.string()).nullable().openapi({
          description:
            "The restriction codes the version's generation filtered the catalog on before solving; null without a generation or for meals copied from another version.",
        }),
        checkedAgainst: z.array(z.string()).openapi({
          description:
            "The allergen codes of the client's current dietary profile, checked against every item now (the check publish runs).",
        }),
        conflicts: z.array(restrictionConflict),
      })
      .openapi('PlanAllergenCheck', {
        description: 'Publish answers 422 ALLERGEN_CONFLICT while conflicts is not empty.',
      }),
    ruleConflicts: z.array(foodRuleConflict).openapi({
      description:
        "The items whose food breaks a food rule of the client's current dietary profile, each with the first rule it breaks. Publish answers 422 FOOD_RULE_CONFLICT while it is not empty. An item can be in allergens.conflicts too.",
    }),
  })
  .openapi('PlanDrift', {
    description:
      "Each option of each meal against its meal's share of the plan's energy. Publish needs acknowledgeDrift while any option is out of range.",
  });

export const planCheckResponse = planWithItems
  .pick({ plan: true, items: true })
  .extend({ drift: planDriftResponse })
  .openapi('PlanCheck', {
    description:
      'The plan, its items and its drift as the reads would give them after the save. Nothing is stored. An added food has an id that is valid in this answer only: never send it back. Added foods come after the saved ones of their option, in the order sent.',
  });

const notResized = z
  .array(z.object({ mealIndex: z.number().int(), option: optionNumber }))
  .openapi({
    description:
      'Options off their new share of the day that kept their foods and amounts: no amounts of their foods reach it, or they hold typed macros.',
  });

export const snackRemovedResponse = planWithItems.extend({ notResized }).openapi('SnackRemoved', {
  description: 'The plan after the change. Every item has a new id.',
});

export const snackAddedResponse = snackRemovedResponse
  .extend({
    snack: z.object({ mealIndex: z.number().int(), empty: z.boolean() }).openapi({
      description: 'Where the new snack is. `empty`: the planner found none in range.',
    }),
  })
  .openapi('SnackAdded', {
    description: 'The plan after the change. Every item has a new id.',
  });

export const newDraftResponse = planWithItems.extend({ notResized }).openapi('NewDraft', {
  description: "The draft. Its foods are the live version's, each with an id of its own.",
});

/** Matches the contracts' `DietaryPreview`. */
export const dietaryPreviewResponse = z
  .object({
    planFlagged: z.boolean().openapi({
      description:
        "Whether saving this body moves plan to NEEDS_REVIEW: the PUT's planFlagged for the same body.",
    }),
    plan: z.object({ id: z.uuid(), version: z.number().int() }).nullable().openapi({
      description:
        "The client's live (PUBLISHED) version, the only one a save re-checks; null without one.",
    }),
    conflicts: z.array(restrictionConflict).openapi({
      description:
        "The live version's items whose food carries an allergen of the new restrictions.",
    }),
    ruleConflicts: z.array(foodRuleConflict).openapi({
      description:
        "The live version's items whose food breaks a food rule of the new restrictions, each with the first rule it breaks. An item can be in conflicts too.",
    }),
  })
  .openapi('DietaryPreview', {
    description: 'A dry run of PUT /v1/clients/{clientId}/dietary-profile. Writes nothing.',
  });

/** Matches the contracts' `PlanDiff`. */
export const planDiffResponse = z
  .object({
    planId: z.uuid(),
    live: z
      .object({ id: z.uuid(), version: z.number().int() })
      .nullable()
      .openapi({ description: "The client's live (PUBLISHED) version; null without one." }),
    entries: z
      .array(
        z.object({
          mealIndex: z.number().int(),
          option: optionNumber,
          slot: z.string(),
          foodId: z.uuid(),
          foodName: z.string(),
          kind: z.enum(['portion', 'added', 'removed']),
          unit: portionUnit,
          fromGrams: z.number().optional(),
          fromAmount: z.number().optional(),
          toGrams: z.number().optional(),
          toAmount: z.number().optional(),
          kcalDelta: z.number(),
        }),
      )
      .openapi({
        description:
          'Changes from the live version to this one, by meal and option. Empty when live is null, and for the live version itself.',
      }),
  })
  .openapi('PlanDiff');

const paceByRate = z.object({
  CONSERVATIVE: z.number().optional(),
  STANDARD: z.number().optional(),
  AGGRESSIVE: z.number().optional(),
});

/** Matches the contracts' `PublicConfig`. */
export const publicConfigResponse = z
  .object({
    appName: z.string(),
    colors: z.object({ primary: z.string(), accent: z.string() }),
    radius: z.enum(['sharp', 'soft', 'round']),
    terminology: z.record(z.string(), z.string()),
    locales: z.object({ default: z.enum(LOCALE_CODES), enabled: z.array(z.enum(LOCALE_CODES)) }),
    units: z.enum(['metric', 'imperial']),
    unitPrefs: unitPrefsSchema,
    defaultCountry: z.string(),
    currency: z.enum(CURRENCY_CODES),
    currencies: z.array(z.enum(CURRENCY_CODES)),
    turnstileSiteKey: z.string().optional(),
    nutrition: z
      .object({
        weeklyDeltaKg: z
          .object({
            LOSE: paceByRate.optional(),
            GAIN: paceByRate.optional(),
            MAINTAIN: paceByRate.optional(),
            RECOMP: paceByRate.optional(),
          })
          .optional(),
      })
      .optional()
      .openapi({ description: "The tenant's fixed kg/week pace overrides, when it sets any." }),
  })
  .openapi('PublicConfig');

export type MacroTargets = z.infer<typeof macroTargetsSchema>;
