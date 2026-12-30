import { describe, expect, it } from 'vitest';
import { ApiError } from '@gymos/contracts';
import type {
  ClientDetail,
  PlanDiff,
  PlanDrift,
  PlanOptionDrift,
  PlanVersion,
} from '@gymos/contracts';
import { draftVersion, uncheckedDrift } from './plan-deck-edit-fixture';
import { planReview, publishFailure } from './plan-deck-review';

type Option = Pick<PlanOptionDrift, 'inRange' | 'aboutKcal'>;
type Conflict = Pick<PlanDrift['allergens']['conflicts'][number], 'mealIndex' | 'day' | 'allergen'>;

const client: ClientDetail['client'] = {
  id: 'c1',
  name: 'Demo client',
  sex: 'F',
  dob: null,
  phone: null,
  email: null,
  heightCm: null,
  activityLevel: null,
  medicalFlags: null,
  intake: null,
  status: 'active',
  createdAt: '2026-12-01T09:00:00Z',
};

const optionOf = (over: Option, i: number): PlanOptionDrift => ({
  mealIndex: 0,
  mealSlot: 'lunch',
  option: i + 1,
  kcal: 500,
  proteinG: 30,
  fatG: 15,
  carbsG: 60,
  fiberG: 8,
  empty: false,
  offPct: null,
  ...over,
});
const IN: Option = { inRange: true, aboutKcal: 500 };
const OFF: Option = { inRange: false, aboutKcal: 500 };
const UNCHECKED: Option = { inRange: false, aboutKcal: null };

const review = (
  over: {
    status?: PlanVersion['status'];
    checkIn?: PlanVersion['checkIn'];
    live?: number;
    drafts?: number[];
    options?: Option[];
    solvedWith?: string[] | null;
    conflicts?: Conflict[];
    rules?: PlanDrift['ruleConflicts'];
    diff?: PlanDiff | null;
  } = {},
) => {
  const options = (over.options ?? [IN, IN]).map(optionOf);
  const plan = draftVersion({
    id: 'p2',
    version: 2,
    status: over.status ?? 'DRAFT',
    checkIn: over.checkIn ?? null,
  });
  const live =
    over.live === undefined
      ? []
      : [
          draftVersion({
            id: 'p1',
            version: over.live,
            status: 'PUBLISHED',
            publishedAt: '2026-12-01T09:00:00Z',
          }),
        ];
  return planReview({
    detail: {
      client,
      plans: [
        plan,
        ...live,
        ...(over.drafts ?? []).map((version) => draftVersion({ id: `d${version}`, version })),
      ],
      goal: null,
      latestWeightKg: null,
      goalProgressPct: null,
      status: null,
      dietaryProfile: null,
      recentCheckIns: [],
    },
    plan: { plan, items: [], meals: [] },
    drift: uncheckedDrift({
      planId: plan.id,
      options,
      optionsInRange: options.filter((o) => o.inRange).length,
      allergens: {
        solvedWith: over.solvedWith === undefined ? [] : over.solvedWith,
        checkedAgainst: [],
        conflicts: (over.conflicts ?? []).map((conflict, i) => ({
          itemId: `i${i + 1}`,
          foodId: 'f1',
          foodName: 'Food',
          ...conflict,
        })),
      },
      ruleConflicts: over.rules ?? [],
    }),
    diff: over.diff ?? null,
  });
};

