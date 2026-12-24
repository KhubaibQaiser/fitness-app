// @vitest-environment jsdom
import { onlineManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { configureApiClient, type IntakeDraftSummary } from '@gymos/contracts';

const { push, askForNew } = vi.hoisted(() => ({ push: vi.fn(), askForNew: vi.fn() }));
vi.mock('../../../packages/app/src/features/intake-deck/intake-new-asked', () => ({
  askForNewIntake: askForNew,
}));
vi.mock('react-native', () => vi.importActual('react-native-web'));
vi.mock('react-native-svg', () => vi.importActual('@tamagui/react-native-svg'));
vi.mock('../../../packages/app/src/features/intake-deck/intake-drafts/intake-drafts-css', () => ({
  INTAKE_DRAFTS_STYLE_HREF: 'drafts',
  intakeDraftsCss: () => '',
}));
vi.mock('solito/navigation', () => ({
  useRouter: () => ({ push, replace: vi.fn(), back: vi.fn() }),
}));

const { TamaguiProvider } = await import('tamagui');
const { config } = await import('@gymos/ui/tamagui-config');
const { toast } = await import('@gymos/ui');
const { IntakeDraftsSheet } =
  await import('../../../packages/app/src/features/intake-deck/intake-drafts/intake-drafts-sheet');
const { useIntakeDraftsSheet } =
  await import('../../../packages/app/src/features/intake-deck/intake-drafts/use-intake-drafts-sheet');

const draftOf = (id: string, clientName: string | null, step: number): IntakeDraftSummary => ({
  id,
  clientName,
  step,
  updatedAt: new Date(Date.now() - 5 * 60_000).toISOString(),
  expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
});

let drafts: IntakeDraftSummary[];
let answer: (path: string) => number | Promise<number>;
let asked: string[];
let host: HTMLElement;
let root: Root;
let queryClient: QueryClient;
const warn = vi.spyOn(toast, 'warning').mockImplementation(() => '');
const said = vi.spyOn(toast, 'success').mockImplementation(() => '');
let clients: Record<string, string>;

const fakeFetch = async (url: string) => {
  const path = url.replace(/^https?:\/\/[^/]+/, '');
  asked.push(path);
  const status = await answer(path);
  if (status >= 400)
    return new Response(
      JSON.stringify({ status, code: status === 404 ? 'NOT_FOUND' : 'X', title: 'x' }),
      { status },
    );
  const client = clients[path.replace('/v1/clients/', '')];
  if (path.startsWith('/v1/clients/'))
    return client === undefined
      ? Response.json({ status: 404, code: 'NOT_FOUND', title: 'x' }, { status: 404 })
      : Response.json({ client: { id: path.split('/').at(-1), name: client, intake: null } });
  if (path === '/v1/intake-drafts') return Response.json({ items: drafts });
  return Response.json({ ...drafts.find((d) => path.endsWith(d.id)), data: {} });
};

const Page = () => {
  const m = useIntakeDraftsSheet();
  return (
    <>
      <button type="button" onClick={m.onNew}>
        New client
      </button>
      <IntakeDraftsSheet m={m} />
    </>
  );
};
const settle = () =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 100));
  });
const open = async () => {
  await act(async () => {
    root.render(
      <TamaguiProvider config={config} defaultTheme="light">
        <QueryClientProvider client={queryClient}>
          <Page />
        </QueryClientProvider>
      </TamaguiProvider>,
    );
    await Promise.resolve();
  });
};
const dialog = () => document.querySelector('[role="dialog"]');
const button = (words: string) =>
  [...document.querySelectorAll<HTMLElement>('button,[role="button"]')].find((b) =>
    b.textContent.includes(words),
  );
const press = async (words: string) => {
  const target = button(words);
  if (target === undefined) throw new Error(`no button "${words}"`);
  act(() => {
    target.focus();
    target.click();
  });
  await settle();
};
const went = () => push.mock.calls.map((call: unknown[]) => call[0]);
const closed = () => vi.waitFor(() => expect(dialog()).toBeNull());

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  drafts = [draftOf('d1', 'Sara Ahmed', 3), draftOf('d2', null, 1)];
  answer = () => 200;
  asked = [];
  clients = {};
  push.mockClear();
  askForNew.mockClear();
  said.mockClear();
  warn.mockClear();
  queryClient = new QueryClient({
    defaultOptions: { queries: { staleTime: 15_000, retry: false } },
  });
  vi.stubGlobal('fetch', vi.fn(fakeFetch));
  configureApiClient({ baseUrl: '', getAccessToken: () => null });
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  onlineManager.setOnline(true);
  host.remove();
  vi.unstubAllGlobals();
});

