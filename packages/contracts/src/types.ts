/**
 * Hand-maintained request/response DTOs for the typed client.
 * OpenAPI is generated from Zod and drift-checked in CI. Do not replace this
 * file with hey-api / openapi-typescript until response schemas are real
 * (see docs/specs/openapi-codegen.md).
 */

import { type ClientIntake, type SignedClientIntake } from '@gymos/core';
import {
  type ProgressReading,
  type ReligiousCode,
  type VerdictReason,
  type WeightProgress,
} from '@gymos/core/nutrition';

export type { ClientIntake, SignedClientIntake, VerdictReason, WeightProgress };

export type CurrencyCode = 'PKR' | 'USD' | 'EUR' | 'GBP' | 'AED' | 'SAR';
export type LocaleCode = 'en' | 'ur';
export type WeightUnit = 'kg' | 'lb';
export type HeightUnit = 'cm' | 'ft_in';
export type LengthUnit = 'cm' | 'in';
export type UnitPrefs = {
  weight: WeightUnit;
  height: HeightUnit;
  length: LengthUnit;
};

export type PublicConfig = {
  appName: string;
  colors: { primary: string; accent: string };
  radius: 'sharp' | 'soft' | 'round';
  terminology: Record<string, string>;
  locales: { default: LocaleCode; enabled: LocaleCode[] };
  units: 'metric' | 'imperial';
  unitPrefs: UnitPrefs;
  defaultCountry: string;
  currency: CurrencyCode;
  currencies: CurrencyCode[];
  turnstileSiteKey?: string;
  /** Optional tenant fixed kg/week pace overrides (Lose/Gain ladders, etc.). */
  nutrition?: {
    weeklyDeltaKg?: Partial<
      Record<
        'LOSE' | 'GAIN' | 'MAINTAIN' | 'RECOMP',
        Partial<Record<'CONSERVATIVE' | 'STANDARD' | 'AGGRESSIVE', number>>
      >
    >;
  };
};

export type Me = {
  userId: string;
  name: string;
  email: string | null;
  /** The signed-in coach's own organisation's name. */
  orgName: string;
  locale: LocaleCode;
  unitPref: 'metric' | 'imperial';
  unitPrefs: UnitPrefs;
  defaultCountry: string;
  currencyPref: CurrencyCode;
  roles: string[];
};

/** Response from /v1/auth/login and /v1/auth/refresh. */
export type AuthTokens = {
  /**
   * Native only (ADR-0029 Z1): sent only to a request with the body-transport header and no
   * session cookie. Web gets no token in a body; its HttpOnly cookies carry the session.
   */
  accessToken?: string;
  expiresIn: number;
  /** Native only, under the same rule as `accessToken`. */
  refreshToken?: string;
  me: Me;
};

export type ChangePasswordInput = { currentPassword: string; newPassword: string };

export type SignupCoachStartInput = {
  name: string;
  email: string;
  phone: string;
  password: string;
  joinCode?: string;
  humanToken?: string;
  timezone?: string;
};

export type UpdateMeInput = {
  locale?: LocaleCode;
  currencyPref?: CurrencyCode;
  unitPrefs?: UnitPrefs;
  defaultCountry?: string;
};

/** Coach-scoped Layer-3 narration override (ADR-0015 D2). */
export type CoachMealInstructions = {
  id: string;
  version: number;
  richText: string;
  plainText: string;
};

export type SavedCoachMealInstructions = CoachMealInstructions & {
  previousPlainText: string | null;
  changed: boolean;
  numericClaimWarning: boolean;
};

export type AttentionReason = { code: string; weight: number; since: string };

export type ClientListItem = {
  id: string;
  name: string;
  status: 'active' | 'archived';
  attentionScore: number;
  attentionReasons: AttentionReason[];
  latestWeightKg: number | null;
  goalPreset: string | null;
};

