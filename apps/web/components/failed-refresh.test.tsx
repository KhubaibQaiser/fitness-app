// @vitest-environment jsdom
import {
  focusManager,
  onlineManager,
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query';
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import fixture from '../e2e/fixtures/client-with-plan.json' with { type: 'json' };

const fixtureClient = '01a2a408-fb28-709e-a4cb-e02dca5c0557';
const route = vi.hoisted(() => ({ path: '/' }));
vi.mock('react-native', async () => ({
  ...(await vi.importActual<object>('react-native-web')),
  useWindowDimensions: () => ({ width: 390, height: 844, scale: 1, fontScale: 1 }),
}));
vi.mock('react-native-svg', () => vi.importActual('@tamagui/react-native-svg'));
vi.mock('react-native-ui-datepicker', () => ({
  default: () => null,
  useDefaultStyles: () => ({}),
}));
vi.mock('../../../packages/app/src/features/client-page/client-page-notes', () => ({
  ClientPageNotes: () => null,
}));
vi.mock('../../../packages/app/src/features/client-page/client-page-note-sheet', () => ({
  ClientPageNoteSheet: () => null,
}));
vi.mock('solito/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  usePathname: () => route.path,
  useSearchParams: () => new URLSearchParams(),
}));

type Loaded = {
  checkIn: ReactNode;
  vitals: ReactNode;
  tools: ReactNode;
  client: ReactNode;
};
let screens: Loaded;
let wrap: (children: ReactNode) => ReactNode;
let isHeld: () => boolean;
let root: Root;
let queryClient: QueryClient;
let fails: { path: string; status: number | 'lost' } | null = null;
let asked: string[] = [];

const answers: Readonly<Record<string, unknown>> = Object.fromEntries(
  Object.entries(fixture).map(([path, body]) => [path.replace(fixtureClient, 'c1'), body]),
);

const answer = (url: string) => {
  const path = new URL(url, 'http://x').pathname;
  asked.push(path);
  if (fails?.path !== path) return Response.json(answers[path] ?? { items: [] });
  if (fails.status === 'lost') throw new TypeError('Failed to fetch');
  return Response.json(
    { type: 'about:blank', status: fails.status, code: 'X', title: 'x' },
    { status: fails.status },
  );
};

beforeAll(async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe = () => undefined;
      unobserve = () => undefined;
      disconnect = () => undefined;
    },
  );
  Element.prototype.getAnimations = () => [];
  Element.prototype.scrollTo = () => undefined;
  Element.prototype.animate = () =>
    Object.assign(new EventTarget(), {
      cancel: () => undefined,
      finished: Promise.resolve(),
    }) as never;
  window.matchMedia = (media: string) =>
    Object.assign(new EventTarget(), {
      media,
      matches: false,
      onchange: null,
      addListener: () => undefined,
      removeListener: () => undefined,
    });
  const { TamaguiProvider, tamaguiConfig } = await import('@gymos/ui');
  const { CheckInScreen } =
    await import('../../../packages/app/src/features/check-in-deck/check-in-screen');
  const { VitalsForm } = await import('../../../packages/app/src/features/vitals-form/vitals-form');
  const { ToolsScreen } =
    await import('../../../packages/app/src/features/tools-deck/tools-screen');
  const { ClientPageScreen } =
    await import('../../../packages/app/src/features/client-page/client-page-screen');
  const { gdDockHeld } = await import('../../../packages/app/src/glass-deck/gd-dock-hold');
  screens = {
    checkIn: <CheckInScreen clientId="c1" />,
    vitals: <VitalsForm clientId="c1" direct />,
    tools: <ToolsScreen />,
    client: (
      <ClientPageScreen clientId="c1" section="overview" gone={false} onGone={() => undefined} />
    ),
  };
  wrap = (children) => (
    <QueryClientProvider client={queryClient}>
      <TamaguiProvider config={tamaguiConfig} defaultTheme="light">
        {children}
      </TamaguiProvider>
    </QueryClientProvider>
  );
  isHeld = () => gdDockHeld(() => undefined);
}, 60_000);

beforeEach(() => {
  fails = null;
  asked = [];
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  vi.stubGlobal('fetch', (url: string) => Promise.resolve().then(() => answer(url)));
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
});
afterEach(() => {
  act(() => root.unmount());
  focusManager.setFocused(undefined);
  onlineManager.setOnline(true);
  vi.restoreAllMocks();
});

const settle = () => act(() => new Promise((resolve) => setTimeout(resolve, 30)));
const shows = (words: string) =>
  act(() => vi.waitFor(() => expect(document.body.textContent).toContain(words)));
const text = () => document.body.textContent;
const draw = (name: keyof Loaded, path: string) => {
  route.path = path;
  window.history.replaceState(null, '', path);
  const host = document.createElement('div');
  document.body.replaceChildren(host);
  root = createRoot(host);
  act(() => root.render(wrap(screens[name])));
};
const field = (id: string) => document.getElementById(id) as HTMLInputElement | null;
const type = (id: string, value: string) =>
  act(() => {
    const el = field(id);
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(el, value);
    el?.dispatchEvent(new Event('input', { bubbles: true }));
  });
const asksBeforeUnload = () => {
  const leaving = new Event('beforeunload', { cancelable: true });
  window.dispatchEvent(leaving);
  return leaving.defaultPrevented;
};

const byFocus = () => {
  focusManager.setFocused(false);
  focusManager.setFocused(true);
};
const byReconnect = () => {
  onlineManager.setOnline(false);
  onlineManager.setOnline(true);
};
const byInvalidation = () => void queryClient.invalidateQueries();
const refresh = async (path: string, status: number | 'lost', how: () => void = byInvalidation) => {
  fails = { path, status };
  asked = [];
  act(how);
  await act(() => vi.waitFor(() => expect(asked).toContain(path)));
  await settle();
};

