import { QueryClient } from '@tanstack/react-query';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { configureApiClient, type ClientDetail } from '@gymos/contracts';
import { addBirthDate, qk, showBirthDate } from './index';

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

describe('adding a date of birth (O503)', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('sends the date when the client has none', async () => {
    const calls = stubFetch(null);
    await expect(addBirthDate('c1', '1994-03-12')).resolves.toEqual({
      dob: '1994-03-12',
      added: true,
    });
    expect(calls[1]).toBe('PATCH /v1/clients/c1 {"dob":"1994-03-12"}');
  });

  it('never replaces one that another tab added', async () => {
    const calls = stubFetch('1990-01-02');
    await expect(addBirthDate('c1', '1994-03-12')).resolves.toEqual({
      dob: '1990-01-02',
      added: false,
    });
    expect(calls).toHaveLength(1);
  });

  it('counts a repeat after a lost answer as saved', async () => {
    stubFetch('1994-03-12');
    await expect(addBirthDate('c1', '1994-03-12')).resolves.toMatchObject({ added: true });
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