/** The row's status: one reason (RED_FLAG, CHECKIN_OVERDUE, OFF_TRACK, CHECKIN_DUE, NEW_CLIENT). */
export type RosterStatus = {
  /** null is on track. */
  code: string | null;
  needsAttention: boolean;
  /** Days since the earliest due check-in, in its outlet's calendar; null when none is overdue. */
  daysOverdue: number | null;
};

/**
 * One row of `GET /v1/roster`. Dates are YYYY-MM-DD; weights are kg. A field the role may not
 * read is null: goal.read for the goal, checkin.read for the status and check-in fields,
 * vitals.read for weights, plan.read for the plan.
 */
export type RosterRow = {
  id: string;
  name: string;
  goalPreset: Goal['preset'] | null;
  status: RosterStatus | null;
  /** Scheduled date of the latest completed check-in. */
  lastCheckInOn: string | null;
  /** That check-in's adherence rating, 1–5. */
  lastAdherence: number | null;
  /** Scheduled date of the earliest due check-in. */
  nextDueOn: string | null;
  weightKg: number | null;
  /** Latest weight minus the active goal's start weight. */
  weightChangeKg: number | null;
  /** Latest plan version that is not superseded or archived. */
  plan: { status: 'DRAFT' | 'PUBLISHED' | 'NEEDS_REVIEW'; version: number } | null;
};

export type RosterSort =
  'status' | 'name' | 'lastCheckIn' | 'nextDue' | 'weight' | 'weightChange' | 'adherence';

export type RosterStatusFilter = 'attention' | 'redFlag' | 'overdue' | 'new' | 'onTrack';

export type RosterQuery = {
  /** Without it the server picks its default (see `ClientScope`), as `/v1/today` does. */
  scope?: ClientScope;
  q?: string;
  /** Defaults to status: red flag, overdue (longest first), off track, due today, new, on track, then name. */
  sort?: RosterSort;
  dir?: 'asc' | 'desc';
  status?: RosterStatusFilter;
  /** The previous page's `nextCursor`, for the same sort and dir; 422 once its row has left the list. */
  cursor?: string;
  /** A 0-based place in the sorted, filtered list: the answer is the page of 50 that holds it. Not with `cursor`. */
  position?: number;
};

/** Rows per chip for the scope and the search, whatever the status filter. */
export type RosterCounts = Record<'all' | RosterStatusFilter, number>;

/** 50 rows per page; `nextCursor` is null on the last page. */
export type RosterPage = {
  scope: ClientScope;
  items: RosterRow[];
  nextCursor: string | null;
  counts: RosterCounts;
};

export type Client = {
  id: string;
  name: string;
  sex: 'F' | 'M';
  dob: string | null;
  phone: string | null;
  email: string | null;
  heightCm: number | null;
  activityLevel: number | null;
  medicalFlags: {
    pregnant?: boolean;
    conditions?: string[];
    physicianClearanceRequired?: boolean;
  } | null;
  intake: ClientIntake | null;
  status: 'active' | 'archived';
  createdAt: string;
};

/** POST /v1/clients/{clientId}/signature (F7.7): the client signed, and `signedAt` as sent. */
export type ClientSignature = { clientId: string; signedAt: string };

export type MacroTargets = {
  kcal: number;
  proteinG: number;
  fatG: number;
  carbsG: number;
  fiberG: number;
};

export type Goal = {
  id: string;
  preset: 'LOSE' | 'GAIN' | 'MAINTAIN' | 'RECOMP';
  rate: 'CONSERVATIVE' | 'STANDARD' | 'AGGRESSIVE';
  startDate: string;
  startWeightKg: number;
  targetWeightKg: number | null;
  targetDate: string | null;
  expectedWeeklyDeltaKg: number;
  /** Coach-resolved daily kcal. Null on goals created before calorie override. */
  targetKcal: number | null;
  initialTargets: MacroTargets | null;
  tdeeEstimate: number | null;
  checkinWeekday: number;
  status: 'ACTIVE' | 'ACHIEVED' | 'ABANDONED' | 'SUPERSEDED';
};

