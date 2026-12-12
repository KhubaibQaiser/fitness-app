import { QueryClient, QueryClientProvider, useSuspenseQuery } from '@tanstack/react-query';
import { prerender } from 'react-dom/static';
import { describe, expect, it, vi } from 'vitest';
import { ClientOnly } from './client-only';

/**
 * ADR-0028 W6, probe P4: Next prerenders client components at build time, with no session. A suspense query
 * outside the gate runs there; under the gate the build emits the fallback and the query never runs.
 */
const html = async (node: React.ReactNode) => {
  const { prelude } = await prerender(node);
  return new Response(prelude).text();
};

const setup = () => {
  const queryFn = vi.fn(() => Promise.resolve('coach data'));
  const Reader = () => <p>{useSuspenseQuery({ queryKey: ['probe'], queryFn }).data}</p>;
  const client = new QueryClient();
  const tree = (gated: boolean) => (
    <QueryClientProvider client={client}>
      {gated ? (
        <ClientOnly fallback={<p>skeleton</p>}>
          <Reader />
        </ClientOnly>
      ) : (
        <Reader />
      )}
    </QueryClientProvider>
  );
  return { queryFn, tree };
};

describe('ClientOnly (W6, probe P4)', () => {
  it('without the gate, a build-time render runs the suspense query', async () => {
    const { queryFn, tree } = setup();
    expect(await html(tree(false))).toContain('coach data');
    expect(queryFn).toHaveBeenCalledTimes(1);
  });

  it('under the gate, the server render draws the fallback and never runs the query', async () => {
    const { queryFn, tree } = setup();
    const out = await html(tree(true));
    expect(out).toContain('skeleton');
    expect(out).not.toContain('coach data');
    expect(queryFn).not.toHaveBeenCalled();
  });
});
