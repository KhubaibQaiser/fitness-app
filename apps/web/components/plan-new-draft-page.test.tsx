// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { onlineManager } from '@tanstack/react-query';
import { act, Activity, StrictMode } from 'react';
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

type Sent = { path: string; body: string; answer: (how: () => Response) => void };

const recorded = readFileSync('e2e/fixtures/client-with-plan.json', 'utf8');

let root: Root;
let host: HTMLElement;
let answers: ReturnType<typeof parsePlanAnswers> = {};
let sent: Sent[] = [];

const json = (body: unknown) => () => Response.json(body);
const problem =
  (status: number, code: string, title = 'x', detail?: string) =>
  () =>
    Response.json({ status, code, title, detail }, { status });
const lost = (): Response => {
  throw new TypeError('Failed to fetch');
};
const server = (input: string, init?: RequestInit): Promise<Response> => {
  const path = new URL(input, 'http://localhost').pathname;
  if ((init?.method ?? 'GET') === 'GET')
    return Promise.resolve(Response.json(answers[path] ?? { items: [] }));
  return new Promise<() => Response>((resolve) =>
    sent.push({ path, body: typeof init?.body === 'string' ? init.body : '', answer: resolve }),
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
const lastSent = (): Sent => {
  const call = sent.at(-1);
  if (call === undefined) throw new Error('nothing sent');
  return call;
};
const answer = async (how: () => Response, call = lastSent()) => {
  call.answer(how);
  await pass();
};
const draw = async (mode: 'visible' | 'hidden' = 'visible') => {
  act(() =>
    root.render(
      <StrictMode>
        <TamaguiProvider config={config} defaultTheme="light">
          <AppProviders openPlace={() => undefined}>
            <Activity mode={mode}>
              <PlanDeckScreen clientId={CLIENT} />
            </Activity>
          </AppProviders>
        </TamaguiProvider>
      </StrictMode>,
    ),
  );
  await pass();
};
const NEW = `${LIVE.slice(0, -1)}c`;
const LP = `/v1/meal-plans/${LIVE}`;
const DP = `/v1/meal-plans/${DRAFT}`;
const NP = `/v1/meal-plans/${NEW}`;
const CD = `/v1/clients/${CLIENT}`;
const UNSURE = 'The draft may not have been made: no answer came back.';
const EXISTS = 'This client already has a draft, so it was opened. No new draft was made.';

const planAt = (path: string) => {
  const answer = fixtureRecord(answers[path]);
  const plan = fixtureRecord(answer.plan);
  const { version } = plan;
  if (typeof version !== 'number') throw new Error('Expected a recorded Plan version');
  return {
    ...answer,
    plan: { ...plan, version, targets: fixtureRecord(plan.targets) },
    items: fixtureRecords(answer.items).map((item) => {
      const { id } = item;
      if (typeof id !== 'string') throw new Error('Expected a recorded Plan item ID');
      return { ...item, id };
    }),
  };
};
const storeDraft = (from: string, kcal?: number) => {
  const base = planAt(from === LIVE ? LP : DP);
  const version = base.plan.version + 1;
  const plan = {
    ...base.plan,
    id: NEW,
    status: 'DRAFT' as const,
    version,
    publishedAt: null,
    checkIn: null,
    startedFrom: { id: from, version: base.plan.version },
    targets: { ...base.plan.targets, kcal: kcal ?? base.plan.targets.kcal },
  };
  const draft = { ...base, plan, items: base.items.map((i) => ({ ...i, id: `new-${i.id}` })) };
  answers[NP] = draft;
  answers[`${NP}/drift`] = {
    ...fixtureRecord(answers[`/v1/meal-plans/${from}/drift`]),
    planId: NEW,
  };
  answers[`${NP}/diff`] = {
    planId: NEW,
    live: { id: from, version: base.plan.version },
    entries: [],
  };
  const client = fixtureRecord(answers[CD]);
  answers[CD] = {
    ...client,
    plans: [
      { id: NEW, version, title: null, status: 'DRAFT', targets: plan.targets, publishedAt: null },
      ...fixtureRecords(client.plans),
    ],
  };
  return draft;
};
const text = () => host.textContent.replace(/\s+/g, ' ');
const said = () =>
  all('.sr[aria-live]')
    .map((e) => e.textContent)
    .join(' ');
const startNewDraft = async () => {
  await press('More actions');
  const row = all('[role=menuitem]').find((e) => e.textContent.startsWith('Start a new draft'));
  if (row === undefined) throw new Error('no row');
  act(() => row.click());
  await pass();
};
const gate = () => answer(problem(403, 'BLOCKED_REQUIRES_OVERRIDE', 'x', 'PREGNANCY'));
const reasonField = () => {
  const field = all('textarea')[0];
  if (!(field instanceof HTMLTextAreaElement)) throw new Error('no reason field');
  return field;
};
const typeReason = async (words: string) => {
  const field = reasonField();
  act(() => {
    Reflect.set(HTMLTextAreaElement.prototype, 'value', words, field);
    field.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await pass();
};
const loseEveryTry = async () => {
  const before = sent.length - 1;
  await answer(lost);
  await pass(90_000);
  for (const call of sent.slice(before + 1)) call.answer(lost);
  await pass(90_000);
};
const openLive = async () => {
  answers = parsePlanAnswers(recorded);
  await draw();
};
const openAs = async (status: 'DRAFT' | 'NEEDS_REVIEW') => {
  answers = parsePlanAnswers(
    recorded.replaceAll(LIVE, DRAFT).replaceAll('"PUBLISHED"', `"${status}"`),
  );
  answers[`${DP}/diff`] = { planId: DRAFT, live: null, entries: [] };
  await draw();
};
const openDraft = () => openAs('DRAFT');
const publish = async (path = DP) => {
  await press('Review and publish');
  for (const box of all('input[type=checkbox]')) if (isShown(box)) act(() => box.click());
  await pass();
  const button = all('button')
    .filter((b) => isShown(b) && b.textContent.startsWith('Publish'))
    .at(-1);
  if (button === undefined) throw new Error('no publish button');
  act(() => button.click());
  await pass();
  answers = parsePlanAnswers(
    JSON.stringify(answers)
      .replaceAll('"DRAFT"', '"PUBLISHED"')
      .replaceAll('"publishedAt":null', `"publishedAt":"${new Date().toISOString()}"`),
  );
  await answer(json(answers[path]));
  await pass(8000);
};

const REFIT = '1 option could not be refitted and is marked out of range.';
const MOVED = 'This plan was changed somewhere else, so it was loaded again.';
const headLine = () => all('.pl-w.ln').map((e) => e.textContent);
const startWithRefit = async () => {
  await openLive();
  await startNewDraft();
  const draft = storeDraft(LIVE);
  await answer(json({ ...draft, notResized: [{ mealIndex: 0, option: 1 }] }));
  await pass(2000);
  return draft;
};
const pressAdd = async () => {
  const add = all('[data-add-snack]').find(isShown);
  if (add === undefined) throw new Error('no add button');
  act(() => add.click());
  await pass();
};
const addSnack = async (draft: ReturnType<typeof planAt>, path = NP) => {
  await pressAdd();
  const next = { ...draft, plan: { ...draft.plan, mealCount: 5 as const } };
  answers[path] = next;
  const left = [
    { mealIndex: 0, option: 1 },
    { mealIndex: 1, option: 1 },
  ];
  await answer(json({ ...next, notResized: left, snack: { mealIndex: 2, empty: false } }));
  await pass(8000);
};
const publishElsewhere = async () => {
  answers = parsePlanAnswers(
    JSON.stringify(answers)
      .replaceAll('"DRAFT"', '"PUBLISHED"')
      .replaceAll('"publishedAt":null', `"publishedAt":"${new Date().toISOString()}"`),
  );
  await pass(20_000);
  act(() => onlineManager.setOnline(false));
  act(() => onlineManager.setOnline(true));
  await pass(5000);
};
beforeEach(() => {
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
  sent = [];
  routes.pushed.length = 0;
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

describe('Start a new draft on the plan page', () => {
  it('asks for the draft, waits, and shows it with its lines', async () => {
    await openLive();
    await startNewDraft();
    expect(lastSent().path).toBe(`${LP}/draft`);
    expect(text()).toContain('Checking restrictions');
    const draft = storeDraft(LIVE, 1500);
    await answer(json({ ...draft, notResized: [{ mealIndex: 0, option: 1 }] }));
    await pass(2000);
    expect(text()).toContain('Live plan, version 1: 2,544 kcal a day');
    expect(text()).toContain('1 option could not be refitted and is marked out of range.');
    expect(said()).toContain('Draft version 2 started from version 1.');
  });
  it('sends the typed reason, and drops it after a refusal that ends the attempt', async () => {
    await openLive();
    await startNewDraft();
    await gate();
    await typeReason('Cleared by a doctor');
    await press('Override and start the draft');
    expect(JSON.parse(lastSent().body)).toEqual({ override: { reason: 'Cleared by a doctor' } });
    await answer(problem(422, 'MEAL_COUNT_UNKNOWN', 'The draft was not made'));
    expect(text()).toContain('The draft was not made.');
    await startNewDraft();
    await gate();
    expect(reasonField().value).toBe('');
  });
  it('drops the typed reason when the page is left', async () => {
    await openLive();
    await startNewDraft();
    await gate();
    await typeReason('Cleared by a doctor');
    await draw('hidden');
    await draw();
    await startNewDraft();
    await gate();
    expect(reasonField().value).toBe('');
  });
  it('says a draft that already existed once it is open', async () => {
    await openLive();
    await startNewDraft();
    storeDraft(LIVE);
    await answer(problem(409, 'DRAFT_EXISTS', 'x', `planId=${NEW}`));
    await pass(3000);
    expect(text()).toContain(EXISTS);
    expect(said()).toContain(EXISTS);
  });
  it('a lost answer: once the draft is read, the failure and Try again go', async () => {
    await openLive();
    await startNewDraft();
    await loseEveryTry();
    expect(text()).toContain(UNSURE);
    storeDraft(LIVE);
    act(() => onlineManager.setOnline(false));
    act(() => onlineManager.setOnline(true));
    await pass(5000);
    expect(text()).not.toContain(UNSURE);
    expect(all('button').filter((b) => b.textContent === 'Try again')).toHaveLength(0);
    expect(said()).toContain('Draft version 2 started from version 1.');
  });
  it('a plan that is not found is read again, with no Try again', async () => {
    await openLive();
    await startNewDraft();
    await answer(problem(404, 'NOT_FOUND', 'Plan not found'));
    expect(text()).toContain('This plan was changed somewhere else, so it was loaded again.');
    expect(all('button').filter((b) => b.textContent === 'Try again')).toHaveLength(0);
  });
  it.each([
    ['is made', false],
    ['already existed', true],
  ])('after a publish on this page, a draft that %s opens', async (_name, isThere) => {
    await openDraft();
    await publish();
    await startNewDraft();
    const draft = storeDraft(DRAFT);
    await answer(
      isThere
        ? problem(409, 'DRAFT_EXISTS', 'x', `planId=${NEW}`)
        : json({ ...draft, notResized: [] }),
    );
    await pass(8000);
    expect(all('h1')[0]?.parentElement?.textContent).toContain('Draft');
  });
  it('another draft found after a lost answer is not said as started', async () => {
    await openLive();
    await startNewDraft();
    await loseEveryTry();
    const draft = storeDraft(LIVE);
    answers[NP] = { ...draft, plan: { ...draft.plan, startedFrom: null } };
    act(() => onlineManager.setOnline(false));
    act(() => onlineManager.setOnline(true));
    await pass(5000);
    expect(headLine()).toEqual([EXISTS]);
    expect(said()).not.toContain('started from version');
  });
  it('a new start clears the notice of the one before', async () => {
    await openLive();
    await startNewDraft();
    await answer(problem(409, 'PLAN_CHANGED', 'x'));
    expect(text()).toContain(MOVED);
    await startNewDraft();
    await answer(json({ ...storeDraft(LIVE), notResized: [] }));
    await pass(2000);
    expect(text()).not.toContain(MOVED);
  });
  it('shows the line of the newest action, and neither once published', async () => {
    const draft = await startWithRefit();
    expect(headLine()).toEqual([REFIT]);
    await addSnack(draft);
    expect(headLine()).toEqual([
      '2 options could not be refitted. They kept their amounts and are marked out of range.',
    ]);
    await publish(NP);
    expect(headLine()).toEqual([]);
  });
  it('drops the line about refitted options at a publish', async () => {
    await startWithRefit();
    await publish(NP);
    expect(headLine()).toEqual([]);
  });
  it('drops the line at a change', async () => {
    await startWithRefit();
    act(() => all('[data-meal="0"] .op')[0]?.click());
    await pass();
    const more = all('button').find((b) => {
      const name = b.getAttribute('aria-label') ?? '';
      return isShown(b) && name.startsWith('More ') && name !== 'More actions';
    });
    if (more === undefined) throw new Error('no stepper');
    act(() => more.click());
    await pass();
    expect(headLine()).toEqual([]);
  });
  it('Keep the live plan leaves the reason note', async () => {
    await openLive();
    await startNewDraft();
    await gate();
    await press('Keep the live plan');
    expect(all('textarea')).toHaveLength(0);
    expect(all('h1')[0]?.parentElement?.textContent).toContain('Live');
  });
  it('offers a new draft only on the live plan, and a snack only on a draft', async () => {
    await openLive();
    expect(all('[data-add-snack]').filter(isShown)).toHaveLength(0);
    await startNewDraft();
    await answer(json({ ...storeDraft(LIVE), notResized: [] }));
    await pass(8000);
    expect(all('[data-add-snack]').filter(isShown)).toHaveLength(1);
    await press('More actions');
    const rows = all('[role=menuitem]').map((e) => e.textContent);
    expect(rows.filter((row) => row.startsWith('Start a new draft'))).toEqual([]);
  });
  it('shows a snack line on a version that needs review', async () => {
    await openAs('NEEDS_REVIEW');
    await addSnack(planAt(DP), DP);
    expect(headLine()).toEqual([
      '2 options could not be refitted. They kept their amounts and are marked out of range.',
    ]);
  });
  it('gives the focus to the title, not to a left-over Add a snack', async () => {
    await openDraft();
    await pressAdd();
    const snack = lastSent();
    await publishElsewhere();
    await answer(problem(409, 'PLAN_CHANGED', 'x'), snack);
    await startNewDraft();
    await answer(json({ ...storeDraft(DRAFT), notResized: [] }));
    await pass(8000);
    expect(document.activeElement?.tagName).toBe('H1');
  });
  it.each(
    (
      [
        ['a changed plan', 409, 'PLAN_CHANGED'],
        ['a reason needed', 403, 'BLOCKED_REQUIRES_OVERRIDE'],
        ['a server failure', 500, 'INTERNAL'],
      ] as const
    ).flatMap(([name, status, code]) => [
      [name, 'before', status, code] as const,
      [name, 'after', status, code] as const,
    ]),
  )(
    'a late snack answer (%s), %s the new draft opens, says nothing',
    async (_name, order, status, code) => {
      await openDraft();
      await pressAdd();
      const snack = lastSent();
      await publishElsewhere();
      await startNewDraft();
      const draft = lastSent();
      const open = async () => {
        await answer(json({ ...storeDraft(DRAFT), notResized: [] }), draft);
        await pass(8000);
      };
      const refuse = async () => {
        vi.mocked(console.error).mockClear();
        const reads = vi.mocked(fetch).mock.calls.length;
        await answer(problem(status, code, 'x', 'PREGNANCY'), snack);
        await pass(8000);
        expect(vi.mocked(fetch).mock.calls).toHaveLength(reads);
      };
      for (const step of order === 'before' ? [refuse, open] : [open, refuse]) await step();
      expect(text()).not.toContain(MOVED);
      expect(text()).not.toContain('snack may not have been added');
      expect(all('[role=dialog]').filter(isShown)).toHaveLength(0);
      expect(all('textarea').filter(isShown)).toHaveLength(0);
      expect(document.activeElement?.tagName).toBe('H1');
      expect(
        vi.mocked(console.error).mock.calls.filter(([at]) => at === '[plan.add-snack] failed'),
      ).toHaveLength(status === 403 ? 0 : 1);
    },
  );
});
