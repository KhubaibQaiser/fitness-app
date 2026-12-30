import { QueryClient } from '@tanstack/react-query';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { configureApiClient } from '@gymos/contracts';
import { qk, startNewDraftOptions } from './index';

const run = async (status: number, body: unknown, reason?: string) => {
  const fetch = vi.fn((_url: string, _init: RequestInit) =>
    Promise.resolve(Response.json(body, { status })),
  );
  vi.stubGlobal('fetch', fetch);
  configureApiClient({ baseUrl: '' });
  const queryClient = new QueryClient();
  const invalidated = vi.spyOn(queryClient, 'invalidateQueries');
  await queryClient
    .getMutationCache()
    .build(queryClient, startNewDraftOptions(queryClient, 'client-1'))
    .execute({ planId: 'p3', reason })
    .catch(() => undefined);
  const keys = invalidated.mock.calls.map(([filters]) => JSON.stringify(filters?.queryKey));
  return { fetch, hasReread: keys.includes(JSON.stringify(qk.clientDetail('client-1'))) };
};

describe('starting a new draft from the live plan', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('sends the plan and the reason, then reads the client again', async () => {
    const { fetch, hasReread } = await run(201, { plan: { id: 'p4' } }, 'Cleared');
    expect(fetch.mock.calls[0]?.[0]).toBe('/v1/meal-plans/p3/draft');
    expect(fetch.mock.calls[0]?.[1].body).toBe(JSON.stringify({ override: { reason: 'Cleared' } }));
    expect(hasReread).toBe(true);
  });
  it.each(['DRAFT_EXISTS', 'PLAN_NOT_LIVE', 'PLAN_CHANGED'])(
    'reads the client again after %s',
    async (code) => {
      expect((await run(409, { status: 409, code, title: 'x' })).hasReread).toBe(true);
    },
  );
  it('leaves the reads alone after a refusal that changed nothing', async () => {
    expect((await run(422, { status: 422, code: 'NO_ACTIVE_GOAL', title: 'x' })).hasReread).toBe(
      false,
    );
  });
});
