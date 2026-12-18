import { describe, expect, it } from 'vitest';
import { ApiError } from '@gymos/contracts';
import type {
  ClientDetail,
  PlanDiff,
  PlanDrift,
  PlanItem,
  PlanOptionDrift,
  PlanWithItems,
  Restriction,
} from '@gymos/contracts';
import {
  escapeGoesBack,
  generateOutcome,
  pdfName,
  planDeckState,
  planDeckView,
  signedPct,
} from './plan-deck-view';

const restriction = (type: Restriction['type'], code: string): Restriction => ({ type, code });

const detail = (over: Partial<ClientDetail> = {}, restrictions: Restriction[] = []) =>
  ({
    client: { id: 'c1', name: 'Demo client 8' },
    goal: { id: 'g1' },
    dietaryProfile: { id: 'd1', version: 1, restrictions },
    plans: [],
    ...over,
  }) as unknown as ClientDetail;

const item = (
  id: string,
  mealIndex: number,
  option: number,
  foodName: string,
  grams: number,
  kcal: number,
  position = 0,
): PlanItem => ({
  id,
  day: option,
  mealIndex,
  mealSlot: mealIndex === 2 ? 'snack' : mealIndex === 0 ? 'breakfast' : 'lunch',
  mealName: 'x',
  foodName,
  foodId: `f-${foodName}`,
  portionGrams: grams,
  macros: { kcal, proteinG: 1, fatG: 1, carbsG: 1 },
  macrosSource: 'food_db',
  prepNotes: null,
  position,
});

const plan = (
  status: PlanWithItems['plan']['status'],
  over: Partial<PlanWithItems['plan']> = {},
): PlanWithItems => ({
  plan: {
    id: 'p3',
    clientId: 'c1',
    version: 3,
    title: null,
    status,
    targets: { kcal: 1890, proteinG: 150, carbsG: 160, fatG: 72, fiberG: 28 },
    publishedAt: status === 'DRAFT' ? null : '2026-08-06T09:00:00+05:00',
    createdAt: '2026-08-05T09:00:00+05:00',
    mealCount: 4,
    checkIn: null,
    ...over,
  },
  items: [
    item('i2', 0, 1, 'paratha', 80, 260, 1),
    item('i1', 0, 1, 'eggs', 100, 144, 0),
    item('i3', 0, 2, 'oats', 50, 190),
    item('i4', 1, 1, 'chicken breast', 180, 297),
    item('i5', 2, 1, 'peanut butter', 16, 94),
  ],
  meals: [
    { mealIndex: 0, mealSlot: 'breakfast', share: 0.25, aboutKcal: 473 },
    { mealIndex: 1, mealSlot: 'lunch', share: 0.35, aboutKcal: 662 },
    { mealIndex: 2, mealSlot: 'snack', share: 0.12, aboutKcal: 227 },
  ],
});

const opt = (
  mealIndex: number,
  option: number,
  kcal: number,
  offPct: number | null,
  inRange: boolean,
): PlanOptionDrift => ({
  mealIndex,
  mealSlot: 'breakfast',
  option,
  aboutKcal: 473,
  kcal,
  proteinG: 0,
  fatG: 0,
  carbsG: 0,
  fiberG: 0,
  empty: false,
  offPct,
  inRange,
});

const drift = (conflicts: PlanDrift['allergens']['conflicts'] = []): PlanDrift => ({
  planId: 'p3',
  kcalTolerancePct: 5,
  macroTolerancePct: 5,
  options: [
    opt(0, 1, 1404, 0, true),
    opt(0, 2, 1190, 7, false),
    opt(1, 1, 683, -12, false),
    opt(2, 1, 94, 0, true),
  ],
  optionsInRange: 2,
  allergens: { solvedWith: [], checkedAgainst: [], conflicts },
});

const view = (p: PlanWithItems, d = drift(), r: Restriction[] = [], diff: PlanDiff | null = null) =>
  planDeckView({ detail: detail({}, r), plan: p, drift: d, diff });

