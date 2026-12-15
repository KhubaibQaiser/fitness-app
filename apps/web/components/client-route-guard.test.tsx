// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, Component, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { api, ApiError } from '@gymos/contracts';
import type * as GuardModule from './client-route-guard';

/**
 * ADR-0028 O365: a client id the API does not know, or that is not the coach's, answers 404 for both. The guard
 * turns that, and only that, into Next's not-found; a dropped connection or a server error stays with the screen's
 * own retry state.
 */

const route = vi.hoisted((): { params: { clientId?: string } } => ({ params: {} }));
vi.mock('next/navigation', async () => ({
  ...(await vi.importActual<object>('next/navigation')),
  useParams: () => route.params,
}));

const NOT_FOUND = 'NEXT_HTTP_ERROR_FALLBACK;404';

/** Stands in for Next's not-found boundary: keeps the error it caught. */
class Catcher extends Component<{ children: ReactNode }, { digest: string | null }> {
  override state = { digest: null as string | null };
  static getDerivedStateFromError(error: { digest?: string }) {
    return { digest: error.digest ?? 'no digest' };
  }
  override render() {
    return this.state.digest === null ? this.props.children : <p>caught {this.state.digest}</p>;
  }
}

let guard: typeof GuardModule;
let root: Root | undefined;
beforeAll(async () => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  guard = await import('./client-route-guard');
});
afterEach(() => {
  act(() => root?.unmount());
  root = undefined;
  document.body.innerHTML = '';
  route.params = {};
  vi.restoreAllMocks();
});

/** Draws the guard, lets the read settle, and returns the page's text. */
const draw = async (answer: () => Promise<never>) => {
  const detail = vi.spyOn(api.clients, 'detail').mockImplementation(answer);
  // Next's boundary and React both log a caught render error; that is the case under test.
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  const r = root;
  act(() => {
    r.render(
      <QueryClientProvider client={client}>
        <Catcher>
          <guard.ClientRouteGuard />
        </Catcher>
      </QueryClientProvider>,
    );
  });
  await act(async () => {
    await new Promise((done) => setTimeout(done, 20));
  });
  return { text: document.body.textContent, detail };
};

describe('the client route guard', () => {
  it('throws the not-found for an API 404 on the client in the address', async () => {
    route.params = { clientId: 'gone' };
    const { text, detail } = await draw(() =>
      Promise.reject(new ApiError(404, 'NOT_FOUND', 'Client not found')),
    );
    expect(detail).toHaveBeenCalledWith('gone');
    expect(text).toBe(`caught ${NOT_FOUND}`);
  });

  it.each([
    ['a dropped connection', () => Promise.reject(new TypeError('Failed to fetch'))],
    ['a server error', () => Promise.reject(new ApiError(500, 'INTERNAL', 'Server error'))],
    // 403 is the API's "this needs a coach account", not "not yours" (a foreign client is a 404): a real problem.
    ['a 403', () => Promise.reject(new ApiError(403, 'COACH_REQUIRED', 'Coach account needed'))],
  ])('draws nothing and throws nothing for %s', async (_name, answer) => {
    route.params = { clientId: 'c1' };
    const { text } = await draw(answer);
    expect(text).toBe('');
  });

  it('reads nothing off an address with no client', async () => {
    const { detail, text } = await draw(() => Promise.reject(new Error('never asked')));
    expect(detail).not.toHaveBeenCalled();
    expect(text).toBe('');
  });
});
