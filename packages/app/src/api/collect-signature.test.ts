import { QueryClient } from '@tanstack/react-query';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, configureApiClient, type SignedClientIntake } from '@gymos/contracts';
import { collectSignatureOptions, qk } from './index';

const CLIENT_ID = 'client-1';
const SIGNED: SignedClientIntake = {
  signaturePngBase64: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJ',
  signedAt: '2026-12-02T09:00:00.000Z',
};

/** Answers every request with `status` and `body`, and records the method, URL and body. */
const stubFetch = (status: number, body: unknown) => {
  const calls: { call: string; body: unknown }[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>((url, init) => {
      if (typeof url !== 'string' || typeof init?.body !== 'string') {
        throw new Error('Expected a URL string and a JSON request body');
      }
      const decoded: unknown = JSON.parse(init.body);
      calls.push({
        call: `${init.method ?? 'GET'} ${url}`,
        body: decoded,
      });
      return Promise.resolve(new Response(JSON.stringify(body), { status }));
    }),
  );
  configureApiClient({ baseUrl: '', getAccessToken: () => null });
  return calls;
};

const run = (queryClient: QueryClient, vars: SignedClientIntake) =>
  queryClient
    .getMutationCache()
    .build(queryClient, collectSignatureOptions(queryClient, CLIENT_ID))
    .execute(vars);

describe('collecting a signature', () => {
  afterEach(() => vi.unstubAllGlobals());

  it("posts the signed intake to the client's signature and refreshes only its record", async () => {
    const calls = stubFetch(200, { clientId: CLIENT_ID, signedAt: SIGNED.signedAt });
    const queryClient = new QueryClient();
    const invalidated = vi.spyOn(queryClient, 'invalidateQueries');
    await expect(run(queryClient, SIGNED)).resolves.toEqual({
      clientId: CLIENT_ID,
      signedAt: SIGNED.signedAt,
    });
    expect(calls).toEqual([{ call: `POST /v1/clients/${CLIENT_ID}/signature`, body: SIGNED }]);
    expect(invalidated.mock.calls.map(([filters]) => filters?.queryKey)).toEqual([
      qk.clientDetail(CLIENT_ID),
    ]);
  });

  it('surfaces a signed client as ALREADY_SIGNED, and refreshes the stale record', async () => {
    stubFetch(409, { status: 409, code: 'ALREADY_SIGNED', title: 'Already signed' });
    const queryClient = new QueryClient();
    const invalidated = vi.spyOn(queryClient, 'invalidateQueries');
    await expect(run(queryClient, SIGNED)).rejects.toMatchObject({
      constructor: ApiError,
      status: 409,
      code: 'ALREADY_SIGNED',
    });
    expect(invalidated.mock.calls.map(([filters]) => filters?.queryKey)).toEqual([
      qk.clientDetail(CLIENT_ID),
    ]);
  });
});