describe('signedPct (14.3: a true minus, "+" for over)', () => {
  it('signs and rounds', () => {
    expect(signedPct(7)).toBe('+7%');
    expect(signedPct(-12)).toBe('−12%');
    expect(signedPct(0)).toBe('0%');
  });
});

describe('planDeckView head (5.3)', () => {
  it('live: Version n, the Live chip, "since" the publish day, no line, the PDF action', () => {
    const v = view(plan('PUBLISHED'));
    expect(v.heading).toBe('Version 3');
    expect(v.chip).toEqual({ label: 'Live', tone: 'live' });
    expect(v.caption).toBe('since 6 Aug');
    expect(v.line).toBeNull();
    expect(v.pdf).toBe(true);
    expect(v.light).toBe('clear');
    expect(v.kcal).toBe('1,890');
  });
  it('a named plan heads with its name and the caption starts with its version', () => {
    const v = view(plan('PUBLISHED', { title: 'Ramadan plan' }));
    expect(v.heading).toBe('Ramadan plan');
    expect(v.caption).toBe('version 3, since 6 Aug');
  });
  it('a draft from a check-in: hollow Draft chip, the check-in day, the draft line, no PDF', () => {
    const v = view(
      plan('DRAFT', { checkIn: { id: 'ci', scheduledFor: '2026-07-30' }, publishedAt: null }),
    );
    expect(v.chip).toEqual({ label: 'Draft', tone: 'draft' });
    expect(v.caption).toBe('from the 30 Jul check-in');
    expect(v.line).toEqual({
      text: 'The client cannot see this version until you publish.',
      warn: false,
    });
    expect(v.pdf).toBe(false);
    expect(v.light).toBe('draft');
  });
  it('needs review: the flag chip, "live since", the warn line naming the allergens in conflict', () => {
    const v = view(
      plan('NEEDS_REVIEW'),
      drift([
        {
          itemId: 'i5',
          foodId: 'f',
          foodName: 'peanut butter',
          day: 1,
          mealIndex: 2,
          allergen: 'peanut',
        },
      ]),
    );
    expect(v.chip).toEqual({ label: 'Needs review', tone: 'flag' });
    expect(v.caption).toBe('live since 6 Aug');
    expect(v.light).toBe('flag');
    expect(v.line).toEqual({
      text: 'The dietary profile changed: peanut was added as a severe allergy. The plan is blocked until you review it.',
      warn: true,
    });
  });
  it('the macro key is the targets as sent; the bar names the energy shares from core', () => {
    const v = view(plan('PUBLISHED'));
    expect(v.macros.map((m) => m.grams)).toEqual([150, 160, 72]);
    expect(v.fibreG).toBe(28);
    expect(v.barName).toBe(
      "Share of the day's energy: protein 32 percent, carbohydrate 34 percent, fat 34 percent",
    );
  });
});

