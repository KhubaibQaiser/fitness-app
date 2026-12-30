// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { onlineManager } from '@tanstack/react-query';
import { act, StrictMode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fixtureRecord, fixtureRecords, parsePlanAnswers } from './plan-test-fixtures';

vi.hoisted(() => {
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addListener: () => undefined,
    removeListener: () => undefined,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe = () => undefined;
      unobserve = () => undefined;
      disconnect = () => undefined;
    },
  );
});
const routes = vi.hoisted(() => ({ pushed: [] as string[] }));
vi.mock('react-native', () => vi.importActual('react-native-web'));
vi.mock('react-native-svg', () => vi.importActual('@tamagui/react-native-svg'));
const router = vi.hoisted(() => ({
  push: (href: string) => routes.pushed.push(href),
  replace: () => undefined,
  back: () => undefined,
  prefetch: () => undefined,
}));
vi.mock('solito/navigation', () => ({
  useRouter: () => router,
  usePathname: () => window.location.pathname,
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock('next/navigation', () => ({
  useRouter: () => router,
  usePathname: () => window.location.pathname,
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock('../../../packages/app/src/features/auth/use-sign-out-sync', () => ({
  useSignOutSync: () => undefined,
}));

const { TamaguiProvider } = await import('tamagui');
const { config } = await import('@gymos/ui/tamagui-config');
const { configureApiClient, SESSION_HINT_COOKIE } = await import('@gymos/contracts');
const { AppProviders } = await import('../../../packages/app/src/provider');
const { PlanDeckScreen } =
  await import('../../../packages/app/src/features/plan-deck/plan-deck-screen');
const { setSessionPresence } =
  await import('../../../packages/app/src/features/shell/session-presence');

const CLIENT = '01a2a408-fb28-709e-a4cb-e02dca5c0557';
const LIVE = '01a2a40f-9a17-7e03-b59e-499dd4d1505a';
const DRAFT = `${LIVE.slice(0, -1)}b`;
const PLAN = `/v1/meal-plans/${DRAFT}`;

type FixtureRecord = ReturnType<typeof fixtureRecord>;
type Sent = { path: string; ops: FixtureRecord[]; answer: (how: () => Response) => void };

const recorded = readFileSync('e2e/fixtures/client-with-plan.json', 'utf8');
const PEANUT = {
  id: '0e7a9b33-7ae4-466d-ada1-482908089099',
  name: 'peanut butter',
  unit: { name: 'tbsp', grams: 16, step: 0.5, max: null, maxGrams: null },
  per100g: { kcal: 588, proteinG: 25, fatG: 50, carbsG: 20 },
  allergenTags: [],
};

let root: Root;
let host: HTMLElement;
let answers: ReturnType<typeof parsePlanAnswers> = {};
let sent: Sent[] = [];
let isAnswering = true;
let brokenRead: number | null = null;

const json = (body: unknown) => () => Response.json(body);
const problem =
  (status: number, code: string, title = 'x', detail?: string) =>
  () =>
    Response.json({ status, code, title, detail }, { status });
const lost = (): Response => {
  throw new TypeError('Failed to fetch');
};
const numberField = (record: FixtureRecord, field: string) => {
  const value = record[field];
  if (typeof value !== 'number') throw new Error(`Expected a number for ${field}`);
  return value;
};
type MealRecord = FixtureRecord & { mealIndex: number };
function isMealRecord(record: FixtureRecord): record is MealRecord {
  return typeof record.mealIndex === 'number';
}
type Item = MealRecord & { id: string; day: number; foodName: string };
function isPlanItem(record: FixtureRecord): record is Item {
  return (
    isMealRecord(record) &&
    typeof record.id === 'string' &&
    typeof record.day === 'number' &&
    typeof record.foodName === 'string'
  );
}
const saved = (): FixtureRecord & { plan: FixtureRecord; items: Item[] } => {
  const answer = fixtureRecord(answers[PLAN]);
  const items = fixtureRecords(answer.items);
  if (!items.every(isPlanItem)) throw new Error('Expected recorded Plan items');
  return { ...answer, plan: fixtureRecord(answer.plan), items };
};
const drift = () => {
  const answer = fixtureRecord(answers[`${PLAN}/drift`]);
  const options = fixtureRecords(answer.options);
  if (!options.every(isMealRecord)) throw new Error('Expected recorded Plan options');
  return { ...answer, options };
};
const withOps = (ops: FixtureRecord[]) => {
  let items = saved().items.map((i) => ({ ...i }));
  ops.forEach((op, at) => {
    if (op.op === 'set-portion') {
      const portionGrams = numberField(op, 'portionGrams');
      items = items.map((i) =>
        i.id === op.itemId
          ? {
              ...i,
              portionGrams,
              amount:
                Math.round((portionGrams / numberField(fixtureRecord(i.unit), 'grams')) * 4) / 4,
              macros: { ...fixtureRecord(i.macros), kcal: Math.round(portionGrams) },
            }
          : i,
      );
    }
    if (op.op === 'remove') items = items.filter((i) => i.id !== op.itemId);
    if (op.op === 'swap')
      items = items.map((i) =>
        i.id === op.itemId ? { ...i, foodId: op.foodId, foodName: PEANUT.name, amount: 2 } : i,
      );
    if (op.op === 'remove-option') {
      const option = numberField(op, 'option');
      items = items
        .filter((i) => i.mealIndex !== op.mealIndex || i.day !== option)
        .map((i) =>
          i.mealIndex === op.mealIndex && i.day > option ? { ...i, day: i.day - 1 } : i,
        );
    }
    if (op.op === 'add') {
      const first = items[0];
      if (first === undefined) throw new Error('Expected a Plan item to copy');
      items.push({
        ...first,
        id: `new-${at}`,
        day: numberField(op, 'day'),
        mealIndex: numberField(op, 'mealIndex'),
        foodId: op.foodId,
        foodName: PEANUT.name,
        position: 50 + at,
      });
    }
  });
  const { options } = drift();
  const [first] = options;
  const isIn = (i: Item) => options.some((o) => o.mealIndex === i.mealIndex && o.option === i.day);
  const more = items.flatMap((i) =>
    first === undefined || isIn(i) ? [] : [{ ...first, mealIndex: i.mealIndex, option: i.day }],
  );
  return { plan: saved().plan, items, drift: { ...drift(), options: [...options, ...more] } };
};
const server = (input: string, init?: RequestInit): Promise<Response> => {
  const path = new URL(input, 'http://localhost').pathname;
  if ((init?.method ?? 'GET') === 'GET') {
    if (path === PLAN && brokenRead !== null)
      return Promise.resolve(problem(brokenRead, 'NOT_FOUND')());
    return Promise.resolve(Response.json(answers[path] ?? { items: [] }));
  }
  const body: unknown = JSON.parse(typeof init?.body === 'string' ? init.body : '{}');
  const { ops: sentOps } = fixtureRecord(body);
  const ops = sentOps === undefined ? [] : fixtureRecords(sentOps);
  if (path.endsWith('/check') && isAnswering) return Promise.resolve(json(withOps(ops))());
  return new Promise<() => Response>((resolve) =>
    sent.push({ path: path.replace(PLAN, ''), ops, answer: resolve }),
  ).then((answer) => answer());
};

const pass = (ms = 600) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
const all = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)];
const isShown = (e: HTMLElement) => e.closest('[aria-hidden="true"],[inert]') === null;
const named = (name: string): HTMLElement => {
  const found = all('button,[role=button],[role=menuitem]').filter(
    (e) => isShown(e) && (e.getAttribute('aria-label') ?? e.textContent) === name,
  );
  const last = found.at(-1);
  if (last === undefined)
    throw new Error(
      `no button "${name}" in ${all('button')
        .map((e) => e.getAttribute('aria-label') ?? e.textContent)
        .join()}`,
    );
  return last;
};
const press = async (...names: string[]) => {
  for (const name of names) {
    act(() => named(name).click());
    await pass();
  }
};
const bar = () => all('[role=region][aria-label="Unsaved changes"]')[0] ?? null;
const barWords = () => bar()?.querySelector('.b6t')?.textContent ?? null;
const barButtons = () =>
  [...(bar()?.querySelectorAll('button') ?? [])].map((button) => button.textContent);
const rowOf = (food: string): HTMLElement => {
  const row = all('.gd-pls .it li').find((li) => li.querySelector('b')?.textContent === food);
  if (row === undefined) throw new Error(`no row ${food}`);
  return row;
};
const lastSent = (): Sent => {
  const call = sent.at(-1);
  if (call === undefined) throw new Error('nothing sent');
  return call;
};
const answer = async (how: () => Response, call = lastSent()) => {
  call.answer(how);
  await pass();
};
const land = async () => {
  const { ops } = lastSent();
  const next = withOps(ops);
  answers[PLAN] = { ...saved(), items: next.items };
  await answer(json(answers[PLAN]));
};
const openBreakfast = () =>
  act(async () => {
    all('[data-meal="0"] .op')[0]?.click();
    await vi.advanceTimersByTimeAsync(600);
  });
const step = async (food = 'Omelette', times = 1) => {
  for (let n = 0; n < times; n += 1) await press(`More ${food}`);
};
const draw = async (clientId = CLIENT) => {
  act(() =>
    root.render(
      <StrictMode>
        <TamaguiProvider config={config} defaultTheme="light">
          <AppProviders openPlace={() => undefined}>
            <PlanDeckScreen key={clientId} clientId={clientId} />
          </AppProviders>
        </TamaguiProvider>
      </StrictMode>,
    ),
  );
  await pass();
};
const drawAgain = async () => {
  act(() => root.unmount());
  act(() => setSessionPresence(false));
  act(() => setSessionPresence(true));
  root = createRoot(host);
  await draw();
};
const type = async (text: string) => {
  const field = all('input[type=search]')[0];
  if (!(field instanceof HTMLInputElement)) throw new Error('no search');
  act(() => {
    Reflect.set(HTMLInputElement.prototype, 'value', text, field);
    field.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await pass(1000);
};
const pickPeanut = async () => {
  await type('peanut');
  await press(all('.res5 button')[0]?.textContent ?? '');
};
const oneChange = async () => {
  await openBreakfast();
  await step();
  await press('Done');
};

beforeEach(async () => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true);
  Reflect.set(Element.prototype, 'animate', () => ({
    finished: Promise.resolve(),
    cancel: () => undefined,
  }));
  for (const name of ['scrollIntoView', 'scrollTo'])
    Reflect.set(Element.prototype, name, () => undefined);
  vi.useFakeTimers({ now: Date.parse('2026-12-23T19:00:00+05:00') });
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  vi.stubGlobal('fetch', vi.fn(server));
  configureApiClient({ baseUrl: 'http://localhost', getAccessToken: () => null });
  const inADay = Math.floor(Date.now() / 1000) + 90_000;
  document.cookie = `${SESSION_HINT_COOKIE}=${inADay}.${inADay}; path=/`;
  act(() => setSessionPresence(true));
  answers = parsePlanAnswers(recorded.replaceAll(LIVE, DRAFT).replaceAll('"PUBLISHED"', '"DRAFT"'));
  answers[`${PLAN}/diff`] = { planId: DRAFT, live: null, entries: [] };
  answers['/v1/foods'] = { items: [PEANUT] };
  sent = [];
  isAnswering = true;
  brokenRead = null;
  routes.pushed.length = 0;
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  await draw();
});
afterEach(async () => {
  act(() => setSessionPresence(false));
  await pass(1000);
  act(() => root.unmount());
  host.remove();
  onlineManager.setOnline(true);
  document.cookie = `${SESSION_HINT_COOKIE}=; path=/; max-age=0`;
  vi.useRealTimers();
});

describe('one Save for the whole plan (O783)', () => {
  it('waits, saves in one request, says so and leaves', async () => {
    expect(bar()).toBeNull();
    await openBreakfast();
    await step();
    expect(document.body.textContent).toContain('Not saved yet. Press Done, then Save.');
    await step('Greek yogurt (plain)');
    await press('Done');
    expect(barWords()).toBe('2 unsaved changesSaved together when you press Save.');
    expect(barButtons()).toEqual(['Discard changes', 'Save']);
    expect(sent).toEqual([]);
    named('Save').focus();
    await press('Save');
    expect(barWords()).toBe('Saving 2 changes…');
    expect(lastSent()).toMatchObject({
      path: '',
      ops: [{ op: 'set-portion' }, { op: 'set-portion' }],
    });
    await press('Discard changes');
    expect(barWords()).toBe('Saving 2 changes…');
    await land();
    expect(barWords()).toBe('Saved. The client sees nothing until you publish.');
    expect(document.activeElement?.textContent).toBe('Review and publish');
    await pass(5000);
    await pass();
    expect(bar()).toBeNull();
    expect(sent).toHaveLength(1);
  });
  it('steps back to the saved amount leave nothing to save', async () => {
    await openBreakfast();
    await step('Greek yogurt (plain)');
    await press('Less Greek yogurt (plain)', 'Done');
    await pass();
    expect(barWords()).toBeNull();
  });
  it('"Discard changes" asks first, then the page shows the saved plan', async () => {
    await oneChange();
    await press('Discard changes');
    expect(document.body.textContent).toContain('Discard 1 unsaved change?');
    await press('Keep changes');
    expect(barWords()).toContain('1 unsaved change');
    await press('Discard changes', 'Discard changes');
    await pass();
    expect(bar()).toBeNull();
    expect(sent).toEqual([]);
  });
  it('no answer keeps the changes and "Try again" sends them', async () => {
    await oneChange();
    await press('Save');
    await answer(lost);
    await pass(60_000);
    expect(barWords()).toBe("Not saved: couldn't reach the server.Your 1 change is still here.");
    await press('Try again');
    expect(barWords()).toBe('Saving 1 change…');
  });
  it('a refusal that names no food leaves only "Discard changes", until something changes (O795)', async () => {
    await oneChange();
    await press('Save');
    await answer(problem(400, 'VALIDATION'));
    expect(barWords()).toContain('Not saved: something went wrong.');
    expect(barButtons()).toEqual(['Discard changes']);
    await openBreakfast();
    await step('Greek yogurt (plain)');
    await press('Done');
    expect(barWords()).toContain('2 unsaved changes');
    expect(barButtons()).toEqual(['Discard changes', 'Save']);
  });
  it('a plan changed somewhere else can only be loaded again', async () => {
    await oneChange();
    await press('Save');
    const [first] = saved().items;
    answers[PLAN] = { ...saved(), items: saved().items.filter((i) => i !== first) };
    await answer(problem(409, 'PLAN_CHANGED'));
    await pass(5000);
    expect(document.body.textContent).toContain('Loading the plan again drops it.');
    await press('Look first');
    expect(barWords()).toBe(
      "This plan was changed somewhere else.Your 1 change can't be saved on top of it.",
    );
    expect(barButtons()).toEqual(['Load the plan again']);
    await press('Load the plan again');
    await pass();
    expect(bar()).toBeNull();
  });
});

describe('a food the server refuses (O796)', () => {
  const refuse = problem(422, 'ALLERGEN_CONFLICT', 'x', `allergen=peanut, foodId=${PEANUT.id}`);
  const swapped = async () => {
    await openBreakfast();
    await press('Swap Omelette');
    await pickPeanut();
    await press('Done');
  };
  it('a save that is refused names it; "Show the food" opens its option on its Swap button', async () => {
    await swapped();
    await press('Save');
    await answer(refuse);
    expect(barWords()).toBe(
      'Not saved: Peanut butter in Breakfast, option A contains peanut, a severe allergy for this client.Nothing was saved. Swap or remove it, then save.',
    );
    expect(barButtons()).toEqual(['Discard changes', 'Show the food']);
    await press('Show the food');
    expect(rowOf('Peanut butter').textContent).toContain(
      'Refused: contains peanut, a severe allergy for this client.',
    );
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Swap Peanut butter');
  });
  it('a later check that refuses it says so without "Not saved"', async () => {
    await swapped();
    isAnswering = false;
    await openBreakfast();
    await step('Greek yogurt (plain)');
    await answer(refuse);
    await press('Done');
    expect(barWords()).toBe(
      'Peanut butter in Breakfast, option A contains peanut, a severe allergy for this client.Swap or remove it, then save.',
    );
  });
  it('a new food the check refuses is not taken, and the sheet says why', async () => {
    isAnswering = false;
    await openBreakfast();
    await press('Swap Omelette');
    await pickPeanut();
    await answer(refuse);
    expect(document.body.textContent).toContain(
      'Contains peanut, a severe allergy for this client.',
    );
    expect(rowOf('Omelette')).toBeDefined();
    await press('Done');
    expect(bar()).toBeNull();
  });
});

describe('before the check has answered (O798)', () => {
  it('the meal card shows the new food and dims the old figure', async () => {
    isAnswering = false;
    await oneChange();
    const option = all('[data-meal="0"] .op')[0];
    expect(option?.querySelector('.oh')?.getAttribute('aria-busy')).toBe('true');
    expect(option?.textContent).toContain('1Omelette');
    await answer(json(withOps(lastSent().ops)));
    expect(all('[data-meal="0"] .oh')[0]?.getAttribute('aria-busy')).toBeNull();
  });
  it('a check with no answer says so once under the option, and "Save" still works', async () => {
    isAnswering = false;
    await oneChange();
    await answer(lost);
    await pass(60_000);
    for (const call of sent.slice(1)) await answer(lost, call);
    await pass(60_000);
    expect(all('[data-meal="0"] .nc6')).toHaveLength(1);
    expect(all('[data-meal="0"] .nc6')[0]?.textContent).toContain(
      "Not checked: couldn't reach the server.",
    );
    expect(named('Save').getAttribute('aria-disabled')).toBeNull();
  });
});

describe('an option the last check has no figure for (O798)', () => {
  const refuse = problem(422, 'ALLERGEN_CONFLICT', 'x', `allergen=peanut, foodId=${PEANUT.id}`);
  const openMeal = (meal: number) =>
    act(async () => {
      all(`[data-meal="${meal}"] .op`)[0]?.click();
      await vi.advanceTimersByTimeAsync(600);
    });
  const foodIn = (meal: number): string =>
    saved().items.find((i) => i.mealIndex === meal && i.day === 1)?.foodName ?? '';
  const stepIn = async (meal: number) => {
    await openMeal(meal);
    const name = foodIn(meal);
    await press(`More ${name.charAt(0).toUpperCase()}${name.slice(1)}`, 'Done');
  };
  const buildC = async () => {
    await press('Add option C to Breakfast');
    const own = all('.pick5 button').find((e) => e.textContent.includes('Build it yourself'));
    act(() => own?.click());
    await pass();
    await pickPeanut();
    await press('Done');
  };
  const removeA = async (letter = 'A') => {
    act(() => all('[data-meal="0"] .tabs button, [data-meal="0"] [role=tab]')[0]?.click());
    await pass();
    await openBreakfast();
    await press('Remove option');
    await press('Remove option');
    expect(document.body.textContent).not.toContain(`Remove Breakfast option ${letter}?`);
  };
  const store = (ops: FixtureRecord[]) => {
    const next = withOps(ops);
    const items = next.items.map((i) =>
      i.id.startsWith('new-') ? { ...i, id: `stored-${i.id}` } : i,
    );
    answers[PLAN] = { ...saved(), items };
    answers[`${PLAN}/drift`] = next.drift;
  };
  const saveWithoutAnswer = async () => {
    await press('Save');
    const call = lastSent();
    store(call.ops);
    await answer(lost, call);
    await pass(60_000);
    for (const one of sent.filter((c) => c.path.endsWith('/check'))) await answer(lost, one);
    await pass(60_000);
  };
  const breakfast = () => all('[data-meal="0"]')[0]?.textContent ?? '';

  it('a save with no answer had stored it: the page stays, and shows "–" until the check answers', async () => {
    isAnswering = false;
    await buildC();
    await saveWithoutAnswer();
    expect(barWords()).toContain("Not saved: couldn't reach the server.");
    await stepIn(1);
    await answer(problem(409, 'PLAN_CHANGED'));
    await answer(json(answers[PLAN]));
    expect(barWords()).toContain('1 unsaved change');
    expect(breakfast()).toContain('–');
    expect(all('[data-meal="0"] .oh')[0]?.getAttribute('aria-busy')).toBe('true');
    await answer(json(withOps(lastSent().ops)));
    expect(all('[data-meal="0"] .oh')[0]?.getAttribute('aria-busy')).toBeNull();
  });
  it('a refused option replaced all others: one comes back, with the reason', async () => {
    await stepIn(1);
    isAnswering = false;
    await buildC();
    const check = lastSent();
    await removeA();
    await removeA();
    await answer(refuse, check);
    expect(breakfast()).toContain('Greek yogurt');
    expect(all('[data-meal="0"] .oh')[0]?.getAttribute('aria-busy')).toBe('true');
    expect(document.body.textContent).toContain('Contains peanut, a severe allergy');
  });
  it('a refused swap in the only option left, after a save with no answer: the saved food comes back', async () => {
    const CASHEW = { ...PEANUT, id: '0e7a9b33-7ae4-466d-ada1-482908089098', name: 'cashew butter' };
    await buildC();
    await removeA();
    await removeA();
    await saveWithoutAnswer();
    isAnswering = false;
    answers['/v1/foods'] = { items: [CASHEW] };
    await openBreakfast();
    await press('Swap Peanut butter');
    await type('cashew');
    await press(all('.res5 button')[0]?.textContent ?? '', 'Done');
    await answer(problem(409, 'PLAN_CHANGED'));
    await answer(json(answers[PLAN]));
    await answer(problem(422, 'ALLERGEN_CONFLICT', 'x', `allergen=cashew, foodId=${CASHEW.id}`));
    expect(breakfast()).toContain('Peanut butter');
    expect(breakfast()).not.toContain('Cashew');
    await pass(5000);
    expect(breakfast()).toContain('Peanut butter');
    expect(bar()).toBeNull();
  });
});

describe('leaving with changes (O789)', () => {
  it('asks; "Keep editing" stays, "Discard changes" goes', async () => {
    await oneChange();
    await press('Back to the client');
    expect(document.body.textContent).toContain(
      '1 unsaved change to this draft has not been saved.',
    );
    await press('Keep editing');
    expect(routes.pushed).toEqual([]);
    await press('Back to the client');
    await act(async () => {
      all('.lv6 button').at(-1)?.click();
      await vi.advanceTimersByTimeAsync(600);
    });
    expect(routes.pushed).toHaveLength(1);
  });
  const goAway = async () => {
    act(() => root.unmount());
    root = createRoot(host);
    await draw();
  };
  it('after a failed save the question says they are kept, and they are there on the way back', async () => {
    await oneChange();
    await press('Save');
    await answer(problem(400, 'VALIDATION'));
    await press('Back to the client');
    expect(document.body.textContent).toContain('Leave with unsaved changes?');
    await press('Leave');
    expect(routes.pushed).toHaveLength(1);
    await goAway();
    expect(barWords()).toContain('1 change is still here');
  });
  it('without a failed save they are gone on the way back', async () => {
    await oneChange();
    await press('Back to the client');
    await act(async () => {
      all('.lv6 button').at(-1)?.click();
      await vi.advanceTimersByTimeAsync(600);
    });
    await goAway();
    expect(bar()).toBeNull();
  });
  it('Back during a save asks nothing and leaves once it is saved', async () => {
    await oneChange();
    await press('Save', 'Back to the client');
    expect(routes.pushed).toEqual([]);
    expect(document.body.textContent).not.toContain('Keep editing');
    await land();
    expect(routes.pushed).toHaveLength(1);
  });
  it('Escape neither drops the changes nor asks to leave', async () => {
    await oneChange();
    act(
      () =>
        void document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })),
    );
    await pass();
    expect(routes.pushed).toEqual([]);
    expect(barWords()).toContain('1 unsaved change');
    expect(document.body.textContent).not.toContain('Keep editing');
  });
  it('the browser is asked to warn', async () => {
    const event = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);
    await oneChange();
    window.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
  });
});

