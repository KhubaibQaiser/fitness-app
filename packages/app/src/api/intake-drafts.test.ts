import { QueryClient } from '@tanstack/react-query';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { configureApiClient, type IntakeDraft, type OnboardClientResult } from '@gymos/contracts';
import {
  discardIntakeDraftOptions,
  onboardClientOptions,
  qk,
  saveIntakeDraftOptions,
} from './index';

const draft: IntakeDraft = {
  id: 'draft-1',
  clientName: 'Sara',
  step: 3,
  updatedAt: '2026-11-30T09:00:00.000Z',
  expiresAt: '2026-12-30T09:00:00.000Z',
  data: { client: { name: 'Sara' } },
};

/** Answers every request with `status` and `body`, and records the method and URL. */
const stubFetch = (status: number, body?: unknown) => {
  const calls: string[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init: RequestInit) => {
      calls.push(`${init.method ?? 'GET'} ${url}`);
      return Promise.resolve(
        new Response(body === undefined ? null : JSON.stringify(body), { status }),
      );
    }),
  );
  configureApiClient({ baseUrl: '', getAccessToken: () => null });
  return calls;
};

/** A client with the list, one draft, Today and the pulse cached, and a spy on invalidation. */
const cachedClient = () => {
  const queryClient = new QueryClient();
  for (const key of [qk.intakeDrafts, qk.intakeDraft('draft-1'), qk.today(), qk.pulse()]) {
    queryClient.setQueryData(key, {});
  }
  const invalidated = vi.spyOn(queryClient, 'invalidateQueries');
  return {
    queryClient,
    invalidatedKeys: () => invalidated.mock.calls.map(([filters]) => filters?.queryKey),
  };
};

const run = <TData, TVars>(
  queryClient: QueryClient,
  options: { mutationFn: (vars: TVars) => Promise<TData> },
  vars: TVars,
) => queryClient.getMutationCache().build(queryClient, options).execute(vars);

describe('intake draft query keys', () => {
  it('keep the list and each draft apart, under one prefix', () => {
    expect(qk.intakeDrafts).toEqual(['intake-drafts', 'list']);
    expect(qk.intakeDraft('a')).toEqual(['intake-drafts', 'one', 'a']);
    expect(qk.intakeDraft('a')).not.toEqual(qk.intakeDraft('b'));
  });
});

describe('saving a draft', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('creates without an id, caches the draft, and invalidates the list, Today and the pulse', async () => {
    const calls = stubFetch(201, draft);
    const { queryClient, invalidatedKeys } = cachedClient();
    await run(queryClient, saveIntakeDraftOptions(queryClient), { step: 3, data: draft.data });
    expect(calls).toEqual(['POST /v1/intake-drafts']);
    expect(queryClient.getQueryData(qk.intakeDraft('draft-1'))).toEqual(draft);
    expect(invalidatedKeys()).toEqual([qk.intakeDrafts, qk.today(), qk.pulse()]);
  });

  it('autosaves with an id, sending only the step and the fields', async () => {
    const calls = stubFetch(200, draft);
    const sent = vi.mocked(fetch);
    const { queryClient, invalidatedKeys } = cachedClient();
    await run(queryClient, saveIntakeDraftOptions(queryClient), {
      draftId: 'draft-1',
      step: 3,
      data: draft.data,
    });
    expect(calls).toEqual(['PUT /v1/intake-drafts/draft-1']);
    expect(JSON.parse(sent.mock.calls[0]?.[1]?.body as string)).toEqual({
      step: 3,
      data: draft.data,
    });
    expect(invalidatedKeys()).toEqual([qk.intakeDrafts, qk.today(), qk.pulse()]);
  });
});

describe('discarding a draft', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('deletes it, drops its cache, and invalidates the list, Today and the pulse', async () => {
    const calls = stubFetch(204);
    const { queryClient, invalidatedKeys } = cachedClient();
    await run(queryClient, discardIntakeDraftOptions(queryClient), { draftId: 'draft-1' });
    expect(calls).toEqual(['DELETE /v1/intake-drafts/draft-1']);
    expect(queryClient.getQueryData(qk.intakeDraft('draft-1'))).toBeUndefined();
    expect(invalidatedKeys()).toEqual([qk.intakeDrafts, qk.today(), qk.pulse()]);
  });

  it('fails on a 404 and leaves the cache alone', async () => {
    stubFetch(404, { type: 't', title: 'Resource not found', status: 404, code: 'NOT_FOUND' });
    const { queryClient, invalidatedKeys } = cachedClient();
    await expect(
      run(queryClient, discardIntakeDraftOptions(queryClient), { draftId: 'draft-1' }),
    ).rejects.toMatchObject({ status: 404, code: 'NOT_FOUND' });
    expect(queryClient.getQueryData(qk.intakeDraft('draft-1'))).toEqual({});
    expect(invalidatedKeys()).toEqual([]);
  });
});

describe('onboarding from a draft', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('drops the draft it finished and invalidates the list, Today and the pulse', async () => {
    const result = { client: { id: 'client-1' } } as OnboardClientResult;
    stubFetch(200, result);
    const { queryClient, invalidatedKeys } = cachedClient();
    const input = {
      client: {
        name: 'Sara',
        sex: 'F' as const,
        heightCm: 165,
        activityLevel: 1.375 as const,
        intake: { signaturePngBase64: 'png', signedAt: '2026-11-30T09:00:00.000Z' },
      },
      vitals: { weightKg: 70 },
      goal: { preset: 'LOSE' as const, rate: 'STANDARD' as const, startWeightKg: 70 },
      draftId: 'draft-1',
    };
    await run(queryClient, onboardClientOptions(queryClient), input);
    expect(queryClient.getQueryData(qk.intakeDraft('draft-1'))).toBeUndefined();
    expect(invalidatedKeys()).toEqual(
      expect.arrayContaining([qk.intakeDrafts, qk.today(), qk.pulse()]),
    );
  });
});