describe('planDeckView meals and options (5.4, 5.5)', () => {
  it('meals follow the pattern, with "about N kcal" from the API', () => {
    const v = view(plan('PUBLISHED'));
    expect(v.meals.map((m) => [m.name, m.about])).toEqual([
      ['Breakfast', 'about 473 kcal'],
      ['Lunch', 'about 662 kcal'],
      ['Snack', 'about 227 kcal'],
    ]);
  });
  it('options are lettered, their foods in position order, energy and mark from the drift', () => {
    const [breakfast, lunch] = view(plan('PUBLISHED')).meals;
    const [a, b] = breakfast?.options ?? [];
    expect(a?.letter).toBe('A');
    // Direction A (O401): one food per line, the amount in its own column.
    expect(a?.foods).toEqual([
      { key: 'i1', amount: '100 g', name: 'Eggs', change: null },
      { key: 'i2', amount: '80 g', name: 'Paratha', change: null },
    ]);
    expect(a?.removed).toEqual([]);
    expect(a?.kcal).toBe('1,404');
    expect(a?.mark).toEqual({ tone: 'in', text: 'in range' });
    expect(a?.label).toBe(
      'Breakfast, option A: 100 g eggs, 80 g paratha. 1,404 kilocalories, in range',
    );
    expect(b?.mark).toEqual({ tone: 'off', text: '+7%' });
    expect(lunch?.options[0]?.mark).toEqual({ tone: 'off', text: '−12%' });
  });
  it('an option with an allergen of the client says so in the row and its sheet', () => {
    const v = view(
      plan('NEEDS_REVIEW'),
      drift([
        {
          itemId: 'i5',
          foodId: 'f',
          foodName: 'peanut butter',
          day: 1,
          mealIndex: 2,
          allergen: 'peanut',
        },
      ]),
    );
    const snack = v.meals[2]?.options[0];
    expect(snack?.mark).toEqual({ tone: 'allergy', text: 'allergy' });
    expect(snack?.sub).toBe('Contains peanut. Replace it before you publish.');
    expect(snack?.label.endsWith('contains an allergen')).toBe(true);
    expect(snack?.sheet.rows[0]?.allergen).toBe(
      'Contains peanut, a severe allergy for this client.',
    );
  });
  it('a plan without a pattern takes its meals from its items, with no "about"', () => {
    const v = view({ ...plan('PUBLISHED'), meals: [] });
    expect(v.meals.map((m) => [m.name, m.about])).toEqual([
      ['Breakfast', null],
      ['Lunch', null],
      ['Snack', null],
    ]);
  });
  it('an option the drift does not know is a broken read, not a blank row', () => {
    const d = drift();
    expect(() => view(plan('PUBLISHED'), { ...d, options: d.options.slice(1) })).toThrow(
      /no drift for meal 0 option 1/,
    );
  });
});

describe('change marks in the rows (5.5, shared 9.55; direction A, O401)', () => {
  const diffOf = (
    entries: PlanDiff['entries'],
    live: PlanDiff['live'] = { id: 'p2', version: 2 },
  ): PlanDiff => ({ planId: 'p3', live, entries });
  const entry = (over: Partial<PlanDiff['entries'][number]>): PlanDiff['entries'][number] => ({
    mealIndex: 0,
    option: 1,
    slot: 'breakfast',
    foodId: 'f-eggs',
    foodName: 'eggs',
    kind: 'portion',
    kcalDelta: 0,
    ...over,
  });
  const changes = diffOf([
    entry({ kind: 'portion', foodId: 'f-eggs', fromGrams: 120, toGrams: 100 }),
    entry({ kind: 'added', foodId: 'f-paratha', foodName: 'paratha', toGrams: 80 }),
    entry({ kind: 'removed', foodId: 'f-toast', foodName: 'toast', fromGrams: 40 }),
    entry({ kind: 'removed', mealIndex: 1, foodId: 'f-rice', foodName: 'rice', fromGrams: 150 }),
  ]);
  it('a draft marks each changed food in place: "was", "new", and the removed food struck', () => {
    const v = view(plan('DRAFT', { publishedAt: null }), drift(), [], changes);
    const a = v.meals[0]?.options[0];
    expect(a?.foods).toEqual([
      { key: 'i1', amount: '100 g', name: 'Eggs', change: { kind: 'was', was: '120 g' } },
      { key: 'i2', amount: '80 g', name: 'Paratha', change: { kind: 'new' } },
    ]);
    expect(a?.removed).toEqual([{ key: 'f-toast', amount: '40 g', name: 'Toast' }]);
    expect(a?.label).toBe(
      'Breakfast, option A: 100 g eggs, 80 g paratha. 1,404 kilocalories, in range. 3 changes from version 2',
    );
    expect(v.meals[0]?.options[1]?.foods[0]?.change).toBeNull();
    expect(v.meals[1]?.options[0]?.removed).toEqual([
      { key: 'f-rice', amount: '150 g', name: 'Rice' },
    ]);
  });
  it('a live plan, and a draft with no live version, show no marks', () => {
    expect(view(plan('PUBLISHED'), drift(), [], changes).meals[0]?.options[0]?.removed).toEqual([]);
    const first = view(plan('DRAFT', { publishedAt: null }), drift(), [], diffOf([], null));
    expect(first.meals[0]?.options[0]?.foods.every((f) => f.change === null)).toBe(true);
  });
});