describe('what needs a saved plan saves first (O787)', () => {
  it('"Save and review" opens the review after the save, never before', async () => {
    await oneChange();
    await press('Save and review');
    expect(document.body.textContent).not.toContain('Publish version');
    await land();
    await pass();
    expect(document.body.textContent).toContain('Publish version');
  });
  it('a save that fails stops it', async () => {
    await oneChange();
    await press('Save and review');
    await answer(problem(400, 'VALIDATION'));
    expect(document.body.textContent).not.toContain('Publish version');
    expect(barWords()).toContain('Not saved: something went wrong.');
  });
  it('the PDF of the live plan saves nothing (O849)', async () => {
    const client = fixtureRecord(answers[`/v1/clients/${CLIENT}`]);
    fixtureRecords(client.plans).push({ ...saved().plan, id: LIVE, status: 'PUBLISHED' });
    const download = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockReturnValue();
    await drawAgain();
    await oneChange();
    await press('More actions', 'Download as PDFThe version the client follows');
    expect(vi.mocked(fetch).mock.calls.map(([url]) => url)).toContain(
      `http://localhost/v1/meal-plans/${LIVE}/diet-plan.pdf`,
    );
    download.mockRestore();
    expect(sent).toEqual([]);
    expect(barWords()).toContain('1 unsaved change');
  });
  it.each(['before the press', 'while the file is made'])(
    'the live plan was flagged meanwhile: a change made %s stays, and no file is saved',
    async (when) => {
      const client = fixtureRecord(answers[`/v1/clients/${CLIENT}`]);
      const live = { ...saved().plan, id: LIVE, status: 'PUBLISHED' as const };
      fixtureRecords(client.plans).push(live);
      await drawAgain();
      const download = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockReturnValue();
      let isMade: (file: Response) => void = () => undefined;
      if (when === 'before the press') await oneChange();
      await press('More actions');
      vi.mocked(fetch).mockImplementationOnce(
        () => new Promise<Response>((resolve) => (isMade = resolve)),
      );
      await press('Download as PDFThe version the client follows');
      if (when === 'while the file is made') {
        act(() => document.querySelector<HTMLElement>('.mn-s')?.click());
        await pass();
        await oneChange();
      }
      client.plans = fixtureRecords(client.plans).map((plan) =>
        plan.id === LIVE ? { ...plan, status: 'NEEDS_REVIEW' } : plan,
      );
      isMade(new Response('pdf'));
      await pass();
      expect(barWords()).toContain('1 unsaved change');
      expect(document.body.textContent).toContain("Couldn't prepare the PDF. Try again.");
      expect(document.body.textContent).not.toContain('changed somewhere else');
      expect(download).not.toHaveBeenCalled();
      download.mockRestore();
    },
  );
  it('"Discard draft" saves nothing and says what goes with it', async () => {
    await oneChange();
    await press('More actions');
    const discard = all('[role=menuitem]').find((e) =>
      e.textContent.includes('Discard this draft'),
    );
    act(() => discard?.click());
    await pass();
    expect(document.body.textContent).toContain('Your 1 unsaved change goes with it.');
    expect(sent).toEqual([]);
  });
});

