import { QueryClient } from '@tanstack/react-query';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { configureApiClient } from '@gymos/contracts';
import { generatePlanOptions, qk } from './index';

describe('making a new plan', () => {
  afterEach(() => vi.unstubAllGlobals());

  it.each([
    ['is already saved', 409, 'ALREADY_SAVED', 1],
    ['had its key used before', 422, 'IDEMPOTENCY_CONFLICT', 1],
    ['was refused', 422, 'SOLVER_FAILED', 0],
  ])("reads the client's plans again when it %s", async (_name, status, code, reads) => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(Response.json({ status, code, title: 'x' }, { status }))),
    );
    configureApiClient({ baseUrl: '' });
    const queryClient = new QueryClient();
    const invalidated = vi.spyOn(queryClient, 'invalidateQueries');
    await expect(
      queryClient
        .getMutationCache()
        .build(queryClient, generatePlanOptions(queryClient, 'client-1'))
        .execute({}),
    ).rejects.toThrow();
    const keys = invalidated.mock.calls.map(([filters]) => JSON.stringify(filters?.queryKey));
    expect(keys.filter((key) => key === JSON.stringify(qk.plans('client-1')))).toHaveLength(reads);
  });
});