describe('change marks match on the slot and the food (server key mealIndex:slot:day:foodId)', () => {
  const entry = (over: Partial<PlanDiff['entries'][number]>): PlanDiff['entries'][number] => ({
    mealIndex: 0,
    option: 1,
    slot: 'breakfast',
    foodId: 'f-eggs',
    foodName: 'eggs',
    kind: 'portion',
    fromGrams: 120,
    toGrams: 100,
    kcalDelta: 0,
    ...over,
  });
  const diffOf = (entries: PlanDiff['entries']): PlanDiff => ({
    planId: 'p3',
    live: { id: 'p2', version: 2 },
    entries,
  });
  const draft = (d: PlanDiff, p = plan('DRAFT', { publishedAt: null })) => view(p, drift(), [], d);

  it('an entry for the same food in another slot marks nothing', () => {
    const v = draft(diffOf([entry({ slot: 'lunch' })]));
    expect(v.meals[0]?.options[0]?.foods.every((f) => f.change === null)).toBe(true);
  });
  it('two items with the same food in one option are not marked: the one entry cannot say which', () => {
    const p = plan('DRAFT', { publishedAt: null });
    const twin = {
      ...p,
      items: [item('t1', 0, 1, 'eggs', 100, 144, 0), item('t2', 0, 1, 'eggs', 60, 86, 1)],
    };
    const v = draft(diffOf([entry({})]), twin);
    expect(v.meals[0]?.options[0]?.foods.map((f) => f.change)).toEqual([null, null]);
  });
});

describe('calories in range, a macro off (owner O404, 2b): no percentage', () => {
  const macro: PlanDrift = {
    ...drift(),
    options: [
      opt(0, 1, 1404, 3, false),
      opt(0, 2, 1190, 0, false),
      opt(1, 1, 683, -12, false),
      opt(2, 1, 94, 0, true),
    ],
  };
  it('the mark, the label and the sheet total name the macros, never "+3%" or "0%"', () => {
    const v = view(plan('PUBLISHED'), macro);
    const a = v.meals[0]?.options[0];
    expect(a?.mark).toEqual({ tone: 'off', text: 'macros off' });
    expect(a?.label).toContain('1,404 kilocalories, calories in range, macros out of range');
    expect(a?.sheet.total).toEqual({ tone: 'off', text: 'Macros out of range', kcal: '1,404' });
    expect(v.meals[0]?.options[1]?.mark).toEqual({ tone: 'off', text: 'macros off' });
  });
  it('calories outside the tolerance still show their signed percentage', () => {
    expect(view(plan('PUBLISHED'), macro).meals[1]?.options[0]?.mark).toEqual({
      tone: 'off',
      text: '−12%',
    });
  });
});

describe('an option with no range check (ADR-0001: no invented figure)', () => {
  const unchecked: PlanDrift = {
    ...drift(),
    options: [
      opt(0, 1, 1404, null, false),
      opt(0, 2, 1190, 7, false),
      opt(1, 1, 683, -12, false),
      opt(2, 1, 94, 0, true),
    ],
  };
  it('reads "not checked", never "out of range", with no mark and no Over or Under', () => {
    const o = view(plan('PUBLISHED'), unchecked).meals[0]?.options[0];
    expect(o?.mark).toBeNull();
    expect(o?.label).toContain('1,404 kilocalories, not checked against its range');
    expect(o?.label).not.toContain('out of range');
    expect(o?.sheet.total).toEqual({ tone: 'none', text: 'Not checked', kcal: '1,404' });
  });
});

