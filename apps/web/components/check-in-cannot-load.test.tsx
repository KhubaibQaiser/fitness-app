// @vitest-environment jsdom
import { onlineManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type * as UiKit from '@gymos/ui';
import type * as ScreenModule from '../../../packages/app/src/features/check-in-deck/check-in-screen';
import { stubFinishedWebAnimations } from './web-test-animations';

const route = vi.hoisted(() => ({ path: '' }));
vi.mock('react-native', () => vi.importActual('react-native-web'));
vi.mock('react-native-svg', () => vi.importActual('@tamagui/react-native-svg'));
vi.mock('react-native-ui-datepicker', () => ({
  default: () => null,
  useDefaultStyles: () => ({}),
}));
vi.mock('solito/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  usePathname: () => route.path,
  useSearchParams: () => new URLSearchParams(),
}));

let ui: typeof UiKit;
let screen: typeof ScreenModule;
let root: Root;
const asked = vi.fn();
const refused = () =>
  Promise.resolve(Response.json({ status: 500, code: 'X', title: 'x' }, { status: 500 }));
const LOADED: Record<string, unknown> = {
  '/v1/me': { unitPrefs: null, defaultCountry: 'PK' },
  '/v1/config/public': { defaultCountry: 'PK' },
  '/v1/check-ins/k1': {
    id: 'k1',
    clientId: 'c1',
    goalId: 'g1',
    scheduledFor: '2026-12-21',
    completedAt: '2026-12-21T09:00:00Z',
    vitalsId: null,
    adherenceRating: 4,
    coachNotes: null,
    engineOutput: { type: 'HOLD', confidence: 0.9, reasons: ['On pace'] },
    status: 'COMPLETED',
    weightKg: 84.2,
  },
  '/v1/clients/c1': { client: { id: 'c1', name: 'Sara Ahmed' }, goal: null, plans: [], vitals: [] },
};
const loadedAnswer = (url: string) =>
  Promise.resolve(Response.json(LOADED[new URL(url, 'http://x').pathname] ?? { items: [] }));
let answer: (url: string) => Promise<Response> = refused;

let restoreAnimations: (() => void) | undefined;
afterAll(() => restoreAnimations?.());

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
  restoreAnimations = stubFinishedWebAnimations();
  window.matchMedia = (media: string) => {
    const mql = {
      media,
      matches: false,
      onchange: null,
      addListener: () => undefined,
      removeListener: () => undefined,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      dispatchEvent: () => false,
    };
    return mql;
  };
  ui = await import('@gymos/ui');
  screen = await import('../../../packages/app/src/features/check-in-deck/check-in-screen');
}, 60_000);

beforeEach(() => {
  asked.mockReset();
  answer = refused;
  vi.stubGlobal('fetch', (url: string) => {
    asked();
    return answer(url);
  });
});
const pathOf = (checkInId: string | null) =>
  checkInId === null ? '/clients/c1/check-in' : `/clients/c1/check-ins/${checkInId}`;
const draw = (checkInId: string | null = null, path = pathOf(checkInId)) => {
  route.path = path;
  const host = document.createElement('div');
  document.body.replaceChildren(host);
  root = createRoot(host);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  act(() =>
    root.render(
      <QueryClientProvider client={client}>
        <ui.TamaguiProvider config={ui.tamaguiConfig} defaultTheme="light">
          <screen.CheckInScreen clientId="c1" checkInId={checkInId} />
        </ui.TamaguiProvider>
      </QueryClientProvider>,
    ),
  );
};
const failsToLoad = () =>
  act(() =>
    vi.waitFor(() => expect(document.body.textContent).toContain('Could not load this check-in')),
  );
const isLoaded = () =>
  act(() => vi.waitFor(() => expect(document.querySelector('.deck.rise')).not.toBeNull()));
afterEach(() => {
  act(() => root.unmount());
  onlineManager.setOnline(true);
});

const buttons = () => [...document.querySelectorAll<HTMLElement>('[role=button]')];