describe('50 waiting changes (O792, O799, O819)', () => {
  const PLACE = 'Greek yogurt (plain)';
  const more = (n: number) =>
    document.querySelector<HTMLElement>(`[aria-label="More Food ${n}"]`)?.click();
  const fill = async () => {
    const [first] = saved().items;
    if (first === undefined) throw new Error('no items');
    const extra = Array.from({ length: 50 }, (_, n) => ({
      ...first,
      id: `x-${n}`,
      foodName: `Food ${n}`,
      position: 10 + n,
    }));
    answers[PLAN] = { ...saved(), items: [...saved().items, ...extra] };
    act(() => root.unmount());
    act(() => setSessionPresence(false));
    act(() => setSessionPresence(true));
    root = createRoot(host);
    await draw();
    await openBreakfast();
  };
  it('new changes are dimmed and say why; foods in the list keep working', async () => {
    await fill();
    for (let n = 0; n < 50; n += 1) act(() => more(n));
    await pass();
    expect(document.body.textContent).toContain(
      '50 changes are waiting. Save them before you change more.',
    );
    expect(named(`More ${PLACE}`).getAttribute('aria-disabled')).toBe('true');
    expect(named(`Swap ${PLACE}`).getAttribute('aria-disabled')).toBe('true');
    expect(named('Add a food').getAttribute('aria-disabled')).toBe('true');
    expect(named('More Food 1').getAttribute('aria-disabled')).toBeNull();
    expect(rowOf('Food 1').textContent).toContain('Save first, then swap this food.');
    expect(rowOf(PLACE).textContent).not.toContain('Save first, then swap this food.');
    await press(`Swap ${PLACE}`);
    expect(
      all('[aria-live=polite],[role=status]')
        .map((e) => e.textContent)
        .join(),
    ).toContain('Save them before you change more.');
    await press('Done');
    expect(barWords()).toBe('50 changes are waiting.Save them before you change more.');
  }, 60_000);
  it('a swapped food keeps its Swap, and a line says why its amount waits', async () => {
    await fill();
    await press(`Swap ${PLACE}`);
    await pickPeanut();
    for (let n = 0; n < 49; n += 1) act(() => more(n));
    await pass();
    expect(rowOf('Peanut butter').textContent).toContain('Save first, then change this amount.');
    expect(named('More Peanut butter').getAttribute('aria-disabled')).toBe('true');
    expect(named('Swap Peanut butter').getAttribute('aria-disabled')).toBeNull();
    expect(named('Remove Peanut butter').getAttribute('aria-disabled')).toBeNull();
  }, 60_000);
});

