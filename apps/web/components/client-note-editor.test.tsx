// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, Component, StrictMode, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('react-native', () => vi.importActual('react-native-web'));
vi.mock('react-native-svg', () => vi.importActual('@tamagui/react-native-svg'));

const { useClientPageNoteSheet } =
  await import('../../../packages/app/src/features/client-page/use-client-page-note-sheet');
const { ClientPageNoteSheet } =
  await import('../../../packages/app/src/features/client-page/client-page-note-sheet');
const { TamaguiProvider } = await import('tamagui');
const { config } = await import('@gymos/ui/tamagui-config');

let sheet: ReturnType<typeof useClientPageNoteSheet>;
let crash: unknown;

class Boundary extends Component<{ children: ReactNode }, { isBroken: boolean }> {
  override state = { isBroken: false };
  static getDerivedStateFromError() {
    return { isBroken: true };
  }
  override componentDidCatch(error: unknown) {
    crash = error;
  }
  override render() {
    return this.state.isBroken ? null : this.props.children;
  }
}

const Page = () => {
  sheet = useClientPageNoteSheet('c1', () => undefined);
  return <ClientPageNoteSheet s={sheet} name="Adnan" />;
};

const host = document.createElement('div');
const root = createRoot(host);
const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const draw = () =>
  act(() =>
    root.render(
      <StrictMode>
        <TamaguiProvider config={config} defaultTheme="light">
          <QueryClientProvider client={client}>
            <Boundary>
              <Page />
            </Boundary>
          </QueryClientProvider>
        </TamaguiProvider>
      </StrictMode>,
    ),
  );
const settle = () => act(() => new Promise((resolve) => setTimeout(resolve, 100)));

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  crash = undefined;
  document.body.append(host);
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
  }));
  vi.stubGlobal('fetch', () => Promise.resolve(new Response('{"userId":"coach-1"}')));
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});

describe('the note editor itself', () => {
  it('opens with no error', { timeout: 20_000 }, async () => {
    draw();
    await settle();
    act(() => sheet.show());
    await vi.waitFor(() => expect(document.querySelector('[contenteditable]')).not.toBeNull(), {
      timeout: 10_000,
    });
    await settle();
    expect(crash).toBeUndefined();
    expect(document.querySelector('[contenteditable]')).not.toBeNull();
  });
});
