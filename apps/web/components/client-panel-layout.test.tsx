// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { api, ApiError } from '@gymos/contracts';
import type * as UiKit from '@gymos/ui';
import type * as LayoutModule from '../app/(coach)/(panel)/clients/[clientId]/layout';

/**
 * ADR-0028 O365: on a client's panel routes the gate sits outside the panel frame, so an unknown client draws the
 * coach 404 inside the Glass Deck frame, which owns the one `main` landmark: no panel top bar, one landmark. A known
 * client keeps the panel frame and its top bar around the page.
 */

// The web build aliases react-native to react-native-web and react-native-svg to Tamagui's (next.config.mjs).
vi.mock('react-native', () => vi.importActual('react-native-web'));
vi.mock('react-native-svg', () => vi.importActual('@tamagui/react-native-svg'));
vi.mock('@gymos/app/features/not-found/not-found-deck-screen', () => ({
  NotFoundDeckScreen: () => <p>NOT FOUND</p>,
}));
// The panel frame draws the top bar (`banner`) and no landmark of its own; the page inside it draws `main`.
vi.mock('@gymos/app/features/shell/panel-frame', () => ({
  PanelFrame: ({ children }: { children: ReactNode }) => (
    <section>
      <header role="banner">TOP BAR</header>
      {children}
    </section>
  ),
}));

let ui: typeof UiKit;
let layout: typeof LayoutModule;
let root: Root | undefined;
beforeAll(async () => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  ui = await import('@gymos/ui');
  layout = await import('../app/(coach)/(panel)/clients/[clientId]/layout');
});
afterEach(() => {
  act(() => root?.unmount());
  root = undefined;
  document.body.innerHTML = '';
  vi.restoreAllMocks();
});

const settled = <T,>(value: T) =>
  Object.assign(Promise.resolve(value), { status: 'fulfilled' as const, value });

const draw = async (answer: () => Promise<never>) => {
  vi.spyOn(api.clients, 'detail').mockImplementation(answer);
  const queries = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  const r = root;
  const Layout = layout.default;
  act(() => {
    r.render(
      <ui.TamaguiProvider config={ui.tamaguiConfig} defaultTheme="light">
        <QueryClientProvider client={queries}>
          <Layout params={settled({ clientId: 'c1' })}>
            <main>PAGE</main>
          </Layout>
        </QueryClientProvider>
      </ui.TamaguiProvider>,
    );
  });
  await act(async () => {
    await new Promise((done) => setTimeout(done, 20));
  });
};

describe("a client's panel layout", () => {
  it('draws the 404 inside one main landmark, with no panel top bar, for an unknown client', async () => {
    await draw(() => Promise.reject(new ApiError(404, 'NOT_FOUND', 'Not found')));
    expect(document.querySelectorAll('[role=main], main')).toHaveLength(1);
    expect(document.querySelector('[role=main], main')?.textContent).toBe('NOT FOUND');
    expect(document.querySelector('[role=banner]')).toBeNull();
    expect(document.body.textContent).not.toContain('PAGE');
  });

  it('keeps the panel frame, its top bar and the page for a known client', async () => {
    await draw(() => Promise.resolve({} as never));
    expect(document.querySelector('[role=banner]')?.textContent).toBe('TOP BAR');
    expect(document.querySelectorAll('[role=main], main')).toHaveLength(1);
    expect(document.body.textContent).toContain('PAGE');
    expect(document.body.textContent).not.toContain('NOT FOUND');
  });

  it('keeps the panel frame for a real failure, so the screen shows its retry state', async () => {
    await draw(() => Promise.reject(new ApiError(500, 'INTERNAL', 'Server error')));
    expect(document.querySelector('[role=banner]')).not.toBeNull();
    expect(document.body.textContent).toContain('PAGE');
  });
});
