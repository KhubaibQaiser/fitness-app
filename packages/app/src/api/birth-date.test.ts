import { QueryClient } from '@tanstack/react-query';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { configureApiClient, type ClientDetail } from '@gymos/contracts';
import { birthDateSavedFirst, qk, saveBirthDate, showBirthDate } from './index';

const stubFetch = (dob: string | null) => {
  const calls: string[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init: RequestInit) => {
      calls.push(
        `${init.method ?? 'GET'} ${url} ${typeof init.body === 'string' ? init.body : ''}`,
      );
      return Promise.resolve(new Response(JSON.stringify({ client: { dob } }), { status: 200 }));
    }),
  );
  configureApiClient({ baseUrl: '', getAccessToken: () => null });
  return calls;
};

describe('saving a date of birth (O503, O519)', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('sends the date', async () => {
    const calls = stubFetch(null);
    await expect(saveBirthDate('c1', '1994-03-12')).resolves.toEqual({
      dob: '1994-03-12',
      isPicked: true,
    });
    expect(calls).toEqual(['PATCH /v1/clients/c1 {"dob":"1994-03-12"}']);
  });

  it.each([
    ['no date', null, null, null],
    ['the date the coach saw', '1990-01-02', '1990-01-02', null],
    ['one that another tab added', '1990-01-02', null, { dob: '1990-01-02', isPicked: false }],
    ['one put over it since', '1991-05-06', '1990-01-02', { dob: '1991-05-06', isPicked: false }],
    [
      'the picked one, after a lost answer',
      '1994-03-12',
      null,
      { dob: '1994-03-12', isPicked: true },
    ],
  ])('finds what was saved first: %s', async (_name, onFile, from, found) => {
    const calls = stubFetch(onFile);
    await expect(birthDateSavedFirst('c1', { picked: '1994-03-12', from })).resolves.toEqual(found);
    expect(calls).toEqual(['GET /v1/clients/c1 ']);
  });

  it('shows the date at once and refreshes the client', () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData(qk.clientDetail('c1'), { client: { name: 'Demo', dob: null } });
    showBirthDate(queryClient, 'c1', '1994-03-12');
    expect(queryClient.getQueryData<ClientDetail>(qk.clientDetail('c1'))?.client).toEqual({
      name: 'Demo',
      dob: '1994-03-12',
    });
    expect(queryClient.getQueryState(qk.clientDetail('c1'))?.isInvalidated).toBe(true);
  });
});
