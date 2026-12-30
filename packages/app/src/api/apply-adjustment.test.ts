import { QueryClient } from '@tanstack/react-query';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { configureApiClient } from '@gymos/contracts';
import { applyAdjustmentOptions, qk } from './index';

describe('applying a check-in', () => {
  afterEach(() => vi.unstubAllGlobals());

  it.each([
    ['no answer came', () => Promise.reject(new TypeError('Failed to fetch'))],
    ['a gateway answered 504', () => Promise.resolve(new Response('', { status: 504 }))],
  ])("reads the client's plans again when %s (O577)", async (_name, answer) => {
    vi.stubGlobal('fetch', vi.fn(answer));
    configureApiClient({ baseUrl: '' });
    const queryClient = new QueryClient();
    const invalidated = vi.spyOn(queryClient, 'invalidateQueries');
    await expect(
      queryClient
        .getMutationCache()
        .build(queryClient, applyAdjustmentOptions(queryClient, 'client-1'))
        .execute({ checkInId: 'check-in-1' }),
    ).rejects.toThrow();
    expect(invalidated.mock.calls.map(([filters]) => filters?.queryKey)).toContainEqual(
      qk.plans('client-1'),
    );
  });
});