describe('after a discard of a save with no answer (O816 to O818)', () => {
  const loseAndDiscard = async (hasLanded: boolean, status: number | null) => {
    await oneChange();
    await press('Save');
    const { ops } = lastSent();
    await answer(lost);
    await pass(60_000);
    if (hasLanded) answers[PLAN] = { ...saved(), items: withOps(ops).items };
    brokenRead = status;
    await press('Discard changes');
    await press('Discard changes');
    await pass(60_000);
  };
  it('a failed read: the bar says it and "Try again" reads', async () => {
    await loseAndDiscard(true, 500);
    expect(barWords()).toBe(
      "The plan couldn't be read again.Your discarded changes may have been saved after all.",
    );
    expect(barButtons()).toEqual(['Try again']);
    brokenRead = null;
    await press('Try again');
    await pass(5000);
    expect(barWords()).toBe(
      "Your discarded change had already been saved.It is in the plan now. Change it back if you don't want it.",
    );
    expect(barButtons()).toEqual(['Close']);
    await press('Close');
    await pass();
    expect(bar()).toBeNull();
  });
  it('a failed read is said in the bar alone', async () => {
    await loseAndDiscard(true, 500);
    expect(document.body.textContent).not.toContain('checks couldn');
  });
  const newMeal = async () => {
    await openBreakfast();
    await press('New meal for this option');
    await pass(60_000);
  };
  it('a planner action reads the plan first, and starts once that worked', async () => {
    await loseAndDiscard(false, 500);
    const before = sent.length;
    brokenRead = null;
    await newMeal();
    expect(sent.slice(before).map((s) => s.path)).toEqual(['/days/1/meals/0/regenerate']);
    expect(document.body.textContent).not.toContain('changed somewhere else');
  });
  it('a planner action does not start when that read fails again', async () => {
    await loseAndDiscard(false, 500);
    const before = sent.length;
    await newMeal();
    expect(sent).toHaveLength(before);
    expect(barWords()).toContain("The plan couldn't be read again.");
  });
  it('"Review and publish" reads the plan first too', async () => {
    await loseAndDiscard(false, 500);
    await press('Review and publish');
    await pass(60_000);
    expect(barWords()).toContain("The plan couldn't be read again.");
    expect(all('[role=dialog]').filter(isShown)).toEqual([]);
    brokenRead = null;
    await press('Review and publish');
    await pass(5000);
    expect(all('[role=dialog]').filter(isShown)).toHaveLength(1);
  });
  it('a change made after the failed read counts what it undoes', async () => {
    await loseAndDiscard(true, 500);
    isAnswering = false;
    await openBreakfast();
    await step('Greek yogurt (plain)');
    await press('Done');
    await answer(problem(409, 'PLAN_CHANGED'));
    await answer(json(answers[PLAN]));
    expect(barWords()).toBe(
      '2 unsaved changes1 of them undoes the change you discarded. That had been saved.',
    );
  });
  it('reading without a connection: the meals wait and the bar says so', async () => {
    await oneChange();
    await press('Save');
    await answer(lost);
    await pass(60_000);
    act(() => onlineManager.setOnline(false));
    await press('Discard changes', 'Discard changes');
    expect(barWords()).toBe(
      'Reading the plan again…No connection. The page reads the plan when it is back.',
    );
    expect(barButtons()).toEqual([]);
    const meals = all('.meals')[0];
    expect(meals?.className).toContain('hold9');
    expect(meals?.hasAttribute('inert')).toBe(true);
    expect(named('Review and publish').getAttribute('aria-disabled')).toBe('true');
    act(() => onlineManager.setOnline(true));
    await pass(5000);
    expect(all('.meals')[0]?.hasAttribute('inert')).toBe(false);
  });
});