export type SaveActiveGoalInput = {
  activityLevel: 1.2 | 1.375 | 1.55 | 1.725 | 1.9;
  preset: Goal['preset'];
  rate: Goal['rate'];
  startWeightKg: number;
  targetWeightKg: number;
  targetKcal?: number;
};

export type Vitals = {
  id: string;
  /** ISO 8601 instant. */
  recordedAt: string;
  /**
   * The reading's day (YYYY-MM-DD) in the client's outlet. `GET .../vitals` always sends it;
   * optional only so fixtures written before it compile.
   */
  recordedOn?: string;
  weightKg: number | null;
  bodyFatPct: number | null;
  muscleMassKg: number | null;
  chestCm: number | null;
  waistCm: number | null;
  hipCm: number | null;
  armCm: number | null;
  armLeftCm: number | null;
  armRightCm: number | null;
  thighCm: number | null;
  thighLeftCm: number | null;
  thighRightCm: number | null;
  restingHr: number | null;
  bpSystolic: number | null;
  bpDiastolic: number | null;
  notes: string | null;
};

export type OnboardClientInput = {
  client: {
    name: string;
    sex: 'F' | 'M';
    dob?: string;
    phone?: string;
    email?: string;
    heightCm: number;
    activityLevel: 1.2 | 1.375 | 1.55 | 1.725 | 1.9;
    medicalFlags?: {
      pregnant?: boolean;
      conditions?: string[];
      physicianClearanceRequired?: boolean;
    };
    intake: SignedClientIntake;
  };
  vitals: {
    weightKg: number;
    bodyFatPct?: number;
    chestCm?: number;
    waistCm?: number;
    hipCm?: number;
    armCm?: number;
    armLeftCm?: number;
    armRightCm?: number;
    thighCm?: number;
    thighLeftCm?: number;
    thighRightCm?: number;
  };
  goal: {
    preset: Goal['preset'];
    rate: Goal['rate'];
    startWeightKg: number;
    targetWeightKg?: number;
    targetDate?: string;
    checkinWeekday?: number;
    bodyFatPct?: number;
    targetKcal?: number;
  };
  dietary?: Restriction[];
  /** The intake draft this finishes: its id becomes the client's; 409 `DRAFT_GONE` when it is not a live draft of the coach's. */
  draftId?: string;
};

/**
 * What an intake draft holds (F7.9): the onboarding fields saved so far, every one optional.
 * The server refuses unknown fields, so the signature never goes in a draft.
 */
export type IntakeDraftData = {
  client?: Partial<Omit<OnboardClientInput['client'], 'intake'>> & {
    intake?: { heightDisplayUnit?: 'cm' | 'ft_in' };
  };
  vitals?: Partial<OnboardClientInput['vitals']>;
  goal?: Partial<OnboardClientInput['goal']>;
  dietary?: Restriction[];
};

/** POST and PUT /v1/intake-drafts. `data` is at most 32 KB as JSON. */
export type IntakeDraftInput = { step: number; data: IntakeDraftData };

/** A coach's own draft. `updatedAt` is the last save; it is gone at `expiresAt` (30 days on). */
export type IntakeDraftSummary = {
  id: string;
  /** `data.client.name`, trimmed; null while it is empty. */
  clientName: string | null;
  step: number;
  updatedAt: string;
  expiresAt: string;
};

export type IntakeDraft = IntakeDraftSummary & { data: IntakeDraftData };

export type OnboardClientResult = {
  client: Client;
  vitals: Vitals;
  goal: Goal;
};

export type Restriction = {
  type:
    | 'ALLERGY_SEVERE'
    | 'ALLERGY_MILD'
    | 'INTOLERANCE'
    | 'DISLIKE'
    | 'RELIGIOUS'
    | 'ETHICAL'
    | 'MEDICAL'
    // The one non-exclusion type (ADR-0015 D6) — boosts rank, never excludes.
    | 'PREFERRED';
  code: string;
  note?: string | null;
};