describe('a check-in that cannot load (O552)', () => {
  beforeEach(async () => {
    draw();
    await failsToLoad();
  });

  it('shows the note in the page box, with no form panel behind it', () => {
    const note = document.querySelector<HTMLElement>('.page-note');
    expect(note?.getAttribute('role')).toBe('alert');
    expect(note?.textContent).toContain('Check your connection, then try again.');
    expect(document.querySelector('.deck')).toBeNull();
  });

  it('keeps the title and the way back, and Try again loads again', () => {
    expect(document.querySelector('h1')?.textContent).toBe('Check-in');
    expect(buttons().some((b) => b.getAttribute('aria-label')?.startsWith('Back to'))).toBe(true);
    asked.mockClear();
    act(() =>
      buttons()
        .find((b) => b.textContent === 'Try again')
        ?.click(),
    );
    expect(asked).toHaveBeenCalled();
  });

  it('shows no offline pill beside the note, whose words are about the form', () => {
    act(() => onlineManager.setOnline(false));
    expect(document.querySelector('.offl')?.classList.contains('on')).toBe(false);
  });

  const again = () => buttons().find((b) => b.textContent === 'Try again');
  const pressAgain = async (then: typeof answer) => {
    let open: () => void = () => undefined;
    const held = new Promise<void>((resolve) => {
      open = resolve;
    });
    answer = (url) => held.then(() => then(url));
    act(() => {
      again()?.focus();
      again()?.click();
    });
    await act(() => vi.waitFor(() => expect(again()).toBeUndefined()));
    return () =>
      act(async () => {
        open();
        await Promise.resolve();
      });
  };

  it('gives the focus back to Try again when it fails again', async () => {
    const release = await pressAgain(refused);
    await release();
    await act(() => vi.waitFor(() => expect(again()).toBeDefined()));
    expect(document.activeElement).toBe(again());
  });

  it('moves the focus to the title once the check-in loads', async () => {
    const release = await pressAgain(loadedAnswer);
    await release();
    await act(() => vi.waitFor(() => expect(document.querySelector('.deck.rise')).not.toBeNull()));
    expect(document.activeElement).toBe(document.querySelector('h1'));
  });

  it('leaves the focus alone when the coach has moved it during the load', async () => {
    const release = await pressAgain(refused);
    const back = buttons().find((b) => b.getAttribute('aria-label')?.startsWith('Back to'));
    act(() => back?.focus());
    await release();
    await act(() => vi.waitFor(() => expect(again()).toBeDefined()));
    expect(document.activeElement).toBe(back);
  });
});

describe('what a check-in shows while it loads', () => {
  it.each([
    ['the form at the address of the form', null, null, false],
    ['a finished check-in at its own address', 'k1', 'k1', true],
    ['a finished check-in when the page of the form comes back to its address', null, 'k1', true],
  ])('is %s', (_name, checkInId, addressed, isFinished) => {
    answer = () => new Promise(() => undefined);
    draw(checkInId, pathOf(addressed));
    expect(document.querySelector('.deck.loading')).not.toBeNull();
    expect(document.querySelector('.vd.sk') !== null).toBe(isFinished);
    expect(document.querySelector('.adh') === null).toBe(isFinished);
  });
});

describe('the offline line of a check-in (O591)', () => {
  const LOADS = "Offline. The check-in loads when you're back online.";
  const FILL_IN = 'Offline. Fill it in now; the verdict needs a connection.';
  const OUT_OF_DATE = 'Offline. This check-in may be out of date.';
  const line = () => document.querySelector('.offl.on')?.textContent;
  const leaving = () => document.querySelector('.offl:not(.on)')?.textContent;
  const online = (isOnline: boolean) => act(() => onlineManager.setOnline(isOnline));

  it.each([
    ['the form', null, FILL_IN],
    ['a finished check-in', 'k1', OUT_OF_DATE],
  ])(
    'says it loads later when offline from the start, and keeps its words while it leaves: %s',
    async (_name, checkInId, loaded) => {
      answer = loadedAnswer;
      online(false);
      draw(checkInId);
      expect(document.querySelector('.deck.loading')).not.toBeNull();
      expect(line()).toBe(LOADS);
      expect(asked).not.toHaveBeenCalled();
      online(true);
      expect(line()).toBeUndefined();
      await isLoaded();
      expect(leaving()).toBe(LOADS);
      online(false);
      expect(line()).toBe(loaded);
      online(true);
      expect(leaving()).toBe(loaded);
    },
  );

  it('says it loads later when the connection goes during loading, and nothing once it failed', async () => {
    let refuse: () => void = () => undefined;
    const held = new Promise<void>((resolve) => {
      refuse = resolve;
    });
    answer = () => held.then(refused);
    draw();
    expect(line()).toBeUndefined();
    online(false);
    expect(line()).toBe(LOADS);
    act(refuse);
    await failsToLoad();
    expect(line()).toBeUndefined();
    expect(leaving()).toBe(LOADS);
  });
});