describe('a plan that is no longer there', () => {
  it('a refused read drops the changes and says how many (O795)', async () => {
    await oneChange();
    brokenRead = 404;
    await press('Save');
    await answer(problem(404, 'NOT_FOUND'));
    await pass(5000);
    expect(document.body.textContent).toContain('Your 1 unsaved change was not saved.');
    expect(bar()).toBeNull();
  });
  it('a plan published somewhere else drops the changes and says so', async () => {
    await oneChange();
    const now = saved();
    answers[PLAN] = { ...now, plan: { ...now.plan, status: 'PUBLISHED' } };
    await pass(20_000);
    act(() => onlineManager.setOnline(false));
    act(() => onlineManager.setOnline(true));
    await pass(5000);
    await pass();
    expect(bar()).toBeNull();
    expect(document.body.textContent).toContain('This plan was changed somewhere else');
  });
  it('another client starts with no changes of this one', async () => {
    await oneChange();
    const other = '01a2a408-fb28-709e-a4cb-e02dca5c0558';
    answers[`/v1/clients/${other}`] = fixtureRecord(answers[`/v1/clients/${CLIENT}`]);
    await draw(other);
    expect(bar()).toBeNull();
  });
});

describe('the More button (O811)', () => {
  it('is on a draft and not on a replaced plan, whose menu has no row', async () => {
    expect(all('[aria-label="More actions"]')).not.toHaveLength(0);
    answers[PLAN] = { ...saved(), plan: { ...saved().plan, status: 'SUPERSEDED' } };
    await drawAgain();
    expect(all('[data-meal]')).not.toHaveLength(0);
    expect(all('[aria-label="More actions"]')).toHaveLength(0);
  });
});