export type DietaryProfile = {
  id: string;
  version: number;
  restrictions: Restriction[];
} | null;

/** A dry run of a dietary profile save (F7.6). Writes nothing. */
export type DietaryPreview = {
  /** Whether saving these restrictions moves `plan` to NEEDS_REVIEW: the save's `planFlagged`. */
  planFlagged: boolean;
  /** The client's live (PUBLISHED) version, the only one a save re-checks; null without one. */
  plan: { id: string; version: number } | null;
  /** The live version's items whose food carries an allergen of the new restrictions. */
  conflicts: PlanDrift['allergens']['conflicts'];
  /** The live version's items whose food breaks a food rule, each with the first rule it breaks. */
  ruleConflicts: PlanDrift['ruleConflicts'];
};

export type PlanSummary = {
  id: string;
  version: number;
  title: string | null;
  status: 'DRAFT' | 'PUBLISHED' | 'SUPERSEDED' | 'NEEDS_REVIEW' | 'ARCHIVED';
  targets: MacroTargets;
  publishedAt: string | null;
};

export type PortionUnit = {
  name: string;
  grams: number;
  step: number;
  max: number | null;
  maxGrams: number | null;
};

export type PlanItem = {
  id: string;
  /** The item's option within its meal, 1 to 3 (stored in `day`; Plan design 5.4). */
  day: number;
  mealIndex: number;
  mealSlot: 'breakfast' | 'lunch' | 'dinner' | 'snack';
  mealName: string;
  foodName: string;
  foodId: string;
  portionGrams: number;
  unit: PortionUnit;
  amount: number;
  macros: { kcal: number; proteinG: number; fatG: number; carbsG: number };
  macrosSource: 'food_db' | 'coach_override';
  prepNotes: string | null;
  position: number;
};

/** A version as the versions list and the plan reads send it (F7.5). */
export type PlanVersion = PlanSummary & {
  clientId: string;
  generationId: string | null;
  /** ISO 8601 with 'T' and an offset, as publishedAt here. */
  createdAt: string;
  /** Meals per day, from the version's generation or its last snack change; null without either. */
  mealCount: 3 | 4 | 5 | null;
  /** The check-in whose adjustment produced this version; null when generated from the goal. */
  checkIn: { id: string; scheduledFor: string } | null;
  startedFrom: { id: string; version: number } | null;
};

export type PlanResult = ProgressReading & {
  planId: string;
  version: number;
  from: string;
  to: string | null;
  weeks: number;
  weeklyChangeKg: number | null;
  goal: {
    preset: 'LOSE' | 'RECOMP' | 'MAINTAIN' | 'GAIN';
    rate: 'CONSERVATIVE' | 'STANDARD' | 'AGGRESSIVE';
    expectedWeeklyDeltaKg: number;
    estimated: boolean;
  } | null;
  checkIns: { done: number; expected: number };
  adherence: number | null;
  weighIns: { date: string; weightKg: number }[];
  ratings: number[];
};

/** One meal of a plan's pattern: its share of the day's energy and "about N kcal". */
export type PlanMeal = {
  mealIndex: number;
  mealSlot: 'breakfast' | 'lunch' | 'dinner' | 'snack';
  share: number;
  aboutKcal: number;
};

/** `meals` is the plan's pattern in order, from its generation; empty for a plan without one. */
export type PlanWithItems = { plan: PlanVersion; items: PlanItem[]; meals: PlanMeal[] };

type SnackBody = { mealCount: 3 | 4 | 5; shown: ShownPortion[] };
export type AddSnackBody = SnackBody & { override?: { reason: string } };
export type RemoveSnackBody = SnackBody & { mealIndex: number };
export type SnackRemoved = PlanWithItems & { notResized: { mealIndex: number; option: number }[] };
export type NewDraft = SnackRemoved;
export type SnackAdded = SnackRemoved & { snack: { mealIndex: number; empty: boolean } };

/**
 * An option's totals against its meal's share of the plan's energy. A meal with no option is one
 * empty option 1, never in range (O17).
 */
