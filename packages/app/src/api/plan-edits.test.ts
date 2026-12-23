import { onlineManager, QueryClient } from '@tanstack/react-query';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { configureApiClient } from '@gymos/contracts';
import { discardPlanOptions, patchPlanOptions } from './index';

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
    const mutation = client.getMutationCache().build(client, patchPlanOptions(client, 'p1', 'c1'));
    await expect(mutation.execute([{ op: 'set-title', title: 'Cut' }])).rejects.toBe(lost);
  });
  it('a discard', async () => {
    const { lost, client } = offline();
    const mutation = client
      .getMutationCache()
      .build(client, discardPlanOptions(client, 'p1', 'c1'));
    await expect(mutation.execute(undefined)).rejects.toBe(lost);
  });
});
