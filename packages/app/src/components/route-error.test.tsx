// @vitest-environment jsdom
import { QueryClient, QueryClientProvider, useSuspenseQuery } from '@tanstack/react-query';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { prerender } from 'react-dom/static';
import { TamaguiProvider } from 'tamagui';
import { describe, expect, it, vi } from 'vitest';
import { config } from '@gymos/ui/tamagui-config';
import { RouteError } from './route-error';
import { useRouteRetry, type RouteRetryInput } from './use-route-retry';

vi.mock('react-native', () => vi.importActual('react-native-web'));
vi.mock('react-native-svg', () => vi.importActual('@tamagui/react-native-svg'));

const html = async (node: React.ReactNode) => {
  const { prelude } = await prerender(node);
  return new Response(prelude).text();
};

/**
 * ADR-0028 W6: a suspense query with no cached data throws its first-load error to the route's `error.tsx`.
 * Retry resets the query error boundary, so the query runs again when the route re-renders, then clears the
 * route's error state. Without the reset the failed query is not retried on mount and throws again.
 */
describe('Route Retry (W6)', () => {
  it('logs on mount and when the error or route changes', () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const root = createRoot(document.createElement('div'));
    const Probe = (props: RouteRetryInput) => {
      useRouteRetry(props);
      return null;
    };
    const reset = vi.fn();
    const initialError = new Error('first load failed');
    const nextError = { message: 'next load failed' };

    try {
      act(() => root.render(<Probe error={initialError} reset={reset} route="today" />));
      expect(log).toHaveBeenCalledExactlyOnceWith('route error: today', initialError);

      act(() => root.render(<Probe error={nextError} reset={reset} route="today" />));
      expect(log).toHaveBeenCalledTimes(2);
      expect(log).toHaveBeenLastCalledWith('route error: today', nextError);

      act(() => root.render(<Probe error={nextError} reset={reset} route="clients" />));
      expect(log).toHaveBeenCalledTimes(3);
      expect(log).toHaveBeenLastCalledWith('route error: clients', nextError);

      act(() => root.render(<Probe error={nextError} reset={reset} route="clients" />));
      expect(log).toHaveBeenCalledTimes(3);
    } finally {
      act(() => root.unmount());
      vi.unstubAllGlobals();
      log.mockRestore();
    }
  });

  it('Retry resets the failed query: the re-rendered route fetches again and draws the data', async () => {
    let calls = 0;
    const queryFn = vi.fn(() => {
      calls += 1;
      return calls === 1
        ? Promise.reject(new Error('first load failed'))
        : Promise.resolve('today data');
    });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    // The first load, as the route's first visit would make it: it fails and leaves no data.
    await expect(client.query({ queryKey: ['today'], queryFn })).rejects.toThrow(
      'first load failed',
    );
    expect(client.getQueryState(['today'])?.status).toBe('error');

    const Reader = () => <p>{useSuspenseQuery({ queryKey: ['today'], queryFn }).data}</p>;
    const route = (
      <QueryClientProvider client={client}>
        <Reader />
      </QueryClientProvider>
    );

    const quiet = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    // Before Retry: the error reaches the boundary and the query is not run again.
    await expect(html(route)).rejects.toThrow('first load failed');
    expect(queryFn).toHaveBeenCalledTimes(1);

    const routeReset = vi.fn();
    let retry: (() => void) | undefined;
    const Probe = () => {
      retry = useRouteRetry({
        error: new Error('first load failed'),
        reset: routeReset,
        route: 'today',
      });
      return null;
    };
    renderToString(<Probe />);
    retry?.();
    expect(routeReset).toHaveBeenCalledTimes(1);

    expect(await html(route)).toContain('today data');
    expect(queryFn).toHaveBeenCalledTimes(2);
    quiet.mockRestore();
  });
});

describe('RouteError (W6)', () => {
  it("draws the screen's wording and a Try again button with its name", () => {
    const html = renderToString(
      <TamaguiProvider config={config} defaultTheme="light">
        <RouteError
          title="Can't load your clients"
          line="Check your connection, then try again."
          error={new Error('x')}
          reset={() => undefined}
          route="clients"
        />
      </TamaguiProvider>,
    );
    expect(html).toContain('Can&#x27;t load your clients');
    expect(html).toContain('Check your connection, then try again.');
    expect(html).toMatch(/role="button"[^>]*>|<button/);
    expect(html).toContain('Try again');
  });
});