export type PlanOptionDrift = {
  mealIndex: number;
  mealSlot: 'breakfast' | 'lunch' | 'dinner' | 'snack';
  /** The option's number, 1 to 3. */
  option: number;
  /** The meal's share × the plan's kcal; null for a plan without a generation. */
  aboutKcal: number | null;
  kcal: number;
  proteinG: number;
  fatG: number;
  carbsG: number;
  /** From the catalog's fiber per 100 g; shown, not part of the range. */
  fiberG: number;
  empty: boolean;
  /** Signed whole percent off `aboutKcal` (+ over, - under); null when empty or unchecked. */
  offPct: number | null;
  /** kcal within `kcalTolerancePct` of the meal's share and each targeted macro within `macroTolerancePct`. */
  inRange: boolean;
};

/** Every option of every meal; publish needs acknowledgeDrift while any is out of range. */
export type PlanDrift = {
  planId: string;
  kcalTolerancePct: number;
  macroTolerancePct: number;
  options: PlanOptionDrift[];
  optionsInRange: number;
  /** The check publish runs against the client's current dietary profile. */
  allergens: {
    /** Codes the generation filtered the catalog on before solving; null without a generation. */
    solvedWith: string[] | null;
    /** The current profile's allergen codes, checked against every item now. */
    checkedAgainst: string[];
    /** Publish answers 422 ALLERGEN_CONFLICT while this is not empty. */
    conflicts: {
      itemId: string;
      foodId: string;
      foodName: string;
      day: number;
      mealIndex: number;
      allergen: string;
    }[];
  };
  ruleConflicts: {
    itemId: string;
    foodId: string;
    foodName: string;
    day: number;
    mealIndex: number;
    rule: ReligiousCode;
  }[];
};

/** A coach's note on a client (`GET`/`POST /v1/clients/{clientId}/notes`); `body` is HTML cleaned by the API to p, br, b, strong, i, em, ul, ol, li and a href (http, https, mailto), at most 4000 characters; an older note may be plain text. */
export type CoachNote = {
  id: string;
  clientId: string;
  outletId: string;
  coachId: string;
  body: string;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
};

export type CheckIn = {
  id: string;
  clientId: string;
  goalId: string;
  scheduledFor: string;
  completedAt: string | null;
  vitalsId: string | null;
  adherenceRating: number | null;
  coachNotes: string | null;
  engineOutput: Verdict | null;
  status: 'DUE' | 'COMPLETED' | 'SKIPPED';
  /** Linked vitals weight when present on list or GET /v1/check-ins/{id}. */
  weightKg?: number | null;
  /** The linked readings the edit form pre-fills; GET /v1/check-ins/{id} only. */
  restingHr?: number | null;
  bpSystolic?: number | null;
  bpDiastolic?: number | null;
  bodyFatPct?: number | null;
  muscleMassKg?: number | null;
  waistCm?: number | null;
  hipCm?: number | null;
  chestCm?: number | null;
};

/** A check-in on the progress axis. `date` is its own day (`scheduledFor`), not the submit day. */
export type ProgressCheckIn = {
  kind: 'CHECK_IN';
  id: string;
  goalId: string;
  date: string;
  status: CheckIn['status'];
  /** ISO 8601 instant, or null until completed. */
  completedAt: string | null;
  weightKg: number | null;
  /** weightKg minus the previous weighed check-in of the same goal (its start weight for the first). */
  changeKg: number | null;
  /** 1–5. */
  adherenceRating: number | null;
  verdict: Verdict['type'] | null;
  /** The verdict's `reasonData`; null without a verdict or for one stored before F7.8. */
  verdictReasons: VerdictReason[] | null;
  coachNotes: string | null;
};

/** A vitals entry no check-in links to (a linked entry is that check-in's weight). */
export type ProgressVitals = Omit<Vitals, 'recordedOn'> & { kind: 'VITALS'; date: string };

