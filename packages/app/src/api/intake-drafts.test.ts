import { QueryClient } from '@tanstack/react-query';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  configureApiClient,
  type IntakeDraft,
  type OnboardClientInput,
  type OnboardClientResult,
} from '@gymos/contracts';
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
    const body = sent.mock.calls[0]?.[1]?.body;
    if (typeof body !== 'string') throw new Error('Expected a JSON draft body');
    const sentDraft: unknown = JSON.parse(body);
    expect(sentDraft).toEqual({ step: 3, data: draft.data });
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
    const recordedAt = draft.updatedAt;
    const input: OnboardClientInput = {
      client: {
        name: 'Sara',
        sex: 'F',
        heightCm: 165,
        activityLevel: 1.375,
        intake: { signaturePngBase64: 'png', signedAt: recordedAt },
      },
      vitals: { weightKg: 70 },
      goal: { preset: 'LOSE', rate: 'STANDARD', startWeightKg: 70 },
      draftId: draft.id,
    };
    const result: OnboardClientResult = {
      client: {
        ...input.client,
        id: draft.id,
        dob: null,
        phone: null,
        email: null,
        medicalFlags: null,
        status: 'active',
        createdAt: recordedAt,
      },
      vitals: {
        id: 'reading-1',
        recordedAt,
        weightKg: 70,
        bodyFatPct: null,
        muscleMassKg: null,
        chestCm: null,
        waistCm: null,
        hipCm: null,
        armCm: null,
        armLeftCm: null,
        armRightCm: null,
        thighCm: null,
        thighLeftCm: null,
        thighRightCm: null,
        restingHr: null,
        bpSystolic: null,
        bpDiastolic: null,
        notes: null,
      },
      goal: {
        ...input.goal,
        id: 'goal-1',
        startDate: '2026-11-30',
        targetWeightKg: null,
        targetDate: null,
        expectedWeeklyDeltaKg: -0.4,
        targetKcal: null,
        initialTargets: null,
        tdeeEstimate: null,
        checkinWeekday: 1,
        status: 'ACTIVE',
      },
    };
    const calls = stubFetch(200, result);
    const sent = vi.mocked(fetch);
    const { queryClient, invalidatedKeys } = cachedClient();
    await expect(run(queryClient, onboardClientOptions(queryClient), input)).resolves.toEqual(
      result,
    );
    expect(calls).toEqual(['POST /v1/clients/onboard']);
    const body = sent.mock.calls[0]?.[1]?.body;
    if (typeof body !== 'string') throw new Error('Expected a JSON onboarding body');
    const sentInput: unknown = JSON.parse(body);
    expect(sentInput).toEqual(input);
    expect(queryClient.getQueryData(qk.intakeDraft('draft-1'))).toBeUndefined();
    expect(invalidatedKeys()).toEqual(
      expect.arrayContaining([qk.intakeDrafts, qk.today(), qk.pulse()]),
    );
  });
});