describe('planReview (5.9)', () => {
  it('a first plan: what the client gets, and one box', () => {
    expect(review()).toEqual({
      label: 'Review and publish',
      hint: 'Version 2 for Demo client. It becomes the plan the client follows.',
      blocked: null,
      rows: [
        { label: 'Options in range', value: '2 of 2' },
        { label: 'Allergy check', value: 'Passed, before and after fitting' },
      ],
      outside: null,
      publish: 'Publish version 2',
      published: 'Version 2 published.',
    });
  });
  it('over a live version it says which one it replaces', () => {
    const r = review({ live: 1 });
    expect(r?.hint).toBe('Version 2 for Demo client. It replaces the version the client has now.');
    expect(r?.published).toBe('Version 2 published. Version 1 replaced.');
  });
  it.each([
    [[1], ' Draft version 1 will be closed.'],
    [[1, 0], ' Draft versions 0 and 1 will be closed.'],
    [[3], ''],
  ])('names the older drafts that publishing closes: %s (O508)', (drafts, line) => {
    expect(review({ drafts })?.hint).toBe(
      `Version 2 for Demo client. It becomes the plan the client follows.${line}`,
    );
  });
  it('options outside the range need their own box, counted', () => {
    expect(review({ options: [IN, OFF] })?.outside).toBe('Publish with 1 option outside the range');
    expect(review({ options: [OFF, OFF] })?.outside).toBe(
      'Publish with 2 options outside the range',
    );
  });
  it('a plan with no range to check against never claims one', () => {
    const r = review({ options: [UNCHECKED, UNCHECKED], solvedWith: null });
    expect(r?.rows).toEqual([
      { label: 'Options in range', value: 'Not checked' },
      { label: 'Allergy check', value: 'Passed, after fitting' },
    ]);
    expect(r?.outside).toBe('Publish with 2 options not checked against a range');
  });
  it('a food that breaks a rule blocks it too, after an allergen (O501)', () => {
    const egg: PlanDrift['ruleConflicts'][number] = {
      itemId: 'i1',
      mealIndex: 0,
      day: 1,
      foodId: 'e',
      foodName: 'egg',
      rule: 'vegan',
    };
    const line =
      "1 option breaks a food rule. Egg isn't marked as vegan. Replace it first; a plan that breaks a food rule can't be published.";
    expect(review({ rules: [egg] })?.blocked).toBe(line);
    expect(
      review({ rules: [egg], conflicts: [{ mealIndex: 1, day: 1, allergen: 'peanut' }] })?.blocked,
    ).toBe(
      `1 option contains peanut. Replace it first; a plan with an allergen cannot be published. ${line}`,
    );
  });
  it('an allergen blocks it and names what to replace', () => {
    const peanut = { mealIndex: 0, day: 1, allergen: 'peanut' };
    expect(review({ conflicts: [peanut, peanut] })?.blocked).toBe(
      '1 option contains peanut. Replace it first; a plan with an allergen cannot be published.',
    );
    expect(
      review({ conflicts: [peanut, { mealIndex: 1, day: 2, allergen: 'milk' }] })?.blocked,
    ).toBe(
      '2 options contain peanut and milk. Replace them first; a plan with an allergen cannot be published.',
    );
  });
  it('a check-in draft counts its changes from the live version', () => {
    const entry = (kind: PlanDiff['entries'][number]['kind']): PlanDiff['entries'][number] => ({
      mealIndex: 0,
      option: 1,
      slot: 'lunch',
      foodId: 'f1',
      foodName: 'Food',
      kind,
      kcalDelta: -5,
    });
    const diff = {
      planId: 'p2',
      live: { id: 'p1', version: 1 },
      entries: [entry('portion'), entry('portion'), entry('removed')],
    };
    expect(
      review({ live: 1, checkIn: { id: 'k1', scheduledFor: '2026-12-01' }, diff })?.rows.at(-1),
    ).toEqual({
      label: 'Changes from version 1',
      value: '2 portions resized, 1 food removed',
    });
    expect(review({ live: 1, diff })?.rows).toHaveLength(2);
  });
  it('a plan waiting for review can be published again; a live one has no review', () => {
    expect(review({ status: 'NEEDS_REVIEW' })?.label).toBe('Review plan');
    expect(review({ status: 'PUBLISHED' })).toBeNull();
  });
});

describe('publishFailure', () => {
  it('tells a plan gone elsewhere, changed checks, a lost answer and the rest apart', () => {
    const refused = (code: string) => publishFailure(new ApiError(422, code, 'x'));
    expect(refused('PLAN_NOT_PUBLISHABLE')).toEqual({ kind: 'moved' });
    expect(refused('ALLERGEN_CONFLICT')).toMatchObject({ kind: 'failed', reread: true });
    expect(refused('FOOD_RULE_CONFLICT')).toEqual(refused('ALLERGEN_CONFLICT'));
    expect(refused('DRIFT_ACK_REQUIRED')).toMatchObject({ kind: 'failed', reread: true });
    expect(publishFailure(new TypeError('Failed to fetch'))).toEqual({
      kind: 'failed',
      line: 'The connection dropped. Try again.',
      reread: true,
    });
    expect(refused('INTERNAL')).toMatchObject({ reread: false });
    expect(publishFailure(new ApiError(503, 'INTERNAL', 'x'))).toMatchObject({ reread: true });
  });
});