describe('a meal with no food', () => {
  const empty = async (status: 'DRAFT' | 'PUBLISHED' | 'SUPERSEDED' = 'DRAFT', mealIndex = 1) => {
    const [first] = drift().options;
    if (first === undefined) throw new Error('no option');
    answers[PLAN] = {
      ...saved(),
      plan: { ...saved().plan, status },
      items: saved().items.filter((i) => i.mealIndex !== mealIndex),
    };
    answers[`${PLAN}/drift`] = {
      ...drift(),
      options: [
        ...drift().options.filter((o) => o.mealIndex !== mealIndex),
        { ...first, mealIndex, option: 1, kcal: 0, offPct: null, empty: true, inRange: false },
      ],
    };
    await drawAgain();
  };
  const meal = () => all('[data-meal="1"]')[0];
  it('opens on a draft, with its name and "Add option A" alone', async () => {
    await empty();
    expect(meal()?.textContent).toBe(`${meal()?.getAttribute('aria-label') ?? ''}Add option A`);
    expect(all('[data-meal="0"] .op')).toHaveLength(1);
  });
  it('takes an option the coach builds, in the one Save', async () => {
    await empty();
    await press(`Add option A to ${meal()?.getAttribute('aria-label') ?? ''}`);
    const own = all('.pick5 button').find((e) => e.textContent.includes('Build it yourself'));
    act(() => own?.click());
    await pass();
    await pickPeanut();
    await press('Done');
    expect(meal()?.querySelector('.op')?.textContent).toContain('eanut butter');
    expect(barWords()).toContain('1 unsaved change');
    await press('Save');
    expect(lastSent().ops).toEqual([
      expect.objectContaining({ op: 'add', mealIndex: 1, day: 1, foodId: PEANUT.id }),
    ]);
    await land();
    expect(barWords()).toBe('Saved. The client sees nothing until you publish.');
  });
  it.each(['PUBLISHED', 'SUPERSEDED'] as const)(
    'opens on a %s version, which can not be changed, and says so',
    async (status) => {
      await empty(status);
      expect(meal()?.textContent).toBe(`${meal()?.getAttribute('aria-label') ?? ''}No foods yet.`);
    },
  );
  it.each([
    ['DRAFT', /^This snack is empty.*Add a food$/],
    ['PUBLISHED', /^This snack is empty$/],
  ] as const)('leaves an empty snack of a %s its own card', async (status, words) => {
    await empty(status, 2);
    expect(all('[data-meal="2"] .well')[0]?.textContent).toMatch(words);
  });
});