describe('the changes read aloud (design 9.1)', () => {
  it('lists every change in words, for aria-describedby; null when there are none', () => {
    const d: PlanDiff = {
      planId: 'p3',
      live: { id: 'p2', version: 2 },
      entries: [
        {
          mealIndex: 0,
          option: 1,
          slot: 'breakfast',
          foodId: 'f-eggs',
          foodName: 'eggs',
          kind: 'portion',
          fromGrams: 120,
          toGrams: 100,
          kcalDelta: 0,
        },
        {
          mealIndex: 0,
          option: 1,
          slot: 'breakfast',
          foodId: 'f-paratha',
          foodName: 'paratha',
          kind: 'added',
          toGrams: 80,
          kcalDelta: 0,
        },
        {
          mealIndex: 0,
          option: 1,
          slot: 'breakfast',
          foodId: 'f-toast',
          foodName: 'toast',
          kind: 'removed',
          fromGrams: 40,
          kcalDelta: 0,
        },
      ],
    };
    const v = view(plan('DRAFT', { publishedAt: null }), drift(), [], d);
    expect(v.meals[0]?.options[0]?.changes).toBe('Eggs, was 120 g. Paratha, new. Toast, removed.');
    expect(v.meals[0]?.options[1]?.changes).toBeNull();
  });
});

describe('the option sheet (5.8, read-only)', () => {
  it('live: the meal target hint says a live plan cannot be edited; rows show the amount as text', () => {
    const s = view(plan('PUBLISHED')).meals[0]?.options[1]?.sheet;
    expect(s?.title).toBe('Breakfast, option B');
    expect(s?.hint).toBe(
      'This meal should come to about 473 kcal, give or take 5%. A live plan cannot be edited.',
    );
    expect(s?.rows).toEqual([
      { id: 'i3', name: 'Oats', kcal: '190 kcal', amount: '50 g', allergen: null },
    ]);
    expect(s?.total).toEqual({ tone: 'off', text: 'Over by 7%', kcal: '1,190' });
  });
  it('a draft keeps only the target sentence; under is "Under by"', () => {
    const s = view(plan('DRAFT')).meals[1]?.options[0]?.sheet;
    expect(s?.hint).toBe('This meal should come to about 662 kcal, give or take 5%.');
    expect(s?.total).toEqual({ tone: 'off', text: 'Under by 12%', kcal: '683' });
  });
});

describe('the safety line and Kept out (5.2, 5.6)', () => {
  it('without restrictions: no safety line, "None recorded"', () => {
    const v = view(plan('PUBLISHED'));
    expect(v.safety).toBeNull();
    expect(v.keptOut).toEqual([
      { label: 'Allergies', value: 'None recorded' },
      { label: 'Rules', value: 'None recorded' },
      { label: 'Checked', value: 'Before and after fitting' },
    ]);
  });
  it('a severe allergy and a religious rule', () => {
    const v = view(plan('PUBLISHED'), drift(), [
      restriction('ALLERGY_SEVERE', 'allergen:peanut'),
      restriction('RELIGIOUS', 'religious:halal'),
      restriction('PREFERRED', 'chicken'),
    ]);
    expect(v.safety).toBe('Severe allergy: peanut. Kept out of every plan.');
    expect(v.keptOut.slice(0, 2)).toEqual([
      { label: 'Severe allergy', value: 'Peanut' },
      { label: 'Rules', value: 'Halal' },
    ]);
  });
  it('needs review counts the options that failed the check', () => {
    const c = { foodId: 'f', foodName: 'x', allergen: 'peanut' };
    const v = view(
      plan('NEEDS_REVIEW'),
      drift([
        { ...c, itemId: 'a', day: 1, mealIndex: 2 },
        { ...c, itemId: 'b', day: 1, mealIndex: 2 },
        { ...c, itemId: 'c', day: 2, mealIndex: 0 },
      ]),
    );
    expect(v.keptOut[2]).toEqual({ label: 'Checked', value: 'Failed on 2 options' });
  });
  it('a plan without a generation was only checked after fitting', () => {
    const d = drift();
    const v = view(plan('PUBLISHED'), {
      ...d,
      allergens: { ...d.allergens, solvedWith: null },
    });
    expect(v.keptOut[2]).toEqual({ label: 'Checked', value: 'After fitting' });
  });
});