/** A plan version's last publish. `status` is the version's status now. */
export type ProgressPlanPublished = {
  kind: 'PLAN_PUBLISHED';
  id: string;
  version: number;
  status: PlanSummary['status'];
  /** ISO 8601 instant. */
  publishedAt: string;
  date: string;
};

export type ProgressEvent = ProgressCheckIn | ProgressVitals | ProgressPlanPublished;

/**
 * GET /v1/clients/{clientId}/progress (F7.4). Dates are YYYY-MM-DD in the client's outlet.
 * Events come oldest first; on one day, plan publishes, then readings as measured and saved, then check-ins without one.
 */
export type ProgressSeries = {
  /** Today in the client's outlet, for the Today rule and overdue check-ins. */
  today: string;
  /** The active goal; null without one. */
  goal: Goal | null;
  events: ProgressEvent[];
};

export type DueCheckIn = {
  id: string;
  clientId: string;
  clientName: string;
  goalId: string;
  scheduledFor: string;
  status: string;
  overdueDays: number;
};

/** Why a client is on Today, as data for the UI to phrase. Dates are YYYY-MM-DD; `since` is ISO 8601 with an offset. */
export type TodayReason =
  | { kind: 'RED_FLAG'; since: string }
  | { kind: 'PLAN_NEEDS_REVIEW'; planId: string; planVersion: number }
  | { kind: 'CHECKIN_OVERDUE'; checkInId: string; scheduledFor: string; daysOverdue: number }
  | { kind: 'CHECKIN_DUE'; checkInId: string; scheduledFor: string }
  | { kind: 'DRAFT_AWAITING_PUBLISH'; planId: string; planVersion: number; madeAt: string };

/** A client's coach on Today (F7.10); `isViewer` when it is the signed-in coach. */
export type TodayCoach = { name: string; isViewer: boolean };

/** A red flag's figure; a weight change is negative for a loss, over `days` between two weights. */
export type FlaggedReading =
  | { flag: 'BP_CRISIS' | 'BP_ELEVATED_WITH_MEDICAL'; systolic: number; diastolic: number }
  | { flag: 'RHR_SPIKE'; bpm: number }
  | { flag: 'RAPID_LOSS'; changeKg: number; days: number };

/**
 * More of a reason (F7.10): the flags of the check-in that raised a red flag (needs checkin.read
 * and vitals.read), and the foods on a blocked plan that clash with the client's restrictions
 * (plan.read and dietary.read). `scheduledFor` is YYYY-MM-DD.
 */
export type TodayReasonDetail =
  | {
      kind: 'RED_FLAG';
      checkInId: string;
      scheduledFor: string;
      flags: string[];
      /** The first flag's figure; null when the check-in holds none. */
      reading: FlaggedReading | null;
      /** Flags after the first. */
      moreFlags: number;
    }
  | {
      kind: 'PLAN_NEEDS_REVIEW';
      conflicts: { foodName: string; allergen: string }[];
      ruleConflicts: { foodName: string; rule: ReligiousCode }[];
    };

export type TodayItem = {
  clientId: string;
  clientName: string;
  /** Latest weigh-in (`at` is ISO 8601 with an offset); null when none or no vitals.read. */
  lastWeight: { kg: number; at: string } | null;
  /** The newest 8 weigh-ins, oldest first; empty when none or no vitals.read. */
  weights: { kg: number; at: string; recordedOn?: string }[];
  /** The newest 3 coach notes, newest first; empty without notes.read. */
  notes: { id: string; body: string; createdAt: string }[];
  /** The published plan; null when there is none or no plan.read. */
  livePlan: { version: number; publishedAt: string } | null;
  reason: TodayReason;
  /** The client's active coach; null when unassigned. The API always sends it since F7.10. */
  coach?: TodayCoach | null;
  /** Null for other reasons or without the grant. The API always sends it since F7.10. */
  detail?: TodayReasonDetail | null;
};