describe('a changed number of meals', () => {
  const FROM = { breakfast: 0, lunch: 1, snack: 2, dinner: 3 };
  type Slot = keyof typeof FROM;
  const WITH_TWO_SNACKS: Slot[] = ['breakfast', 'snack', 'lunch', 'snack', 'dinner'];
  const planOfMeals = (slots: Slot[]) => {
    const before = saved();
    const meals = fixtureRecords(before.meals);
    if (!meals.every(isMealRecord)) throw new Error('Expected recorded Plan meals');
    const at = <T extends { mealIndex: number }>(all: readonly T[]): T[] =>
      slots.flatMap((slot, mealIndex) =>
        all.filter((one) => one.mealIndex === FROM[slot]).map((one) => ({ ...one, mealIndex })),
      );
    answers[`${PLAN}/drift`] = { ...drift(), options: at(drift().options) };
    answers[PLAN] = {
      plan: { ...before.plan, mealCount: slots.length },
      meals: at(meals),
      items: at(before.items).map((i) => ({ ...i, id: `${i.id}-${i.mealIndex}` })),
    };
  };
  const readAgain = async () => {
    await pass(20_000);
    act(() => onlineManager.setOnline(false));
    act(() => onlineManager.setOnline(true));
    await pass(5000);
    await pass();
  };
  const meals = () =>
    all('[data-meal]').map((meal) => [
      meal.getAttribute('aria-label'),
      /Omelette|Chicken|Apple|Tilapia/.exec(meal.querySelector('.op')?.textContent ?? '')?.[0],
    ]);
  const FOODS = { breakfast: 'Omelette', lunch: 'Chicken', snack: 'Apple', dinner: 'Tilapia' };
  const FOUR = [
    ['Breakfast', 'Omelette'],
    ['Lunch', 'Chicken'],
    ['Snack', 'Apple'],
    ['Dinner', 'Tilapia'],
  ];

  it.each([
    ['one more', WITH_TWO_SNACKS],
    ['one less', ['breakfast', 'lunch', 'dinner'] satisfies Slot[]],
  ])('%s, made somewhere else: the changes stand on their own meals', async (_, slots) => {
    await oneChange();
    planOfMeals(slots);
    await readAgain();
    expect(meals()).toEqual(FOUR);
    expect(barWords()).toContain('This plan was changed somewhere else');
    await press('Load the plan again');
    await pass(5000);
    expect(bar()).toBeNull();
    expect(meals().map(([, food]) => food)).toEqual(slots.map((slot) => FOODS[slot]));
  });
  it('nothing on the page can be changed while a snack is made, also in an open option', async () => {
    await oneChange();
    expect(named('Add a snack').closest('.meals')).toBeNull();
    await press('Add a snack');
    expect(named('Remove this snack').getAttribute('aria-disabled')).toBe('true');
    await openBreakfast();
    await land();
    expect(lastSent().path).toBe('/snacks');
    expect(named('More Omelette').getAttribute('aria-disabled')).toBe('true');
    await step();
    await press('Done');
    expect(barWords()).toBe('Saved. The client sees nothing until you publish.');
    expect(named('Review and publish').getAttribute('aria-disabled')).toBe('true');
    expect(all('[data-meal]').every((meal) => meal.hasAttribute('inert'))).toBe(true);
    planOfMeals(WITH_TWO_SNACKS);
    await answer(
      json({
        ...saved(),
        snack: { mealIndex: 3, empty: false },
        notResized: [],
      }),
    );
    await pass(5000);
    expect(meals()).toHaveLength(5);
    expect(all('[data-meal]').some((meal) => meal.hasAttribute('inert'))).toBe(false);
    expect(named('Review and publish').getAttribute('aria-disabled')).not.toBe('true');
  });
});