describe('planDeckState (6)', () => {
  const q = <T>(data: T | undefined, isError = false) => ({ data, isError });
  const base = {
    detail: q(detail()),
    planId: null as string | null,
    plan: q<PlanWithItems>(undefined),
    drift: q<PlanDrift>(undefined),
    diff: q<PlanDiff>(undefined),
    generating: false,
    generateError: null as unknown,
  };
  it('loading until the client, then the plan and its drift, are here', () => {
    expect(planDeckState({ ...base, detail: q(undefined) }).kind).toBe('loading');
    expect(planDeckState({ ...base, planId: 'p3' }).kind).toBe('loading');
    expect(planDeckState({ ...base, planId: 'p3', plan: q(plan('DRAFT')) }).kind).toBe('loading');
    expect(
      planDeckState({ ...base, planId: 'p3', plan: q(plan('PUBLISHED')), drift: q(drift()) }).kind,
    ).toBe('plan');
  });
  it('a draft also waits for its changes from the live version, so the marks never pop in', () => {
    const draft = { ...base, planId: 'p3', plan: q(plan('DRAFT')), drift: q(drift()) };
    expect(planDeckState(draft).kind).toBe('loading');
    const diff: PlanDiff = { planId: 'p3', live: null, entries: [] };
    expect(planDeckState({ ...draft, diff: q(diff) })).toMatchObject({ kind: 'plan', diff });
    expect(planDeckState({ ...draft, diff: q<PlanDiff>(undefined, true) }).kind).toBe('error');
    // A diff for another version (cached before a generate) is not this draft's.
    expect(planDeckState({ ...draft, diff: q({ ...diff, planId: 'p2' }) }).kind).toBe('error');
    expect(
      planDeckState({ ...draft, diff: { ...q({ ...diff, planId: 'p2' }), isFetching: true } }).kind,
    ).toBe('loading');
  });
  it('any failed read is the error note', () => {
    expect(planDeckState({ ...base, detail: q(undefined, true) }).kind).toBe('error');
    expect(planDeckState({ ...base, planId: 'p3', drift: q(undefined, true) }).kind).toBe('error');
  });
  it('without a plan: no goal, else no plan, generating, or what generate answered', () => {
    expect(planDeckState({ ...base, detail: q(detail({ goal: null })) }).kind).toBe('nogoal');
    expect(planDeckState(base).kind).toBe('none');
    expect(planDeckState({ ...base, generating: true }).kind).toBe('generating');
    const gate = new ApiError(403, 'BLOCKED_REQUIRES_OVERRIDE', 'Safety gate', 'pregnant');
    expect(planDeckState({ ...base, generateError: gate }).kind).toBe('gate');
  });
  it('a plan read wins over an old generate answer', () => {
    const failed = new ApiError(422, 'SOLVER_FAILED', 'Plan generation failed');
    expect(
      planDeckState({
        ...base,
        planId: 'p3',
        plan: q(plan('DRAFT')),
        drift: q(drift()),
        diff: q<PlanDiff>({ planId: 'p3', live: null, entries: [] }),
        generateError: failed,
      }).kind,
    ).toBe('plan');
  });
});

