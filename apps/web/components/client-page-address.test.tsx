// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { GD_COMPACT_MIN_PX, GD_MS } from '@gymos/ui';
import { useRouteTestModel } from './use-route-test-model';

const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }));
vi.mock('../../../packages/app/src/features/shell/use-app-router', () => ({
  useAppRouter: () => router,
}));
vi.mock('../../../packages/app/src/features/shell/use-route-prefetch', () => ({
  useRoutePrefetch: () => undefined,
}));
vi.mock('react-native', async () => ({
  ...(await vi.importActual<object>('react-native-web')),
  useWindowDimensions: () => ({ width: GD_COMPACT_MIN_PX, height: 900 }),
}));
vi.mock('react-native-svg', () => vi.importActual('@tamagui/react-native-svg'));
vi.mock('../../../packages/app/src/features/client-page/use-client-page-note-sheet', () => ({
  useClientPageNoteSheet: () => ({ show: vi.fn(), showFromMenu: vi.fn(), close: vi.fn() }),
}));
vi.mock('../../../packages/app/src/features/client-birth-date/use-birth-date', () => ({
  useBirthDate: () => null,
}));
vi.mock('../../../packages/app/src/api', () => {
  const waiting = () => ({ data: undefined, isError: false, isPending: false, error: null });
  return {
    useClientDetail: waiting,
    useClientNotes: waiting,
    useClientProgress: waiting,
    useDownloadCredentialsPdf: waiting,
    useMe: waiting,
    usePublicConfig: waiting,
    useVitals: waiting,
  };
});

const { useClientPage } =
  await import('../../../packages/app/src/features/client-page/use-client-page');

let model: ReturnType<typeof useClientPage>;
const capture = (next: typeof model) => {
  model = next;
};
const Page = () => {
  const next = useClientPage('c1', 'overview');
  useRouteTestModel(next, capture);
  return null;
};

let root: Root;
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.useFakeTimers();
  window.matchMedia = (media: string) =>
    Object.assign(new EventTarget(), {
      media,
      matches: false,
      onchange: null,
      addListener: () => undefined,
      removeListener: () => undefined,
    });
  window.history.pushState(null, '', '/clients/c1?show=new&q=adn');
  root = createRoot(document.createElement('div'));
  act(() => root.render(<Page />));
});
afterEach(() => {
  act(() => root.unmount());
  router.push.mockClear();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('closes to the list with the filters and the search still in the address', () => {
  act(() => model.onBack());
  act(() => {
    vi.advanceTimersByTime(GD_MS.move);
  });
  expect(router.push).toHaveBeenCalledExactlyOnceWith('/clients?show=new&q=adn');
});

it('changes the section with the filters and the search still in the address', () => {
  const steps = window.history.length;
  act(() => model.onSection('progress'));
  expect(`${window.location.pathname}${window.location.search}`).toBe(
    '/clients/c1/progress?show=new&q=adn',
  );
  expect(window.history.length).toBe(steps);
});
