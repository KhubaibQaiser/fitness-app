import { onlineManager, QueryClient } from '@tanstack/react-query';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { configureApiClient, type PlanOp } from '@gymos/contracts';
import {
  addSnackOptions,
  checkPlanOptions,
  discardPlanOptions,
  editPlanOptions,
  qk,
  regenerateMealOptions,
  removeSnackOptions,
  replaceMealsOptions,
} from './index';

afterEach(() => {
  onlineManager.setOnline(true);
  vi.unstubAllGlobals();
});

const offline = () => {
  const lost = new TypeError('Failed to fetch');
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(lost));
  configureApiClient({ baseUrl: '', getAccessToken: () => null });
  onlineManager.setOnline(false);
  return { lost, client: new QueryClient() };
};

describe('plan edits with no connection fail at once, so the screen can say so', () => {
  it('a rename', async () => {
    const { lost, client } = offline();
    const mutation = client.getMutationCache().build(client, editPlanOptions(client, 'c1'));
    await expect(
      mutation.execute({ planId: 'p1', ops: [{ op: 'set-title', title: 'Cut' }] }),
    ).rejects.toBe(lost);
  });
  it('a discard', async () => {
    const { lost, client } = offline();
    const mutation = client.getMutationCache().build(client, discardPlanOptions(client, 'c1'));
    await expect(mutation.execute('p1')).rejects.toBe(lost);
  });
});

describe('a refused food', () => {
  const after = async (code: string) => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ code }, { status: 422 })));
    configureApiClient({ baseUrl: '', getAccessToken: () => null });
    const client = new QueryClient();
    const keys = [qk.foods('egg', 'c1'), qk.planDrift('p1'), qk.clientDetail('c1')];
    for (const key of keys) client.setQueryData(key, {});
    await expect(
      client
        .getMutationCache()
        .build(client, editPlanOptions(client, 'c1'))
        .execute({ planId: 'p1', ops: [{ op: 'remove', itemId: 'i1' }] }),
    ).rejects.toMatchObject({ code });
    return keys.map((key) => client.getQueryState(key)?.isInvalidated);
  };
  it.each(['FOOD_RULE_CONFLICT', 'ALLERGEN_CONFLICT', 'FOOD_RULES_CHANGED'])(
    '%s: the search, the checks and the client are read again, so the food shows its reason',
    async (code) => {
      expect(await after(code)).toEqual([true, true, true]);
    },
  );
  it('another refusal reads nothing again', async () => {
    expect(await after('OPTION_GAP')).toEqual([false, false, false]);
  });
});

describe('a check of the waiting changes', () => {
  it('sends the plan as last saved, and keeps nothing of the answer', async () => {
    const fetched = vi.fn().mockResolvedValue(Response.json({ plan: { id: 'p1' }, items: [] }));
    vi.stubGlobal('fetch', fetched);
    configureApiClient({ baseUrl: '', getAccessToken: () => null });
    const client = new QueryClient();
    const before = { plan: { id: 'p1' }, items: [{ id: 'i1' }] };
    client.setQueryData(qk.plan('p1'), before);
    const ops: PlanOp[] = [{ op: 'remove', itemId: 'i1' }];
    const shown = [{ id: 'i1', foodId: 'f1', portionGrams: 50 }];
    await client
      .getMutationCache()
      .build(client, checkPlanOptions(client, 'c1'))
      .execute({ planId: 'p1', ops, shown });
    const init = fetched.mock.calls[0]?.[1] as RequestInit;
    expect(JSON.parse(init.body as string)).toEqual({ ops, shown });
    expect(client.getQueryState(qk.plan('p1'))).toMatchObject({
      data: before,
      isInvalidated: false,
    });
  });
});

describe('a new meal the server refused', () => {
  it('reads the plans and the client again when the food rules changed meanwhile', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          Response.json({ code: 'FOOD_RULES_CHANGED', title: 'x', status: 409 }, { status: 409 }),
        ),
    );
    configureApiClient({ baseUrl: '', getAccessToken: () => null });
    const client = new QueryClient();
    const keys = [qk.plan('p1'), qk.clientDetail('c1')];
    for (const key of keys) client.setQueryData(key, {});
    await expect(
      client
        .getMutationCache()
        .build(client, regenerateMealOptions(client, 'c1'))
        .execute({ planId: 'p1', day: 1, mealIndex: 0 }),
    ).rejects.toMatchObject({ code: 'FOOD_RULES_CHANGED' });
    expect(keys.map((key) => client.getQueryState(key)?.isInvalidated)).toEqual([true, true]);
  });
});

describe('a new meal', () => {
  it.each([
    ['sends the foods on screen', { shown: [{ id: 'i1', foodId: 'f1' }] }],
    ['compares nothing for a page that sends none', {}],
  ])('%s', async (_name, body) => {
    const fetched = vi.fn().mockResolvedValue(Response.json({ plan: { id: 'p1' }, items: [] }));
    vi.stubGlobal('fetch', fetched);
    configureApiClient({ baseUrl: '', getAccessToken: () => null });
    const client = new QueryClient();
    await client
      .getMutationCache()
      .build(client, regenerateMealOptions(client, 'c1'))
      .execute({ planId: 'p1', day: 1, mealIndex: 0, ...body });
    const init = fetched.mock.calls[0]?.[1] as RequestInit;
    expect(JSON.parse(init.body as string)).toEqual(body);
  });
});