describe('generateOutcome (6, O346 item 10)', () => {
  it('maps each refusal to its state', () => {
    expect(generateOutcome(new ApiError(422, 'SOLVER_FAILED', 'Plan generation failed'))).toEqual({
      kind: 'failed',
    });
    expect(generateOutcome(new ApiError(422, 'NO_ACTIVE_GOAL', 'Plan generation failed'))).toEqual({
      kind: 'nogoal',
    });
    expect(
      generateOutcome(
        new ApiError(
          429,
          'QUOTA_EXCEEDED',
          'Monthly plan generation quota exceeded',
          'used 5 of 5',
        ),
      ),
    ).toEqual({ kind: 'refused', line: 'Monthly plan generation quota exceeded.', retry: false });
    expect(
      generateOutcome(
        new ApiError(
          422,
          'CLIENT_PROFILE_INCOMPLETE',
          'Plan generation failed',
          JSON.stringify({
            code: 'CLIENT_PROFILE_INCOMPLETE',
            missing: ['heightCm', 'activityLevel'],
          }),
        ),
      ),
    ).toEqual({
      kind: 'refused',
      line: "The client's height and activity level are missing. Add them to the client's profile first.",
      retry: false,
    });
  });
  it('a dropped connection can be tried again', () => {
    expect(generateOutcome(new TypeError('Failed to fetch'))).toEqual({
      kind: 'refused',
      line: 'The connection dropped before the draft arrived. Try again.',
      retry: true,
    });
  });
});

describe('review fixes', () => {
  const q = <T>(data: T | undefined, isError = false) => ({ data, isError });
  it('an empty draft (O17) reads as no plan, so Generate fills it', () => {
    const empty = { ...plan('DRAFT'), items: [] };
    expect(
      planDeckState({
        detail: q(detail()),
        planId: 'p3',
        plan: q(empty),
        drift: q(drift()),
        diff: q<PlanDiff>(undefined),
        generating: false,
        generateError: null,
      }).kind,
    ).toBe('none');
  });
  it('a profile refusal whose detail is not JSON still says what to do', () => {
    expect(
      generateOutcome(
        new ApiError(422, 'CLIENT_PROFILE_INCOMPLETE', 'Plan generation failed', 'oops'),
      ),
    ).toEqual({
      kind: 'refused',
      line: "The client's profile is missing details. Add them first.",
      retry: false,
    });
  });
  it('Escape stays with a field or an open dialog', () => {
    expect(escapeGoesBack({ tagName: 'TEXTAREA' } as unknown as EventTarget, false)).toBe(false);
    expect(escapeGoesBack({ tagName: 'INPUT' } as unknown as EventTarget, false)).toBe(false);
    expect(escapeGoesBack({ tagName: 'BUTTON' } as unknown as EventTarget, false)).toBe(true);
    expect(escapeGoesBack(null, true)).toBe(false);
  });
  it('the PDF is named by the first name', () => {
    expect(pdfName('  adnan khan ')).toBe('Adnan-Diet-Plan.pdf');
    expect(pdfName('عدنان')).toBe('Client-Diet-Plan.pdf');
    expect(pdfName('')).toBe('Client-Diet-Plan.pdf');
    expect(pdfName('x'.repeat(60))).toBe(`X${'x'.repeat(39)}-Diet-Plan.pdf`);
  });
});

describe('fix round 2: failures read by their cause (owner error rule)', () => {
  const base = {
    planId: null,
    plan: { data: undefined, isError: false },
    drift: { data: undefined, isError: false },
    diff: { data: undefined, isError: false },
    generating: false,
    generateError: null,
  };
  const failure = (error: unknown) =>
    planDeckState({ ...base, detail: { data: undefined, isError: true, error } });
  it('a 404, a 403, a 500, a dropped request and a bug each say their own thing', () => {
    expect(failure(new ApiError(404, 'NOT_FOUND', 'Not found'))).toMatchObject({
      failure: 'missing',
    });
    expect(failure(new ApiError(403, 'FORBIDDEN', 'No'))).toMatchObject({ failure: 'denied' });
    expect(failure(new ApiError(500, 'INTERNAL', 'Oops'))).toMatchObject({ failure: 'server' });
    expect(failure(new TypeError('Failed to fetch'))).toMatchObject({ failure: 'offline' });
    expect(failure(new Error('undefined is not a function'))).toMatchObject({ failure: 'bug' });
  });
  it('a generate that fails in our code does not claim the connection dropped', () => {
    expect(generateOutcome(new Error('boom'))).toEqual({
      kind: 'refused',
      line: 'Something went wrong on this screen before the draft arrived. Nothing was changed.',
      retry: true,
    });
  });
});
