import { onlineManager, QueryClient } from '@tanstack/react-query';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { configureApiClient } from '@gymos/contracts';
import { discardPlanOptions, editPlanOptions, qk } from './index';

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