/** This week's check-ins (Monday to Sunday in the outlet) the role may read; `endsOn` YYYY-MM-DD. */
export type TodayWeek = { done: number; total: number; endsOn: string };

/** A recent event on Today's rail; `planVersion` only on PLAN_PUBLISHED, `at` ISO 8601. */
export type TodayActivity = {
  kind: 'PLAN_PUBLISHED' | 'CLIENT_ADDED';
  clientId: string;
  clientName: string;
  planVersion?: number;
  at: string;
  coach?: TodayCoach | null;
};

/**
 * Whose clients: `mine` (assigned to the signed-in coach) or `all` (every client the principal's
 * roles may list). The server defaults to `mine` with a coach profile and `all` without one.
 */
export type ClientScope = 'mine' | 'all';

/** GET /v1/today. Groups come in urgency order; overdue is sorted by days, most first. */
export type Today = {
  /** The scope the server applied. */
  scope: ClientScope;
  groups: {
    redFlags: TodayItem[];
    plansBlocked: TodayItem[];
    overdue: TodayItem[];
    dueToday: TodayItem[];
    drafts: TodayItem[];
    /** The signed-in coach's own intake drafts, newest save first, whatever the scope. */
    intakeDrafts: IntakeDraftSummary[];
  };
  counts: TodayCounts;
  /** The soonest check-in due after today (YYYY-MM-DD), for the all-clear state; null when none. */
  nextDueOn: string | null;
  /** Null when the role may read no check-in in the scope. The API always sends it since F7.10. */
  week?: TodayWeek | null;
  /**
   * At most 5 events of the last 7 days, newest first; under `mine` only the signed-in coach's
   * own. The API always sends it since F7.10.
   */
  activity?: TodayActivity[];
};

export type TodayCounts = Record<keyof Today['groups'], number>;

/** GET /v1/pulse. `etag` equals the ETag header; send it back as If-None-Match. */
export type Pulse = {
  scope: ClientScope;
  unreadCount: number;
  counts: TodayCounts;
  etag: string;
};

export type Verdict = {
  type:
    | 'INSUFFICIENT_DATA'
    | 'HOLD'
    | 'ADHERENCE_FOCUS'
    | 'PLATEAU_PROTOCOL'
    | 'ADJUST_TARGETS'
    | 'REFER_REVIEW';
  confidence: number;
  reasons: string[];
  /** The reasons as data for the UI to phrase (F7.8); absent on verdicts stored before F7.8. */
  reasonData?: VerdictReason[];
  progress?: WeightProgress;
  actualWeeklyDeltaKg?: number;
  expectedWeeklyDeltaKg?: number;
  observedTdeeEstimate?: number;
  deltaKcalPerDay?: number;
  newTargets?: MacroTargets;
  clampedBySafety?: boolean;
  meanAdherence?: number;
  flags?: string[];
  /** Layer-3 adaptive narrative (digit-free); optional on older rows. */
  narrative?: {
    title: string;
    coachSummary: string;
    clientSummary: string;
  };
};

export type ClientDetail = {
  client: Client;
  goal: Goal | null;
  latestWeightKg: number | null;
  goalProgressPct: number | null;
  /** The client's row status on the roster; null for an archived client, who has no row. */
  status: RosterStatus | null;
  dietaryProfile: DietaryProfile;
  plans: PlanSummary[];
  recentCheckIns: CheckIn[];
};

export type Food = {
  id: string;
  name: string;
  nameUr: string | null;
  foodGroup: string;
  per100g: { kcal: number; proteinG: number; fatG: number; carbsG: number; fiberG: number };
  allergenTags: string[];
  servingUnits: { name: string; grams: number }[];
  unit: PortionUnit;
  brokenRule?: ReligiousCode | null;
};