const ME = '/v1/me';
const CONFIG = '/v1/config/public';
const DETAIL = '/v1/clients/c1';
const LIST = '/v1/clients/c1/check-ins';
const VITALS = '/v1/clients/c1/vitals';
const PROGRESS = '/v1/clients/c1/progress';

describe('a half-filled check-in', () => {
  const NOTE = 'Could not load this check-in';
  beforeEach(async () => {
    draw('checkIn', '/clients/c1/check-in');
    await act(() => vi.waitFor(() => expect(document.querySelector('.deck.rise')).not.toBeNull()));
    type('check-in-weight', '78.4');
    expect(asksBeforeUnload()).toBe(true);
  });

  it.each([
    ['focus', DETAIL, 500, byFocus],
    ['reconnect', LIST, 'lost', byReconnect],
    ['invalidation', ME, 500, byInvalidation],
    ['invalidation', CONFIG, 503, byInvalidation],
  ] as const)(
    'stays, with its guard, when a refresh on %s fails for %s',
    async (_on, path, status, how) => {
      await refresh(path, status, how);
      expect(text()).not.toContain(NOTE);
      expect(field('check-in-weight')?.value).toBe('78.4');
      expect(asksBeforeUnload()).toBe(true);
      let held = false;
      act(() => {
        held = isHeld();
      });
      expect(held).toBe(true);
    },
  );

  it.each([401, 403, 404])('gives way to the note when the refresh answers %i', async (status) => {
    await refresh(DETAIL, status);
    expect(text()).toContain(NOTE);
    expect(field('check-in-weight')).toBeNull();
  });

  it('stays hidden when the server breaks after it refused, and comes back once it answers', async () => {
    await refresh(DETAIL, 403);
    await refresh(DETAIL, 500);
    expect(text()).toContain(NOTE);
    expect(field('check-in-weight')).toBeNull();
    fails = null;
    act(byInvalidation);
    await act(() => vi.waitFor(() => expect(field('check-in-weight')?.value).toBe('78.4')));
    await refresh(DETAIL, 500);
    expect(field('check-in-weight')?.value).toBe('78.4');
  });
});

describe('a half-filled vitals form', () => {
  const NOTE = 'Could not load';
  beforeEach(async () => {
    draw('vitals', '/clients/c1/vitals/new');
    await act(() => vi.waitFor(() => expect(field('vitals-weight')).not.toBeNull()));
    type('vitals-weight', '78.4');
  });

  it.each([
    ['invalidation', ME, 500, byInvalidation],
    ['invalidation', CONFIG, 'lost', byInvalidation],
    ['focus', DETAIL, 500, byFocus],
    ['reconnect', VITALS, 500, byReconnect],
  ] as const)(
    'stays, with its guard, when a refresh on %s fails for %s',
    async (_on, path, status, how) => {
      await refresh(path, status, how);
      expect(text()).not.toContain(NOTE);
      expect(field('vitals-weight')?.value).toBe('78.4');
      expect(asksBeforeUnload()).toBe(true);
    },
  );

  it.each([
    [ME, 403],
    [DETAIL, 403],
    [VITALS, 404],
  ])('gives way to the note when %s answers %i', async (path, status) => {
    await refresh(path, status);
    expect(text()).toContain(NOTE);
    expect(field('vitals-weight')).toBeNull();
  });
});

describe('a loaded client page', () => {
  const NOTE = "Can't load this client";
  const name = () => document.querySelector('h1')?.textContent;
  beforeEach(async () => {
    draw('client', '/clients/c1');
    await act(() => vi.waitFor(() => expect(name()).toBe('Adnan (Demo)')));
  });

  it.each([
    ['focus', DETAIL, 500, byFocus],
    ['reconnect', VITALS, 'lost', byReconnect],
    ['invalidation', PROGRESS, 500, byInvalidation],
  ] as const)('stays when a refresh on %s fails for %s', async (_on, path, status, how) => {
    await refresh(path, status, how);
    expect(text()).not.toContain(NOTE);
    expect(name()).toBe('Adnan (Demo)');
  });

  it.each([
    [DETAIL, 403],
    [DETAIL, 404],
    [VITALS, 403],
    [PROGRESS, 403],
  ])('gives way to the note when %s answers %i', async (path, status) => {
    await refresh(path, status);
    expect(text()).toContain(NOTE);
    expect(name()).toBeUndefined();
  });
});

describe('the calculators', () => {
  it('stay, with what was typed, when a refresh fails', async () => {
    draw('tools', '/tools');
    await act(() => vi.waitFor(() => expect(field('tools-weight')).not.toBeNull()));
    type('tools-weight', '78.4');
    await refresh(ME, 500);
    expect(field('tools-weight')?.value).toBe('78.4');
  });
});

describe('a first load that fails', () => {
  it.each([
    ['checkIn', DETAIL, 'Could not load this check-in'],
    ['vitals', ME, 'Could not load'],
    ['client', DETAIL, "Can't load this client"],
  ] as const)('keeps its note and Try again on %s', async (name, path, note) => {
    fails = { path, status: 500 };
    draw(name, '/clients/c1');
    await shows(note);
    fails = null;
    const again = [...document.querySelectorAll<HTMLElement>('[role=button],button')].find(
      (b) => b.textContent === 'Try again',
    );
    act(() => again?.click());
    await act(() => vi.waitFor(() => expect(text()).not.toContain(note)));
  });
});