describe('a saved edit', () => {
  it('is kept under the plan it was sent to, over a read that began before it', async () => {
    const saved = { plan: { id: 'p1', title: 'Cut' }, items: [] };
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json(saved)));
    configureApiClient({ baseUrl: '', getAccessToken: () => null });
    const client = new QueryClient();
    const before = { plan: { id: 'p1', title: null }, items: [] };
    client.setQueryData(qk.plan('p1'), before);
    let answer: (plan: unknown) => void = () => undefined;
    const read = client
      .query({
        queryKey: qk.plan('p1'),
        queryFn: () => new Promise((resolve) => (answer = resolve)),
      })
      .catch((cause: unknown) => cause);
    await client
      .getMutationCache()
      .build(client, editPlanOptions(client, 'c1'))
      .execute({ planId: 'p1', ops: [{ op: 'set-title', title: 'Cut' }] });
    answer(before);
    await read;
    expect(client.getQueryData(qk.plan('p1'))).toEqual(saved);
  });
});

describe('new meals for the whole draft', () => {
  const answer = { plan: { id: 'p1', generationId: 'g2' }, items: [], meals: [] };
  const shown = [{ id: 'i1', foodId: 'f1', portionGrams: 50 }];
  const run = (response: Response) => {
    const fetched = vi.fn().mockResolvedValue(response);
    vi.stubGlobal('fetch', fetched);
    configureApiClient({ baseUrl: '', getAccessToken: () => null });
    const client = new QueryClient();
    for (const key of [qk.plan('p1'), qk.planDrift('p1'), qk.planDiff('p1'), qk.clientDetail('c1')])
      client.setQueryData(key, {});
    const mutation = client.getMutationCache().build(client, replaceMealsOptions(client, 'c1'));
    return {
      client,
      fetched,
      done: mutation.execute({
        planId: 'p1',
        generationId: 'g1',
        shown,
        reason: 'Cleared by a doctor',
      }),
    };
  };
  it('sends the plan on screen and the reason, shows the answer and reads its checks again', async () => {
    const { client, fetched, done } = run(Response.json(answer));
    await done;
    const [url, init] = fetched.mock.calls[0] as [string, { body: string }];
    expect(url).toContain('/v1/meal-plans/p1/regenerate');
    expect(JSON.parse(init.body)).toEqual({
      generationId: 'g1',
      shown,
      override: { reason: 'Cleared by a doctor' },
    });
    expect(client.getQueryData(qk.plan('p1'))).toEqual(answer);
    for (const key of [qk.planDrift('p1'), qk.planDiff('p1'), qk.clientDetail('c1')])
      expect(client.getQueryState(key)?.isInvalidated).toBe(true);
  });
  it('a refusal keeps the meals that are there', async () => {
    const { client, done } = run(Response.json({ code: 'SOLVER_FAILED' }, { status: 422 }));
    await expect(done).rejects.toMatchObject({ code: 'SOLVER_FAILED' });
    expect(client.getQueryData(qk.plan('p1'))).toEqual({});
    expect(client.getQueryState(qk.plan('p1'))?.isInvalidated).toBe(false);
  });
});

describe('adding and removing a snack', () => {
  const plan = { plan: { id: 'p1', mealCount: 5 }, items: [], meals: [] };
  const shown = [{ id: 'i1', foodId: 'f1', portionGrams: 50 }];
  const start = (answer: object) => {
    const fetched = vi.fn().mockResolvedValue(Response.json(answer));
    vi.stubGlobal('fetch', fetched);
    configureApiClient({ baseUrl: '', getAccessToken: () => null });
    const client = new QueryClient();
    for (const key of [qk.plan('p1'), qk.planDrift('p1'), qk.planDiff('p1')])
      client.setQueryData(key, {});
    const sent = () => {
      const [url, init] = fetched.mock.calls[0] as [string, { body: string }];
      return { url, body: JSON.parse(init.body) as unknown };
    };
    return { client, sent };
  };
  const after = (client: QueryClient) => ({
    plan: client.getQueryData(qk.plan('p1')),
    reread: [qk.planDrift('p1'), qk.planDiff('p1')].map(
      (key) => client.getQueryState(key)?.isInvalidated,
    ),
  });
  it('adding sends the plan on screen and the reason, keeps the plan alone, and reads its checks', async () => {
    const extra = { snack: { mealIndex: 3, empty: false }, notResized: [] };
    const { client, sent } = start({ ...plan, ...extra });
    const answer = await client
      .getMutationCache()
      .build(client, addSnackOptions(client, 'c1'))
      .execute({ planId: 'p1', mealCount: 4, shown, reason: 'Cleared by a doctor' });
    expect(answer.snack.mealIndex).toBe(3);
    expect(sent().url).toMatch(/\/v1\/meal-plans\/p1\/snacks$/);
    expect(sent().body).toEqual({
      mealCount: 4,
      shown,
      override: { reason: 'Cleared by a doctor' },
    });
    expect(after(client)).toEqual({ plan, reread: [true, true] });
  });
  it('removing names the meal', async () => {
    const { client, sent } = start({ ...plan, notResized: [] });
    await client
      .getMutationCache()
      .build(client, removeSnackOptions(client, 'c1'))
      .execute({ planId: 'p1', mealCount: 5, mealIndex: 1, shown });
    expect(sent().url).toMatch(/\/v1\/meal-plans\/p1\/snacks\/remove$/);
    expect(sent().body).toEqual({ mealCount: 5, mealIndex: 1, shown });
    expect(after(client)).toEqual({ plan, reread: [true, true] });
  });
});
