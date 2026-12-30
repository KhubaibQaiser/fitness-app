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
  await import('../../../packages/app/src/features/client-page/components/client-page-notes/components/client-page-note-sheet');
const { keptNotes } =
  await import('../../../packages/app/src/features/client-page/client-page-note-kept');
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

const presence = await import('../../../packages/app/src/features/shell/session-presence');

const host = document.createElement('div');
let root: ReturnType<typeof createRoot>;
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
  Reflect.set(Range.prototype, 'getClientRects', () => []);
  Reflect.set(Range.prototype, 'getBoundingClientRect', () => new DOMRect());
  root = createRoot(host);
  document.cookie = 'gymos_hint=9999999999.9999999999';
  presence.setSessionPresence(true);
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
  const LINE = "The server didn't answer. The note may be saved.";

  it.each([
    ['one paragraph', '<p>Slept well</p>'],
    ['lines and a list', '<p>Slept  well &amp; ate </p><p></p><ul><li>Walked</li></ul>'],
  ])(
    'keeps the line of a kept note with %s as it opens',
    { timeout: 20_000 },
    async (_what, html) => {
      draw();
      await settle();
      keptNotes.keep({ coachId: 'coach-1', place: '/clients/c1' }, [
        {
          entry: 'e1',
          html,
          writtenAt: '2026-12-25T10:00:00.000Z',
          key: 'k1',
          sentAs: new Map(),
          unsure: LINE,
        },
      ]);
      act(() => sheet.show());
      await vi.waitFor(() => expect(document.querySelector('[contenteditable]')).not.toBeNull(), {
        timeout: 10_000,
      });
      await settle();
      expect(sheet.first).toBe(html);
      expect(sheet.error).toBe(LINE);
      act(() => sheet.close());
    },
  );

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