export const NOTIFICATION_TYPES = [
  'CHECKIN_DUE',
  'CHECKIN_OVERDUE',
  'OFF_TRACK',
  'RED_FLAG',
  'PLAN_NEEDS_REVIEW',
  'PLAN_PUBLISHED',
  'MILESTONE',
  'SYSTEM',
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

/** The types the Inbox shows; the server counts, lists and marks only these (equals modules' set, a test checks). */
export const INBOX_NOTIFICATION_TYPES = [
  'CHECKIN_DUE',
  'CHECKIN_OVERDUE',
  'OFF_TRACK',
  'RED_FLAG',
  'PLAN_NEEDS_REVIEW',
] as const satisfies readonly NotificationType[];

export type Notification = {
  id: string;
  type: NotificationType;
  priority: 'HIGH' | 'NORMAL';
  payload: Record<string, unknown>;
  deepLink: string | null;
  /** ISO 8601 with 'T' and an offset, as createdAt. */
  readAt: string | null;
  /** ISO 8601 with 'T' and an offset, e.g. '2026-08-06T17:48:12.345Z' (B6: Hermes rejects other shapes). */
  createdAt: string;
  /** The client's name: the payload's, or the client row's for a plan-blocked notice. */
  clientName: string | null;
  /** An overdue check-in's days overdue today (from its check-in's date); null for other kinds. */
  overdueDays: number | null;
};

export type PlanDiffEntry = {
  mealIndex: number;
  /** The option's number, 1 to 3. */
  option: number;
  slot: string;
  foodId: string;
  foodName: string;
  kind: 'portion' | 'added' | 'removed';
  unit?: PortionUnit;
  fromGrams?: number;
  fromAmount?: number;
  toGrams?: number;
  toAmount?: number;
  kcalDelta: number;
};

/** A version's changes from the client's live version (F7.5). */
export type PlanDiff = {
  planId: string;
  /** Null without a live version; `entries` is then empty, as it is for the live version itself. */
  live: { id: string; version: number } | null;
  entries: PlanDiffEntry[];
};

export type ApplyResult = {
  plan: PlanSummary & { clientId: string };
  items: PlanItem[];
  diff: PlanDiffEntry[];
};

export type Problem = {
  type: string;
  title: string;
  status: number;
  code: string;
  detail?: string;
  /** Validation failures (422), one per failing field; `pointer` is a JSON pointer such as `#/clientId`. */
  errors?: { pointer: string; detail: string }[];
  /** Whole seconds to wait before trying again (a 429 with a wait: `ACCOUNT_LOCKED`). */
  retryAfterSeconds?: number;
  /** Request reference the API logs under; quote it when reporting a failure. */
  requestId?: string;
};

export type ShownFood = { id: string; foodId: string };
export type ShownPortion = ShownFood & { portionGrams: number };

export type PlanOp =
  | { op: 'set-portion'; itemId: string; portionGrams: number }
  | { op: 'swap'; itemId: string; foodId: string }
  | { op: 'remove'; itemId: string }
  | ({
      op: 'add';
      day: number;
      mealIndex: number;
      mealSlot: 'breakfast' | 'lunch' | 'dinner' | 'snack';
      foodId: string;
      shown?: ShownFood[];
    } & ({ portionGrams: number; kcal?: never } | { kcal: number; portionGrams?: never }))
  | {
      op: 'override-macros';
      itemId: string;
      macros: { kcal: number; proteinG: number; fatG: number; carbsG: number };
      reason?: string | undefined;
    }
  | { op: 'apply-day-to-week'; day: number }
  | { op: 'set-title'; title: string }
  /** The solver fills the next option of the meal; the only op of its request; at most 3 options. */
  | { op: 'add-option'; mealIndex: number; override?: { reason: string } }
  /** The later options move up; refused for the meal's last one. */
  | { op: 'remove-option'; mealIndex: number; option: number; shown?: ShownFood[] }
  | { op: 'fit-amounts'; mealIndex: number; option: number; shown?: ShownFood[] };

export type PlanCheck = Pick<PlanWithItems, 'plan' | 'items'> & { drift: PlanDrift };

export type PublishPlanBody = {
  reviewed: true;
  acknowledgeDrift?: boolean;
  shown?: ShownPortion[];
};
