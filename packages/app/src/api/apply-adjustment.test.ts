import { QueryClient } from '@tanstack/react-query';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { configureApiClient, type Restriction } from '@gymos/contracts';
import { applyAdjustmentOptions, qk } from './index';

const restrictions: Restriction[] = [{ type: 'ALLERGY_SEVERE', code: 'allergen:egg' }];
const planReadKeys = (clientId: string) => [
  qk.dietaryPreview(clientId, restrictions),
  qk.foods('rice', clientId),
];

describe('applying a check-in', () => {
  afterEach(() => vi.unstubAllGlobals());

  it.each([
    ['no answer came', () => Promise.reject(new TypeError('Failed to fetch'))],
    ['a gateway answered 504', () => Promise.resolve(new Response('', { status: 504 }))],
  ])("reads the client's plans again when %s (O577)", async (_name, answer) => {
    vi.stubGlobal('fetch', vi.fn(answer));
    configureApiClient({ baseUrl: '' });
    const queryClient = new QueryClient();
    const ownKeys = planReadKeys('client-1');
    const otherKeys = planReadKeys('client-2');
    const unrelatedKeys = [...otherKeys, qk.foods('rice')];
    for (const key of [...ownKeys, ...unrelatedKeys]) queryClient.setQueryData(key, {});
    const invalidated = vi.spyOn(queryClient, 'invalidateQueries');
    try {
      await expect(
        queryClient
          .getMutationCache()
          .build(queryClient, applyAdjustmentOptions(queryClient, 'client-1'))
          .execute({ checkInId: 'check-in-1' }),
      ).rejects.toThrow();
      expect(invalidated.mock.calls.map(([filters]) => filters?.queryKey)).toContainEqual(
        qk.plans('client-1'),
      );
      for (const key of ownKeys) expect(queryClient.getQueryState(key)?.isInvalidated).toBe(true);
      for (const key of unrelatedKeys)
        expect(queryClient.getQueryState(key)?.isInvalidated).toBe(false);
    } finally {
      queryClient.clear();
    }
  });
});
