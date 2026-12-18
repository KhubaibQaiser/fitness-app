// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, type ComponentType, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { api, ApiError } from '@gymos/contracts';
import type * as UiKit from '@gymos/ui';
import type * as GroupLayoutModule from '../app/(coach)/(panel)/layout';

/**
 * ADR-0028 O365 (owner, 2026-12-15): the panel's one `PanelFrame` is drawn by the `(panel)` group layout, and each
 * of a client's four panel pages (the plan screen moved to the viewport frame, PR 440; the classic editor stays) gates its screen inside it (W4: the page reads `params` under its `loading.tsx`;
 * a layout's read has no boundary). An unknown client draws the coach 404 inside the frame's one `main`, under the
 * top bar; a known client or a real failure keeps the screen there.
 */

// The web build aliases react-native to react-native-web and react-native-svg to Tamagui's (next.config.mjs).
vi.mock('react-native', () => vi.importActual('react-native-web'));
vi.mock('react-native-svg', () => vi.importActual('@tamagui/react-native-svg'));
vi.mock('@gymos/app/features/not-found/not-found-deck-screen', () => ({
  // As the real screen: it draws its own `main` only when signed out, so a regression to a second landmark inside
  // the panel fails the one-main assertions. Its placement shows as an attribute.
  NotFoundDeckScreen: ({ signedIn, placement }: { signedIn: boolean; placement?: string }) =>
    signedIn ? (
      <p data-placement={placement ?? 'window'}>NOT FOUND</p>
    ) : (
      <main data-placement={placement ?? 'window'}>NOT FOUND</main>
    ),
}));
// The real frame draws the top bar and, in `RouteTransition`, the one `main`; the page inside it draws none.
vi.mock('@gymos/app/features/shell/panel-frame', () => ({
  PanelFrame: ({ children }: { children: ReactNode }) => (
    <section>
      <header role="banner">TOP BAR</header>
      <main>{children}</main>
    </section>
  ),
}));

// The screens have their own tests; here only what the page draws around them counts.
const screen = () => <p>PAGE</p>;
vi.mock('@gymos/app/features/dietary', () => ({ DietaryScreen: screen }));
vi.mock('@gymos/app/features/plan', () => ({ PlanScreen: screen }));
vi.mock('@gymos/app/features/goal-form', () => ({ GoalFormScreen: screen }));
vi.mock('@gymos/app/features/vitals-entry', () => ({ VitalsEntryScreen: screen }));

type ClientPage = ComponentType<{ params: Promise<{ clientId: string }> }>;
const PAGES: Record<string, () => Promise<{ default: ClientPage }>> = {
  dietary: () => import('../app/(coach)/(panel)/clients/[clientId]/dietary/page'),
  'plan/classic': () => import('../app/(coach)/(panel)/clients/[clientId]/plan/classic/page'),
  'goal/new': () => import('../app/(coach)/(panel)/clients/[clientId]/goal/new/page'),
  'vitals/new': () => import('../app/(coach)/(panel)/clients/[clientId]/vitals/new/page'),
};
const ROUTES = Object.keys(PAGES);

let ui: typeof UiKit;
let group: typeof GroupLayoutModule;
let root: Root | undefined;
beforeAll(async () => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  ui = await import('@gymos/ui');
  group = await import('../app/(coach)/(panel)/layout');
}, 60_000);
afterEach(() => {
  act(() => root?.unmount());
  root = undefined;
  document.body.innerHTML = '';
  vi.restoreAllMocks();
});

const settled = <T,>(value: T) =>
  Object.assign(Promise.resolve(value), { status: 'fulfilled' as const, value });

const draw = async (route: string, answer: () => Promise<never>) => {
  const { default: Client } = await (PAGES[route] as () => Promise<{ default: ClientPage }>)();
  vi.spyOn(api.clients, 'detail').mockImplementation(answer);
  const queries = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  const r = root;
  const Group = group.default;
  act(() => {
    r.render(
      <ui.TamaguiProvider config={ui.tamaguiConfig} defaultTheme="light">
        <QueryClientProvider client={queries}>
          <Group>
            <Client params={settled({ clientId: 'c1' })} />
          </Group>
        </QueryClientProvider>
      </ui.TamaguiProvider>,
    );
  });
  await act(async () => {
    await new Promise((done) => setTimeout(done, 20));
  });
};

const mains = () => document.querySelectorAll('[role=main], main');

describe("a client's panel routes", () => {
  it.each(ROUTES)(
    '%s: draws the 404 inside the frame: one main, under the top bar, not the screen',
    async (route) => {
      await draw(route, () => Promise.reject(new ApiError(404, 'NOT_FOUND', 'Not found')));
      expect(mains()).toHaveLength(1);
      expect(mains()[0]?.textContent).toBe('NOT FOUND');
      expect(document.querySelector('[role=banner]')?.textContent).toBe('TOP BAR');
      expect(document.body.textContent).not.toContain('PAGE');
      // The panel's `main` already clears the sidebar, top bar and dock: the screen is placed for it.
      expect(document.querySelector('[data-placement]')?.getAttribute('data-placement')).toBe(
        'panel',
      );
    },
  );

  it.each(ROUTES)(
    '%s: keeps the frame, its top bar and the screen for a known client',
    async (route) => {
      await draw(route, () => Promise.resolve({} as never));
      expect(mains()).toHaveLength(1);
      expect(mains()[0]?.textContent).toBe('PAGE');
      expect(document.querySelector('[role=banner]')).not.toBeNull();
    },
  );

  it.each(ROUTES)(
    '%s: keeps the screen for a real failure, so it shows its retry state',
    async (route) => {
      await draw(route, () => Promise.reject(new ApiError(500, 'INTERNAL', 'Server error')));
      expect(mains()).toHaveLength(1);
      expect(mains()[0]?.textContent).toBe('PAGE');
    },
  );
});
