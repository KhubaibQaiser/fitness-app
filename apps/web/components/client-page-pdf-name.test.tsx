// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import fixture from '../e2e/fixtures/client-with-plan.json' with { type: 'json' };
import { useRouteTestModel } from './use-route-test-model';

const saved = vi.hoisted(() => vi.fn<(file: Blob, name: string) => void>());
vi.mock('@gymos/platform', async (original) => ({
  ...(await original<object>()),
  downloadBlob: saved,
}));
vi.mock('react-native', () => vi.importActual('react-native-web'));
vi.mock('react-native-svg', () => vi.importActual('@tamagui/react-native-svg'));
vi.mock('solito/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  usePathname: () => '/clients/c1',
  useSearchParams: () => new URLSearchParams(),
}));

const { useClientPage } =
  await import('../../../packages/app/src/features/client-page/use-client-page');
const { AppProviders } = await import('../../../packages/app/src/provider');

const fixtureDetail = fixture['/v1/clients/01a2a408-fb28-709e-a4cb-e02dca5c0557'];
const answers: Readonly<Record<string, unknown>> = Object.fromEntries(
  Object.entries(fixture).map(([path, body]) => [
    path.replace('01a2a408-fb28-709e-a4cb-e02dca5c0557', 'c1'),
    body,
  ]),
);

let page: ReturnType<typeof useClientPage>;
const capturePage = (next: typeof page) => {
  page = next;
};
const Probe = () => {
  useRouteTestModel(useClientPage('c1', 'overview'), capturePage);
  return null;
};

let root: Root;
let name = '';

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  window.matchMedia = (media: string) =>
    Object.assign(new EventTarget(), {
      media,
      matches: false,
      onchange: null,
      addListener: () => undefined,
      removeListener: () => undefined,
    });
  vi.stubGlobal('fetch', (url: string) => {
    const path = new URL(url, 'http://x').pathname;
    if (path.endsWith('.pdf')) return Promise.resolve(new Response('%PDF'));
    const detail = { ...fixtureDetail, client: { ...fixtureDetail.client, name } };
    return Promise.resolve(
      Response.json(path === '/v1/clients/c1' ? detail : (answers[path] ?? { items: [] })),
    );
  });
  root = createRoot(document.createElement('div'));
});
afterEach(() => {
  act(() => root.unmount());
  saved.mockClear();
});

const download = async () => {
  act(() =>
    root.render(
      <AppProviders openPlace={() => undefined}>
        <Probe />
      </AppProviders>,
    ),
  );
  await act(() => vi.waitFor(() => expect(page.data?.client.name).toBe(name)));
  act(() => page.onItem({ id: 'pdf', label: 'Intake PDF', icon: 'dl' }));
  await act(() => vi.waitFor(() => expect(saved).toHaveBeenCalled()));
  return saved.mock.calls[0]?.[1];
};

describe('the intake PDF file name', () => {
  it('uses the client name', async () => {
    name = 'Demo Client';
    expect(await download()).toBe('client-demo-client-credentials.pdf');
  });

  it('says credentials once for a name with no Latin letter or digit', async () => {
    name = 'ثمینہ';
    expect(await download()).toBe('client-credentials.pdf');
  });
});