describe('the Continue row on Clients (design 5.19)', () => {
  it('lists the drafts in the server order, with focus on the first', async () => {
    await open();
    await settle();
    await press('New client');
    const rows = [...document.querySelectorAll('.dr')].map((r) => r.textContent);
    expect(rows).toEqual([
      'Sara AhmedStep 3 of 5 · saved 5\u00a0min agoContinue',
      'No name yetStep 1 of 5 · saved 5\u00a0min agoContinue',
    ]);
    await vi.waitFor(() => expect(document.activeElement?.textContent).toMatch(/^Sara Ahmed/));
    expect(push).not.toHaveBeenCalled();
  });

  it('opens an empty intake at once when there are no drafts', async () => {
    drafts = [];
    await open();
    await settle();
    await press('New client');
    expect(askForNew).toHaveBeenCalledTimes(1);
    expect(went()).toEqual(['/clients/new']);
    expect(dialog()).toBeNull();
  });

  it('continues a draft at its address', async () => {
    await open();
    await settle();
    await press('New client');
    await press('Sara Ahmed');
    expect(asked.at(-1)).toBe('/v1/intake-drafts/d1');
    expect(went()).toEqual(['/clients/new?draft=d1']);
    await closed();
  });

  it('starts a new intake from the sheet', async () => {
    await open();
    await settle();
    await press('New client');
    expect(askForNew).not.toHaveBeenCalled();
    await press('Start a new intake');
    expect(askForNew).toHaveBeenCalledTimes(1);
    expect(went()).toEqual(['/clients/new']);
  });

  it('a draft that is gone: stays on Clients, drops the row, says so and gives focus back (O446)', async () => {
    await open();
    await settle();
    await press('New client');
    answer = (path) => (path.endsWith('/d1') ? 404 : 200);
    drafts = drafts.slice(1);
    await press('Sara Ahmed');
    await closed();
    expect(push).not.toHaveBeenCalled();
    expect(warn.mock.calls[0]?.[0]).toEqual({
      title: 'This draft is no longer here.',
      detail: 'It was discarded, or it is more than 30 days old.',
    });
    expect(document.activeElement).toBe(button('New client'));
    await press('New client');
    expect(document.querySelectorAll('.dr')).toHaveLength(1);
  });

  it('opens the client a draft became in another tab, and says it was already added', async () => {
    await open();
    await settle();
    await press('New client');
    clients = { d1: 'Sara Ahmed' };
    answer = (path) => (path === '/v1/intake-drafts/d1' ? 404 : 200);
    drafts = drafts.slice(1);
    await press('Sara Ahmed');
    await closed();
    expect(went()).toEqual(['/clients/d1']);
    expect(said.mock.calls.map((c) => c[0])).toEqual(['Sara Ahmed was already added.']);
    expect(warn).not.toHaveBeenCalled();
  });

  it('leaves a draft whose client cannot be asked for to the intake', async () => {
    await open();
    await settle();
    await press('New client');
    answer = (path) =>
      path === '/v1/intake-drafts/d1' ? 404 : path === '/v1/clients/d1' ? 500 : 200;
    await press('Sara Ahmed');
    expect(went()).toEqual(['/clients/new?draft=d1']);
    expect(warn).not.toHaveBeenCalled();
  });

  it('offline, a row goes to the intake and the list says it did not load', async () => {
    await open();
    await settle();
    onlineManager.setOnline(false);
    const refuse = () => Promise.reject(new TypeError('Failed to fetch'));
    answer = refuse;
    await press('New client');
    await press('Sara Ahmed');
    expect(went()).toEqual(['/clients/new?draft=d1']);
    act(() => root.unmount());
    queryClient.clear();
    root = createRoot(host);
    await open();
    await settle();
    await press('New client');
    expect(dialog()?.textContent).toContain('The drafts did not load.');
  });

  it('leaves any other failure to the intake, which has its own Try again', async () => {
    await open();
    await settle();
    await press('New client');
    answer = (path) => (path.endsWith('/d1') ? 500 : 200);
    await press('Sara Ahmed');
    expect(went()).toEqual(['/clients/new?draft=d1']);
    expect(warn).not.toHaveBeenCalled();
  });

  it('goes nowhere when the sheet is closed while a draft is opening', async () => {
    await open();
    await settle();
    await press('New client');
    let release: (status: number) => void = () => undefined;
    answer = () =>
      new Promise((resolve) => {
        release = resolve;
      });
    await press('Sara Ahmed');
    expect(button('Sara Ahmed')?.textContent).toMatch(/Opening…$/);
    act(() => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', cancelable: true }));
    });
    release(200);
    await settle();
    expect(push).not.toHaveBeenCalled();
  });

  it('waits for the list when it is not here yet, then opens an empty intake if there are none', async () => {
    drafts = [];
    let release: (status: number) => void = () => undefined;
    answer = () =>
      new Promise((resolve) => {
        release = resolve;
      });
    await open();
    await press('New client');
    expect(dialog()?.textContent).toContain('Loading drafts…');
    expect(push).not.toHaveBeenCalled();
    release(200);
    await settle();
    expect(went()).toEqual(['/clients/new']);
  });

  it('does not open an empty intake over a draft saved a moment ago', async () => {
    const saved = drafts;
    drafts = [];
    await open();
    await settle();
    drafts = saved;
    let release: (status: number) => void = () => undefined;
    answer = () =>
      new Promise((resolve) => {
        release = resolve;
      });
    act(() => void queryClient.invalidateQueries());
    await settle();
    await press('New client');
    expect(dialog()?.textContent).toContain('Loading drafts…');
    release(200);
    await settle();
    expect(push).not.toHaveBeenCalled();
    expect(document.querySelectorAll('.dr')).toHaveLength(2);
  });

  it('says so when the drafts did not load, and tries again', async () => {
    answer = () => 500;
    await open();
    await settle();
    await press('New client');
    expect(dialog()?.textContent).toContain('The drafts did not load.');
    expect(push).not.toHaveBeenCalled();
    answer = () => 200;
    await press('Try again');
    expect(document.querySelectorAll('.dr')).toHaveLength(2);
    await vi.waitFor(() => expect(document.activeElement?.textContent).toMatch(/^Sara Ahmed/));
  });

  it('keeps focus in the sheet while Try again waits, and after it fails again', async () => {
    answer = () => 500;
    await open();
    await settle();
    await press('New client');
    let release: (status: number) => void = () => undefined;
    answer = () =>
      new Promise((resolve) => {
        release = resolve;
      });
    await press('Try again');
    expect(dialog()?.contains(document.activeElement)).toBe(true);
    release(500);
    await settle();
    expect(dialog()?.contains(document.activeElement)).toBe(true);
  });
});
