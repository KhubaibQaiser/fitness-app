// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { onlineManager } from '@tanstack/react-query';
import { act, Activity, Fragment, StrictMode, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Food } from '@gymos/contracts';

vi.hoisted(() => {
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addListener: () => undefined,
    removeListener: () => undefined,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
});
const files = vi.hoisted(() => ({ saved: [] as string[] }));
vi.mock('react-native', () => vi.importActual('react-native-web'));
vi.mock('react-native-svg', () => vi.importActual('@tamagui/react-native-svg'));
vi.mock('solito/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  usePathname: () => window.location.pathname,
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => window.location.pathname,
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock('../../../packages/app/src/features/auth/use-sign-out-sync', () => ({
  useSignOutSync: () => undefined,
}));
vi.mock('@gymos/platform', async (load) => ({
  ...(await load<object>()),
  downloadBlob: (_blob: Blob, name: string) => files.saved.push(name),
}));

const { TamaguiProvider } = await import('tamagui');
const { config } = await import('@gymos/ui/tamagui-config');
const { configureApiClient, SESSION_HINT_COOKIE } = await import('@gymos/contracts');
const { GlassDeckSurface } = await import('@gymos/platform');
const { ToastHost } = await import('@gymos/ui');
const { AppProviders } = await import('../../../packages/app/src/provider');
const { usePlanDeck } = await import('../../../packages/app/src/features/plan-deck/use-plan-deck');
const { useClientPage } =
  await import('../../../packages/app/src/features/client-page/use-client-page');
const { setSessionPresence } =
  await import('../../../packages/app/src/features/shell/session-presence');

const CLIENT = '01a2a408-fb28-709e-a4cb-e02dca5c0557';
const LIVE = '01a2a40f-9a17-7e03-b59e-499dd4d1505a';
const DRAFT = `${LIVE.slice(0, -1)}b`;
const CHICKEN: Food = {
  id: 'f9',
  name: 'chicken wrap',
  nameUr: null,
  foodGroup: 'protein',
  per100g: { kcal: 165, proteinG: 31, fatG: 4, carbsG: 0, fiberG: 0 },
  allergenTags: [],
  servingUnits: [],
  unit: { name: 'g', grams: 1, step: 10, max: 300, maxGrams: 300 },
};
const PLAN_HREF = `/clients/${CLIENT}/plan`;

type Json = Record<string, unknown>;
type Plan = ReturnType<typeof usePlanDeck>;
type ClientPage = ReturnType<typeof useClientPage>;

const recorded = readFileSync('e2e/fixtures/client-with-plan.json', 'utf8');
const answersFor = (page: 'draft' | 'live' | 'none'): Record<string, Json> => {
  const live = JSON.parse(recorded) as Record<string, Json>;
  const client = live[`/v1/clients/${CLIENT}`]?.client as Json;
  client.intake = { signedAt: '2026-10-28', signaturePngBase64: 'iVBOR' };
  if (page === 'live') return live;
  const draft = JSON.parse(
    recorded.replaceAll(LIVE, DRAFT).replaceAll('"PUBLISHED"', '"DRAFT"'),
  ) as Record<string, Json>;
  const detail = draft[`/v1/clients/${CLIENT}`];
  if (page === 'none' && detail !== undefined) detail.plans = [];
  return {
    ...draft,
    [`/v1/meal-plans/${DRAFT}/diff`]: { planId: DRAFT, live: null, entries: [] },
  };
};

let root: Root;
let host: HTMLElement;
let answers: Record<string, Json> = {};
let sent: string[] = [];
let held: ((answer: () => Response) => void)[] = [];
let plan: Plan;
let clientPage: ClientPage;
let opened: string[] = [];
let isStrict = false;

const problem = (status: number, code: string) => () =>
  Response.json({ status, code, title: 'Internal Server Error' }, { status });
const lost = (): Response => {
  throw new TypeError('Failed to fetch');
};
const server = (input: string, init?: RequestInit): Promise<Response> => {
  const path = new URL(input, 'http://localhost').pathname;
  const method = init?.method ?? 'GET';
  if (method === 'GET' && !path.endsWith('.pdf'))
    return Promise.resolve(Response.json(answers[path] ?? { items: [] }));
  sent.push(`${method} ${path.replace(CLIENT, 'C').replace(DRAFT, 'P').replace(LIVE, 'P')}`);
  if (!onlineManager.isOnline()) return Promise.reject(new TypeError('Failed to fetch'));
  return new Promise<() => Response>((resolve) => held.push(resolve)).then((answer) => answer());
};

const PlanPage = () => {
  plan = usePlanDeck(CLIENT);
  return null;
};
const ClientPageProbe = () => {
  clientPage = useClientPage(CLIENT, 'overview');
  return <b ref={clientPage.refs.more} />;
};
const pass = (ms = 500) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
const draw = async (mode: 'visible' | 'hidden', Page: () => ReactNode = PlanPage) => {
  const Mode = isStrict ? StrictMode : Fragment;
  act(() =>
    root.render(
      <Mode>
        <TamaguiProvider config={config} defaultTheme="light">
          <AppProviders openPlace={(href) => opened.push(href)}>
            <Activity mode={mode}>
              <Page />
            </Activity>
            <ToastHost surface={GlassDeckSurface} />
          </AppProviders>
        </TamaguiProvider>
      </Mode>,
    ),
  );
  await pass();
};
const answer = async (with_: () => Response) => {
  const next = held.shift();
  if (next === undefined) throw new Error('nothing was sent');
  next(with_);
  await pass();
};
const toasts = () =>
  [...document.querySelectorAll('[data-testid="gymos-toast"]')].map((card) => card.textContent);
const press = async (label: string) => {
  const button = [...document.querySelectorAll<HTMLElement>('[data-testid="gymos-toast"] *')].find(
    (e) => e.textContent === label && e.closest('button,[role=button]') === e,
  );
  if (button === undefined) throw new Error(`no button ${label} in ${toasts().join()}`);
  act(() => button.click());
  await pass();
};
const doing = async (...steps: (() => unknown)[]) => {
  for (const step of steps) {
    act(() => void step());
    await pass(50);
  }
};
const foods = () => {
  const rows = plan.sheet.shown?.rows ?? [];
  const [first, second] = rows;
  if (first === undefined || second === undefined) throw new Error('the option has no foods');
  return { first, second };
};
const mealAt = (index: number) => {
  const meal = plan.view?.meals[index];
  if (meal === undefined) throw new Error(`no meal ${index}`);
  return meal;
};
const openLunch = () => plan.sheet.show('1.1');

beforeEach(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true);
  Reflect.set(Element.prototype, 'animate', () => ({
    finished: Promise.resolve(),
    cancel: () => undefined,
  }));
  vi.useFakeTimers({ now: Date.parse('2026-12-23T19:00:00+05:00') });
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  vi.stubGlobal('fetch', vi.fn(server));
  configureApiClient({ baseUrl: 'http://localhost', getAccessToken: () => null });
  const inADay = Math.floor(Date.now() / 1000) + 90_000;
  document.cookie = `${SESSION_HINT_COOKIE}=${inADay}.${inADay}; path=/`;
  act(() => setSessionPresence(true));
  answers = answersFor('draft');
  sent = [];
  held = [];
  opened = [];
  isStrict = false;
  files.saved.length = 0;
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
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

type Case = {
  save: string;
  on?: 'draft' | 'live' | 'none';
  steps: (() => unknown)[];
  request: string;
  failed: string;
  unsure: string;
  isRepeatSafe: boolean;
};
const CHANGE = {
  failed: "The change to the plan wasn't saved.",
  unsure: 'The change to the plan may not be saved.',
  isRepeatSafe: false,
};
const DRAFT_WORDS = {
  failed: "The draft wasn't made.",
  unsure: 'The draft may not be ready.',
};
const EDIT = 'PATCH /v1/meal-plans/P';

const cases: Case[] = [
  {
    save: 'Make a plan (S12)',
    on: 'none',
    steps: [() => plan.onGenerate()],
    request: 'POST /v1/clients/C/meal-plans/generate',
    ...DRAFT_WORDS,
    isRepeatSafe: true,
  },
  {
    save: 'the plan name (S13)',
    steps: [
      () => plan.more.onRow('rename'),
      () => plan.draft.rename.set('Cut'),
      () => plan.draft.rename.save(),
    ],
    request: EDIT,
    failed: "The plan name wasn't saved.",
    unsure: 'The plan name may not be saved.',
    isRepeatSafe: true,
  },
  {
    save: 'an amount (S15)',
    steps: [openLunch, () => plan.edit.step(foods().first, 1)],
    request: EDIT,
    ...CHANGE,
  },
  {
    save: 'a removed food (S16)',
    steps: [openLunch, () => plan.edit.remove(foods().first)],
    request: EDIT,
    ...CHANGE,
  },
  {
    save: 'an added food (S16)',
    steps: [openLunch, () => plan.edit.startAdd(), () => plan.edit.choose(CHICKEN)],
    request: EDIT,
    ...CHANGE,
  },
  {
    save: 'a swapped food (S16)',
    steps: [openLunch, () => plan.edit.startSwap(foods().first), () => plan.edit.choose(CHICKEN)],
    request: EDIT,
    ...CHANGE,
  },
  {
    save: 'fitted amounts (S16)',
    steps: [openLunch, () => plan.edit.fit()],
    request: EDIT,
    ...CHANGE,
  },
  {
    save: 'a new meal for an option (S16)',
    steps: [openLunch, () => plan.edit.newMeal()],
    request: 'POST /v1/meal-plans/P/days/1/meals/1/regenerate',
    ...CHANGE,
  },
  {
    save: 'an added option (S16)',
    steps: [() => plan.adding.show('1'), () => plan.adding.choice.plan()],
    request: EDIT,
    ...CHANGE,
  },
  {
    save: 'a removed option (S16)',
    steps: [openLunch, () => plan.sheet.remove(), () => plan.adding.remove.act()],
    request: EDIT,
    ...CHANGE,
  },
  {
    save: 'new meals for the draft (S17)',
    steps: [() => plan.more.onRow('meals'), () => plan.meals.act()],
    request: 'POST /v1/meal-plans/P/regenerate',
    ...DRAFT_WORDS,
    isRepeatSafe: false,
  },
  {
    save: 'a discarded draft (S14)',
    steps: [() => plan.more.onRow('discard'), () => plan.draft.discard.act()],
    request: 'DELETE /v1/meal-plans/P',
    failed: "The draft wasn't discarded.",
    unsure: 'The draft may not be discarded.',
    isRepeatSafe: true,
  },
  {
    save: 'publish (S18)',
    steps: [
      () => plan.publish.show(),
      () => plan.publish.tickReviewed(true),
      () => plan.publish.tickOutside(true),
      () => plan.publish.act(),
    ],
    request: 'POST /v1/meal-plans/P/publish',
    failed: "The plan wasn't published.",
    unsure: 'The plan may not be published.',
    isRepeatSafe: false,
  },
  {
    save: 'the plan PDF (S23)',
    on: 'live',
    steps: [() => plan.more.onRow('pdf')],
    request: 'GET /v1/meal-plans/P/diet-plan.pdf',
    failed: "Couldn't prepare the PDF.",
    unsure: "Couldn't prepare the PDF.",
    isRepeatSafe: true,
  },
];

const send = async ({ on = 'draft', steps, request }: Case) => {
  answers = answersFor(on);
  await draw('visible');
  await doing(...steps);
  expect(sent).toEqual([request]);
};
const caseOf = (save: string): Case => {
  const found = cases.find((c) => c.save.startsWith(save));
  if (found === undefined) throw new Error(`no case ${save}`);
  return found;
};

describe('a save of the plan page that fails after the coach left (ADR-0032)', () => {
  it.each(cases)('$save, turned away because the server is busy', async (c) => {
    await send(c);
    await draw('hidden');
    await answer(problem(429, 'RATE_LIMITED'));
    expect(toasts()).toEqual([
      expect.stringContaining(`${c.failed}${c.isRepeatSafe ? 'Try again' : 'Open plan'}`),
    ]);
  });
  it.each(cases)('$save, refused', async (c) => {
    await send(c);
    await draw('hidden');
    await answer(problem(403, 'FORBIDDEN'));
    expect(toasts()).toEqual([expect.stringContaining(`${c.failed}Open plan`)]);
    await press('Open plan');
    expect(opened).toEqual([PLAN_HREF]);
  });
  it.each(cases)('$save, with no answer', async (c) => {
    await send(c);
    await draw('hidden');
    await answer(lost);
    const isKnownToRepeat = c.unsure === c.failed;
    expect(toasts()).toEqual([
      expect.stringContaining(`${c.unsure}${isKnownToRepeat ? 'Try again' : 'Open plan'}`),
    ]);
  });
  it.each(cases)('$save, still on the page: no toast', async (c) => {
    await send(c);
    await answer(problem(429, 'RATE_LIMITED'));
    expect(toasts()).toEqual([]);
  });
});

const busy = problem(429, 'RATE_LIMITED');
const failAway = async (save: string, how = busy) => {
  await send(caseOf(save));
  await draw('hidden');
  await answer(how);
};
const savedPlan = () => Response.json(answers[`/v1/meal-plans/${DRAFT}`]);

describe('"Try again" in the toast', () => {
  it('saves the plan name, says so, and the page no longer shows the failure', async () => {
    await failAway('the plan name');
    await press('Try again');
    await answer(savedPlan);
    expect(toasts()).toEqual([expect.stringContaining('Plan name saved.')]);
    await draw('visible');
    expect(plan.draft.rename).toMatchObject({ open: false, failure: null });
  });
  it('discards the draft, and the page no longer asks', async () => {
    await failAway('a discarded draft');
    await press('Try again');
    answers = answersFor('none');
    await answer(() => Response.json({}));
    expect(toasts()).toEqual([expect.stringContaining('Draft discarded.')]);
    await draw('visible');
    expect(plan.draft.discard.open).toBe(false);
  });
  it('downloads the plan PDF under the name of the client', async () => {
    await failAway('the plan PDF');
    expect(files.saved).toEqual([]);
    await press('Try again');
    await answer(() => new Response('pdf'));
    expect(files.saved).toEqual(['Adnan-Diet-Plan.pdf']);
    expect(toasts()).toEqual([expect.stringContaining('The plan PDF is ready.')]);
  });
});

describe('back on the plan page', () => {
  it('two failed changes share one toast, and the page shows each of them', async () => {
    await draw('visible');
    await doing(
      openLunch,
      () => plan.edit.step(foods().first, 1),
      () => plan.edit.step(foods().second, 1),
    );
    expect(sent).toHaveLength(1);
    await draw('hidden');
    await answer(busy);
    await answer(busy);
    expect(toasts()).toEqual([expect.stringContaining("The change to the plan wasn't saved.")]);
    await press('Open plan');
    expect(toasts()).toEqual([]);
    await draw('visible');
    const failures = plan.edit.failuresIn(mealAt(1));
    expect(failures.map((f) => f.line)).toEqual([
      'Option A. Chicken breast (skinless, cooked). Not saved: something went wrong.',
      'Option A. White rice (cooked). Not saved: something went wrong.',
    ]);
    expect(failures.every((f) => f.retry !== null)).toBe(true);
  });
  it('a change that failed stays in the toast when the next change is saved', async () => {
    await draw('visible');
    await doing(
      openLunch,
      () => plan.edit.step(foods().first, 1),
      () => plan.edit.step(foods().second, 1),
    );
    await draw('hidden');
    await answer(busy);
    await answer(savedPlan);
    expect(sent).toHaveLength(2);
    expect(toasts()).toEqual([expect.stringContaining("The change to the plan wasn't saved.")]);
  });
  it('the publish sheet counts an option that was not added', async () => {
    await failAway('an added option');
    await draw('visible');
    expect(plan.publish).toMatchObject({ unsaved: 1, unsure: 0 });
  });
  it('and one that may be there', async () => {
    await failAway('an added option', lost);
    await draw('visible');
    expect(plan.publish).toMatchObject({ unsaved: 0, unsure: 1 });
  });
  it.each([
    ['the plan name', () => plan.draft.rename],
    ['a discarded draft', () => plan.draft.discard],
    ['publish', () => plan.publish],
    ['a removed option', () => plan.adding.remove],
  ])('%s: its own sheet or dialog is still open and says what failed', async (save, part) => {
    await failAway(save);
    await draw('visible');
    expect(part()).toMatchObject({ open: true, failure: { isUnsure: false, attempt: 1 } });
  });
  it('a line the coach did not answer is there after the next visit too, until the sheet closes', async () => {
    const lines = () => plan.edit.failuresIn(mealAt(1)).map((f) => f.line);
    await failAway('fitted amounts');
    await draw('visible');
    expect(lines()).toHaveLength(1);
    await draw('hidden');
    await draw('visible');
    expect(lines()).toHaveLength(1);
    await doing(openLunch, () => plan.sheet.close());
    expect(lines()).toEqual([]);
  });
  it('a refused plan PDF is said on the page', async () => {
    await failAway('the plan PDF', problem(403, 'FORBIDDEN'));
    await draw('visible');
    expect(plan.notice).toBe("Couldn't prepare the PDF. Try again.");
  });
  it('and leaves with the coach who already saw it', async () => {
    await send(caseOf('the plan PDF'));
    await answer(problem(403, 'FORBIDDEN'));
    await doing(() => plan.more.show({ top: 0, end: 0 }));
    expect(plan.pdfError).not.toBeNull();
    await draw('hidden');
    await draw('visible');
    expect(plan.pdfError).toBeNull();
    expect(plan.notice).toBeNull();
  });
  it('and leaves when the coach closes the menu', async () => {
    await failAway('the plan PDF', problem(403, 'FORBIDDEN'));
    await draw('visible');
    await doing(
      () => plan.more.show({ top: 0, end: 0 }),
      () => plan.more.close(),
    );
    expect(plan.notice).toBeNull();
  });
  it('a plan PDF the toast can repeat is not said a second time', async () => {
    await failAway('the plan PDF');
    await draw('visible');
    expect(plan.notice).toBeNull();
  });
  it.each(['publish', 'the plan name'])(
    '%s: a success nobody saw is not read out',
    async (save) => {
      await send(caseOf(save));
      const before = plan.say.text;
      await draw('hidden');
      await answer(savedPlan);
      await draw('visible');
      expect(plan.say.text).toBe(before);
    },
  );
  it('a plan that was published after all closes the sheet and plays no stamp', async () => {
    await send(caseOf('publish'));
    await draw('hidden');
    await answer(() => Response.json({}));
    await draw('visible');
    expect(plan.publish.open).toBe(false);
    expect(plan.stamped).toBe(false);
  });
});

const onThePage = () => ({
  state: plan.state.kind,
  notice: plan.notice,
  pdf: plan.pdfError,
  gate: plan.state.kind === 'gate' ? plan.state.line : null,
  rename: [plan.draft.rename.open, plan.draft.rename.failure],
  discard: [plan.draft.discard.open, plan.draft.discard.failure],
  publish: [plan.publish.open, plan.publish.failure],
  removed: [plan.adding.remove.open, plan.adding.remove.failure],
  meals: plan.view?.meals.map((meal) => ({
    lines: plan.edit.failuresIn(meal).map((f) => f.line),
    option: plan.adding.workOf(meal).failed?.line,
  })),
});
describe('a page whose effects run twice (React Strict Mode)', () => {
  const back = async (c: Case, isTwice: boolean, how: () => Response) => {
    isStrict = isTwice;
    await send(c);
    await draw('hidden');
    await answer(how);
    await draw('visible');
    return onThePage();
  };
  const again = async () => {
    act(() => root.unmount());
    act(() => setSessionPresence(false));
    act(() => setSessionPresence(true));
    root = createRoot(host);
    sent = [];
    held = [];
    await pass();
  };
  const refusals = {
    refused: problem(403, 'FORBIDDEN'),
    'refused because the plan changed': problem(409, 'PLAN_CHANGED'),
  };
  describe.each(Object.entries(refusals))('%s after the coach left', (_why, how) => {
    it.each(cases)('$save: the page says the same as with effects that run once', async (c) => {
      const once = await back(c, false, how);
      await again();
      expect(await back(c, true, how)).toEqual(once);
    });
  });
});

describe('the plan name the coach typed', () => {
  const Elsewhere = () => null;
  const openAgain = async () => {
    await draw('visible', Elsewhere);
    await draw('visible');
    await doing(() => plan.more.onRow('rename'));
    return plan.draft.rename.value;
  };
  it('is in the sheet again after the page was left for good', async () => {
    await failAway('the plan name');
    expect(await openAgain()).toBe('Cut');
  });
  it('is forgotten once it is saved', async () => {
    await failAway('the plan name');
    await press('Try again');
    await answer(savedPlan);
    expect(await openAgain()).toBe('');
  });
  it('is forgotten when the coach closes the sheet', async () => {
    await send(caseOf('the plan name'));
    await answer(busy);
    await doing(() => plan.draft.rename.close());
    expect(await openAgain()).toBe('');
  });
  it('is forgotten when the coach types the old name back', async () => {
    await send(caseOf('the plan name'));
    await answer(busy);
    await doing(
      () => plan.draft.rename.set(''),
      () => plan.draft.rename.save(),
    );
    expect(sent).toHaveLength(1);
    expect(await openAgain()).toBe('');
  });
  it('gives way to a name the plan got somewhere else', async () => {
    await failAway('the plan name');
    answers = JSON.parse(
      JSON.stringify(answers).replaceAll('"title":null', '"title":"Bulk"'),
    ) as typeof answers;
    await draw('visible');
    await doing(() => plan.retry());
    await pass();
    expect(await openAgain()).toBe('Bulk');
  });
  it('is not offered for another plan', async () => {
    await failAway('the plan name');
    answers = answersFor('live');
    await draw('visible');
    await doing(() => plan.retry());
    await pass();
    expect(await openAgain()).toBe('');
  });
  it('and a late failure never reach the next coach', async () => {
    await send(caseOf('the plan name'));
    await draw('visible', Elsewhere);
    act(() => setSessionPresence(false));
    answers['/v1/me'] = { ...answers['/v1/me'], userId: 'coach-2' };
    act(() => setSessionPresence(true));
    await answer(busy);
    expect(toasts()).toEqual([]);
    expect(await openAgain()).toBe('');
  });
});

const askForPdf = () => {
  const item = clientPage.items.find((i) => i.id === 'pdf');
  if (item === undefined) throw new Error('the menu has no PDF');
  clientPage.onItem(item);
};

describe('with no connection', () => {
  it('Make a plan fails at once', async () => {
    answers = answersFor('none');
    await draw('visible');
    onlineManager.setOnline(false);
    await doing(() => plan.onGenerate());
    expect(plan.state).toEqual({
      kind: 'refused',
      line: 'The connection dropped before the draft arrived. Try again.',
      retry: true,
    });
  });
  it('the plan PDF fails at once', async () => {
    answers = answersFor('live');
    await draw('visible');
    onlineManager.setOnline(false);
    await doing(() => plan.more.onRow('pdf'));
    expect(plan.notice).toBe("Couldn't prepare the PDF. Try again.");
    expect(plan.pdfBusy).toBe(false);
  });
  it('publish surely failed: it was never sent', async () => {
    await draw('visible');
    onlineManager.setOnline(false);
    await doing(...caseOf('publish').steps);
    expect(plan.publish.failure).toMatchObject({ isUnsure: false });
  });
  it('the intake PDF fails at once', async () => {
    answers = answersFor('live');
    await draw('visible', ClientPageProbe);
    onlineManager.setOnline(false);
    await doing(() => askForPdf());
    expect(toasts()).toEqual([expect.stringContaining("Couldn't prepare the PDF. Try again.")]);
  });
});

describe('the intake PDF (S24)', () => {
  const ask = async () => {
    answers = answersFor('live');
    await draw('visible', ClientPageProbe);
    await doing(() => askForPdf());
    expect(sent).toEqual(['GET /v1/clients/C/credentials.pdf']);
  };
  it.each([
    ['the server is busy', busy, 'Try again'],
    ['no answer came', lost, 'Try again'],
    ['it was refused', problem(403, 'FORBIDDEN'), 'Open client'],
  ])('after the coach left, %s', async (_why, how, button) => {
    await ask();
    await draw('hidden', ClientPageProbe);
    await answer(how);
    expect(toasts()).toEqual([expect.stringContaining(`Couldn't prepare the PDF.${button}`)]);
  });
  it('"Try again" downloads it', async () => {
    await ask();
    await draw('hidden', ClientPageProbe);
    await answer(busy);
    await press('Try again');
    await answer(() => new Response('pdf'));
    expect(files.saved).toEqual(['client-adnan-demo-credentials.pdf']);
    expect(toasts()).toEqual([expect.stringContaining('The intake PDF is ready.')]);
  });
  it('still on the page with the menu closed: one toast, read once', async () => {
    await ask();
    await answer(busy);
    expect(toasts()).toEqual([expect.stringContaining("Couldn't prepare the PDF. Try again.")]);
    expect(clientPage.say).not.toContain("Couldn't");
  });
  it('still on the page with the menu open: the menu says it, no toast', async () => {
    await ask();
    await doing(() => clientPage.onMore());
    await answer(busy);
    expect(toasts()).toEqual([]);
    expect(clientPage.say).toBe("Couldn't prepare the PDF. Try again.");
  });
});
