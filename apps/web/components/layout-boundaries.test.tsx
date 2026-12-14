// @vitest-environment jsdom
import { readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { Suspense, use, type ComponentType, type ReactNode } from 'react';
import { renderToString } from 'react-dom/server';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import type * as UiKit from '@gymos/ui';
import type * as AppShellModule from '../../../packages/app/src/features/shell/app-shell';

// The web build aliases react-native to react-native-web and react-native-svg to Tamagui's (next.config.mjs).
vi.mock('react-native', () => vi.importActual('react-native-web'));
vi.mock('react-native-svg', () => vi.importActual('@tamagui/react-native-svg'));

/**
 * ADR-0028 W4-shell v2 (O362): no Suspense boundary around a layout's children, whether the layout writes it or a
 * frame it renders does. Each coach layout is drawn, as Next draws it, around a page that suspends, under one
 * boundary of the test's own: that boundary's fallback must be what shows. A boundary inside the layout would
 * catch the page first, start the stream and turn the 404 into HTTP 200 (O365).
 *
 * One exception, by name: the `(panel)` frame's F4 `RouteTransition`, which reads the URL for its view transition.
 * It never suspends with the W4 flags off, and the `transitionTypes` follow-up PR removes it before PR C (owner,
 * 2026-12-14). When that lands, its case here fails until it moves to the plain list.
 */

vi.mock('solito/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  usePathname: () => '/settings/meal-planner',
  useParams: () => ({}),
}));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => '/clients',
}));
vi.mock('solito/link', () => ({ Link: ({ children }: { children: ReactNode }) => children }));
vi.mock('../../../packages/app/src/api', () => ({
  useMe: () => ({ data: { userId: 'coach-a', name: 'Coach' }, isSuccess: true }),
  usePulse: () => ({ isError: false, data: { pulse: { unreadCount: 0 } } }),
  useRoster: () => ({ data: undefined, isPending: false, isError: false }),
  useClientDetail: () => ({ data: undefined, isError: false, refetch: vi.fn() }),
}));
vi.mock('../../../packages/app/src/features/shell/gesture-root', () => ({
  GestureRoot: ({ children }: { children: unknown }) => children,
}));
// The screens the layouts draw beside their pages have their own tests; here only the boundary around the page counts.
const none = () => null;
vi.mock('@gymos/app/features/today-deck/today-deck-screen', () => ({ TodayDeckScreen: none }));
vi.mock('@gymos/app/features/handoff/handoff-gate', () => ({
  HandoffGate: ({ children }: { children: ReactNode }) => children,
}));
vi.mock('@gymos/app/features/inbox/inbox-screen', () => ({ InboxScreen: none }));
vi.mock('@gymos/app/features/account/account-screen', () => ({ AccountScreen: none }));
vi.mock('@gymos/app/features/tools-deck/tools-screen', () => ({ ToolsScreen: none }));
vi.mock('@gymos/app/features/clients/clients-deck', () => ({ ClientsDeck: none }));

type Layout = ComponentType<{ children: ReactNode }>;
const LAYOUTS: Record<string, () => Promise<{ default: Layout }>> = {
  '(coach)/layout.tsx': () => import('../app/(coach)/layout'),
  '(coach)/(viewport)/layout.tsx': () => import('../app/(coach)/(viewport)/layout'),
  '(coach)/(panel)/layout.tsx': () => import('../app/(coach)/(panel)/layout'),
  '(coach)/(viewport)/(today)/layout.tsx': () => import('../app/(coach)/(viewport)/(today)/layout'),
  '(coach)/(viewport)/notifications/layout.tsx': () =>
    import('../app/(coach)/(viewport)/notifications/layout'),
  '(coach)/(viewport)/clients/layout.tsx': () => import('../app/(coach)/(viewport)/clients/layout'),
  '(coach)/(viewport)/tools/(deck)/layout.tsx': () =>
    import('../app/(coach)/(viewport)/tools/(deck)/layout'),
  '(coach)/(viewport)/settings/(account)/layout.tsx': () =>
    import('../app/(coach)/(viewport)/settings/(account)/layout'),
};

// The one allowed boundary, by layout and by the component that draws it. Remove it with the follow-up PR.
const ALLOWED: Record<string, string> = { '(coach)/(panel)/layout.tsx': 'RouteTransition' };

const never = new Promise<never>(() => undefined);
const SuspendingPage = () => use(never);

let ui: typeof UiKit;
let shell: typeof AppShellModule;
beforeAll(async () => {
  ui = await import('@gymos/ui');
  shell = await import('../../../packages/app/src/features/shell/app-shell');
}, 60_000);

const OUTER = '<i data-outer-fallback=""></i>';
const draw = (Layout: Layout, wrap: (node: ReactNode) => ReactNode) =>
  renderToString(
    <ui.TamaguiProvider config={ui.tamaguiConfig} defaultTheme="light">
      <Suspense fallback={<i data-outer-fallback="" />}>
        {wrap(
          <Layout>
            <SuspendingPage />
          </Layout>,
        )}
      </Suspense>
    </ui.TamaguiProvider>,
  );

describe('no coach layout puts a boundary around its children (O362)', () => {
  it('lists every coach layout file', () => {
    // Vitest runs from the package folder (apps/web), here and under turbo.
    const app = join(process.cwd(), 'app');
    const found: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) walk(path);
        else if (name === 'layout.tsx') found.push(relative(app, path));
      }
    };
    walk(join(app, '(coach)'));
    expect(found.sort()).toEqual(Object.keys(LAYOUTS).sort());
  });

  it.each(Object.keys(LAYOUTS).filter((name) => !(name in ALLOWED)))(
    '%s: a page that suspends reaches the boundary above the layout',
    async (name) => {
      const { default: Layout } = await (LAYOUTS[name] as () => Promise<{ default: Layout }>)();
      // A group layout sits under the coach shell in the app; the panel frame needs its palette.
      const html = draw(Layout, (node) =>
        name === '(coach)/layout.tsx' ? node : <shell.AppShell>{node}</shell.AppShell>,
      );
      expect(html).toContain(OUTER);
    },
  );

  it.each(Object.entries(ALLOWED))(
    '%s: only %s catches the page (the known exception, until the transitionTypes follow-up)',
    async (name) => {
      const { default: Layout } = await (LAYOUTS[name] as () => Promise<{ default: Layout }>)();
      const html = draw(Layout, (node) => <shell.AppShell>{node}</shell.AppShell>);
      expect(html).not.toContain(OUTER);
      // RouteTransition's fallback is the empty panel main; nothing else in the frame may catch the page.
      expect(html).toMatch(/id="main"[^>]*><\/div>/);
    },
  );
});
