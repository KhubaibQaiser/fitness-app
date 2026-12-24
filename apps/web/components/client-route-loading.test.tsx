// @vitest-environment jsdom
import { act, use, type ComponentType, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import type * as UiKit from '@gymos/ui';

// The web build aliases react-native to react-native-web and react-native-svg to Tamagui's (next.config.mjs).
vi.mock('react-native', () => vi.importActual('react-native-web'));
vi.mock('react-native-svg', () => vi.importActual('@tamagui/react-native-svg'));

/**
 * ADR-0028 W4 (owner, 2026-12-16): the seven client routes that read `use(params)` have a `loading.tsx`, the boundary
 * Cache Components needs. Their fallback is the static shell, where the client id is not known, so each draws its
 * screen's skeleton (the check-in routes: the veiled sky) without the id and without reading the route. A null
 * fallback painted an empty panel and a white page in place of the skeleton and the sky.
 */

// The static shell has no params and no URL: a read here suspends the prerender, as Next's `useParams` does. Only a
// task screen's client line reads them, in its own Suspense (`AppScreen`); `usePathname` stays off limits.
const unknown = new Promise<never>(() => undefined);
vi.mock('solito/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  usePathname: () => {
    throw new Error('a loading.tsx read the URL');
  },
  useParams: () => use(unknown),
}));
vi.mock('solito/link', () => ({ Link: ({ children }: { children: ReactNode }) => children }));

type Loading = () => Promise<{ default: ComponentType }>;
const LOADINGS: [string, Loading, string][] = [
  [
    'dietary',
    () => import('../app/(coach)/(panel)/clients/[clientId]/dietary/loading'),
    'Loading dietary profile',
  ],
  [
    'plan/classic',
    () => import('../app/(coach)/(panel)/clients/[clientId]/plan/classic/loading'),
    'Loading meal plan',
  ],
  [
    'goal/new',
    () => import('../app/(coach)/(panel)/clients/[clientId]/goal/new/loading'),
    'Set goal',
  ],
  [
    'vitals/new',
    () => import('../app/(coach)/(panel)/clients/[clientId]/vitals/new/loading'),
    'Loading vitals',
  ],
  ['plan', () => import('../app/(coach)/(viewport)/clients/[clientId]/plan/loading'), 'gd-pl'],
  [
    'check-in',
    () => import('../app/(coach)/(viewport)/clients/[clientId]/check-in/loading'),
    'gd-checkin',
  ],
  [
    'check-ins/[checkInId]',
    () => import('../app/(coach)/(viewport)/clients/[clientId]/check-ins/[checkInId]/loading'),
    'gd-checkin',
  ],
];

let ui: typeof UiKit;
beforeAll(async () => {
  ui = await import('@gymos/ui');
}, 60_000);

describe("the client routes' loading.tsx", () => {
  it.each(LOADINGS)(
    '%s draws its screen without the client id',
    async (_route, load, mark) => {
      const { default: Fallback } = await load();
      const html = renderToString(
        <ui.TamaguiProvider config={ui.tamaguiConfig} defaultTheme="light">
          <Fallback />
        </ui.TamaguiProvider>,
      );
      expect(html).toContain(mark);
      // The line's own Suspense holds nothing, not an error or a client from a guess.
      expect(html).not.toContain('Severe allergy');
    },
    60_000,
  );
});

// The Plan's fallback keeps the screen's boxes (PR 440): the busy "Meal plan" region, the strip row, then `.pg`
// holding the head and the meals skeletons; none of it rises, so the entrance plays once, on the loaded plan.
describe('the plan loading.tsx structure', () => {
  it('draws the busy region, the strip and the .pg grid with both skeleton blocks, without a rise', async () => {
    const { default: Fallback } =
      await import('../app/(coach)/(viewport)/clients/[clientId]/plan/loading');
    const html = renderToString(
      <ui.TamaguiProvider config={ui.tamaguiConfig} defaultTheme="light">
        <Fallback />
      </ui.TamaguiProvider>,
    );
    expect(html).toMatch(/role="article"[^>]*aria-label="Meal plan"[^>]*aria-busy="true"/);
    expect(html).toMatch(/class="[^"]*\bstrip\b[^"]*"/);
    expect(html).toMatch(/class="[^"]*\bpg\b[^"]*"[^>]*><div[^>]*class="[^"]*\bskel\b[^"]*\bhd\b/);
    expect(html).toMatch(/class="[^"]*\bskel\b[^"]*\br-main\b/);
    expect(html).not.toMatch(/class="[^"]*\brise\b/);
  }, 60_000);
});

// The saved check-in: the sky alone on a hard load (the server, the prerender and hydration), the finished
// check-in's skeleton too on a client navigation's first commit (owner D2, 2026-12-16).
describe('the saved check-in loading.tsx', () => {
  const load = () =>
    import('../app/(coach)/(viewport)/clients/[clientId]/check-ins/[checkInId]/loading');
  const provide = (node: ReactNode) => (
    <ui.TamaguiProvider config={ui.tamaguiConfig} defaultTheme="light">
      {node}
    </ui.TamaguiProvider>
  );

  it('draws the sky alone in the server render, as a hard load does', async () => {
    const { default: Fallback } = await load();
    const html = renderToString(provide(<Fallback />));
    expect(html).toContain('gd-checkin');
    expect(html).not.toMatch(/class="[^"]*\bvd\b/);
  }, 60_000);

  it('draws the finished check-in skeleton in the browser, as a client navigation does', async () => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    const { default: Fallback } = await load();
    const host = document.createElement('div');
    document.body.append(host);
    const root = createRoot(host);
    await act(async () => {
      root.render(provide(<Fallback />));
      await Promise.resolve();
    });
    expect(host.querySelector('.gd-checkin .vd.sk')).not.toBeNull();
    expect(ui.gdFormWebCss()).toContain('.gd-check{stroke-dasharray');
    expect(host.querySelector('.gd-check')).toBeNull();
    act(() => root.unmount());
    host.remove();
  }, 60_000);
});
