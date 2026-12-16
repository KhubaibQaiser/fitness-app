// @vitest-environment jsdom
import { type ComponentType, type ReactNode } from 'react';
import { renderToString } from 'react-dom/server';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import type * as UiKit from '@gymos/ui';

// The web build aliases react-native to react-native-web and react-native-svg to Tamagui's (next.config.mjs).
vi.mock('react-native', () => vi.importActual('react-native-web'));
vi.mock('react-native-svg', () => vi.importActual('@tamagui/react-native-svg'));

/**
 * ADR-0028 W4 (owner, 2026-12-16): the six client routes that read `use(params)` have a `loading.tsx`, the boundary
 * Cache Components needs. Their fallback is the static shell, where the client id is not known, so each draws its
 * screen's skeleton (the check-in routes: the veiled sky) without the id and without reading the route. A null
 * fallback painted an empty panel and a white page in place of the skeleton and the sky.
 */

// The static shell has no params and no URL: a read here would suspend the prerender.
vi.mock('solito/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  usePathname: () => {
    throw new Error('a loading.tsx read the URL');
  },
  useParams: () => {
    throw new Error('a loading.tsx read the params');
  },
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
    'plan',
    () => import('../app/(coach)/(panel)/clients/[clientId]/plan/loading'),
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
  [
    'check-in',
    () => import('../app/(coach)/(viewport)/clients/[clientId]/check-in/loading'),
    'gd-check',
  ],
  [
    'check-ins/[checkInId]',
    () => import('../app/(coach)/(viewport)/clients/[clientId]/check-ins/[checkInId]/loading'),
    'gd-check',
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
    },
    60_000,
  );
});
