// @vitest-environment jsdom
import { act, StrictMode, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type * as UiKit from '@gymos/ui';
import type * as PaletteModule from '../../../packages/app/src/features/shell/command-palette/command-palette';
import { stubFinishedWebAnimations } from './web-test-animations';

vi.mock('react-native', () => vi.importActual('react-native-web'));
vi.mock('react-native-svg', () => vi.importActual('@tamagui/react-native-svg'));

const push = vi.fn();
vi.mock('solito/navigation', () => ({
  useRouter: () => ({ push, replace: vi.fn(), back: vi.fn() }),
}));
const refetch = vi.fn();
let mockRoster: object = { data: undefined, isPending: false, isError: false, refetch };
vi.mock('../../../packages/app/src/api', () => ({
  useMe: () => ({ data: { userId: 'coach-a', name: 'Coach' } }),
  useRoster: () => mockRoster,
}));
vi.mock('../../../packages/app/src/features/shell/recent-clients', () => ({
  readRecentClients: () => [
    { id: 'c1', name: 'Sara Ahmed' },
    { id: 'c2', name: 'Bilal Khan' },
  ],
  rememberClient: vi.fn(),
}));

const ROW = 48;
const scrolled: string[] = [];
let ui: typeof UiKit;
let palette: typeof PaletteModule;
let restoreAnimations: (() => void) | undefined;
afterAll(() => restoreAnimations?.());

beforeAll(async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('matchMedia', (query: string) => ({
    media: query,
    matches: false,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
  }));
  Element.prototype.scrollIntoView = function (this: Element) {
    scrolled.push(this.textContent);
  };
  restoreAnimations = stubFinishedWebAnimations();
  Object.defineProperty(HTMLElement.prototype, 'offsetTop', {
    configurable: true,
    get(this: HTMLElement) {
      return [...document.querySelectorAll('[role=option]')].indexOf(this) * ROW;
    },
  });
  ui = await import('@gymos/ui');
  palette =
    await import('../../../packages/app/src/features/shell/command-palette/command-palette');
}, 60_000);

let root: Root | undefined;
const onClose = vi.fn();
const draw = async (node: ReactNode) => {
  if (root === undefined) {
    const host = document.createElement('div');
    document.body.append(host);
    root = createRoot(host);
  }
  await act(async () => {
    root?.render(
      <StrictMode>
        <ui.TamaguiProvider config={ui.tamaguiConfig} defaultTheme="light">
          {node}
        </ui.TamaguiProvider>
      </StrictMode>,
    );
    await Promise.resolve();
  });
};
const show = (open: boolean) => draw(<palette.CommandPalette open={open} onClose={onClose} />);
const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

beforeEach(() => {
  vi.useFakeTimers();
  mockRoster = { data: undefined, isPending: false, isError: false, refetch };
});
afterEach(async () => {
  await act(async () => {
    root?.unmount();
    await Promise.resolve();
  });
  root = undefined;
  document.body.innerHTML = '';
  scrolled.length = 0;
  vi.clearAllMocks();
  vi.useRealTimers();
});

const need = (selector: string) => {
  const el = document.querySelector<HTMLElement>(selector);
  if (el === null) throw new Error(`no ${selector}`);
  return el;
};
const field = () => {
  const el = need('[role=combobox]');
  if (!(el instanceof HTMLInputElement)) throw new Error('the field is not an input');
  return el;
};
const rows = () => [...document.querySelectorAll('[role=option]')];
const chosen = () => document.querySelector('[role=option][aria-selected=true]')?.textContent;
const lens = () => {
  const el = need('.gd-thumb').parentElement;
  if (el === null) throw new Error('no lens');
  return el.style;
};
const key = (name: string, isComposing = false) =>
  act(async () => {
    field().dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, isComposing }));
    await Promise.resolve();
  });
const type = async (words: string) => {
  await act(async () => {
    Reflect.set(HTMLInputElement.prototype, 'value', words, field());
    field().dispatchEvent(new Event('input', { bubbles: true }));
    await Promise.resolve();
  });
};

describe('the search window (shared design.md 9.60)', () => {
  it('is near glass over the scrim, with the field, the headings and the rows', async () => {
    await show(true);
    const dialog = need('[role=dialog]');
    expect(dialog.getAttribute('aria-label')).toBe('Search clients and actions');
    expect(dialog.closest('.gd-glass')?.getAttribute('data-gd-depth')).toBe('near');
    expect(need('[role=listbox]').textContent).toBe(
      'Recent clientsSASara AhmedBKBilal KhanActionsCheck-in Sara AhmedNew client',
    );
    expect(document.activeElement).toBe(field());
  });

  it('puts one lens on the chosen row and glides it by the arrows', async () => {
    await show(true);
    expect(document.querySelectorAll('.gd-thumb')).toHaveLength(1);
    expect(chosen()).toBe('SASara Ahmed');
    expect(lens().transform).toContain('0px,0px');
    expect(lens().transition).not.toContain('transform');
    await key('ArrowDown');
    expect(chosen()).toBe('BKBilal Khan');
    expect(lens().transform).toContain(`,${ROW}px`);
    expect(lens().transition).toContain('transform');
    expect(scrolled.at(-1)).toBe('BKBilal Khan');
    await key('ArrowUp');
    await key('ArrowUp');
    expect(chosen()).toBe('New client');
  });

  it('moves the choice to the row under the pointer', async () => {
    await show(true);
    await act(async () => {
      rows()[2]?.dispatchEvent(new MouseEvent('pointermove', { bubbles: true }));
      await Promise.resolve();
    });
    expect(chosen()).toBe('Check-in Sara Ahmed');
    expect(lens().transform).toContain(`,${2 * ROW}px`);
    await key('Enter');
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(push).toHaveBeenCalledWith('/clients/c1/check-in', expect.anything());
  });

  it('cuts to the first row of new results', async () => {
    await show(true);
    await key('ArrowDown');
    mockRoster = { data: undefined, isPending: true, isError: false, refetch };
    await type('za');
    await wait(250);
    expect(need('[role=status]').getAttribute('aria-label')).toBe('Searching clients');
    expect(chosen()).toBe('New client');
    mockRoster = {
      data: { pages: [{ items: [{ id: 'c9', name: 'Zara Sheikh' }] }] },
      isPending: false,
      isError: false,
      refetch,
    };
    await type('zar');
    await wait(250);
    expect(chosen()).toBe('ZSZara Sheikh');
    expect(lens().transition).not.toContain('transform');
  });

  it('says when nothing matches, and offers a retry after a failure', async () => {
    await show(true);
    mockRoster = { data: { pages: [{ items: [] }] }, isPending: false, isError: false, refetch };
    await type('qqq');
    await wait(250);
    expect(need('[role=listbox]').textContent).toBe('No clients match “qqq”ActionsNew client');
    mockRoster = { data: undefined, isPending: false, isError: true, refetch };
    await type('qqqq');
    await wait(250);
    expect(need('[role=alert]').textContent).toBe('Couldn’t search clients.Try again');
    await act(async () => {
      need('[role=alert] [role=button]').click();
      await Promise.resolve();
    });
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it('leaves Enter, Escape and the arrows to a word that is still being composed', async () => {
    await show(true);
    for (const name of ['ArrowDown', 'Enter', 'Escape']) await key(name, true);
    expect(chosen()).toBe('SASara Ahmed');
    expect(push).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
    await key('Escape');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('stays open when Escape closes a toast over it', async () => {
    await draw(
      <>
        <palette.CommandPalette open onClose={onClose} />
        <ui.ToastHost surface={({ children }) => <div>{children}</div>} />
      </>,
    );
    const press = (el: HTMLElement) =>
      act(async () => {
        el.dispatchEvent(
          new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
        );
        await Promise.resolve();
      });
    await act(async () => {
      ui.toast('Saved');
      await Promise.resolve();
    });
    await press(need('[data-testid="gymos-toast"] [tabindex="0"]'));
    expect(onClose).not.toHaveBeenCalled();
    await press(field());
    expect(onClose).toHaveBeenCalledTimes(1);
    await act(async () => {
      ui.dismissToasts();
      await Promise.resolve();
    });
    await wait(1000);
  });

  it('closes on Escape from "Try again", which gives focus back to the field', async () => {
    mockRoster = { data: undefined, isPending: false, isError: true, refetch };
    await show(true);
    await type('sara');
    await wait(250);
    const again = need('[role=alert] [role=button]');
    await act(async () => {
      again.focus();
      again.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      await Promise.resolve();
    });
    expect(onClose).toHaveBeenCalledTimes(1);
    await act(async () => {
      again.click();
      await Promise.resolve();
    });
    expect(document.activeElement).toBe(field());
  });

  it('says that nothing matches in a live region that was already there', async () => {
    await show(true);
    const live = need('[role=dialog] [aria-live=polite]');
    expect(live.closest('[role=listbox]')).toBeNull();
    expect(live.textContent).toBe('');
    mockRoster = { data: { pages: [{ items: [] }] }, isPending: false, isError: false, refetch };
    await type('qqq');
    await wait(250);
    expect(live.isConnected).toBe(true);
    expect(live.textContent).toBe('No clients match “qqq”');
  });

  it('leaves before it goes, holds nothing while it leaves, and opens empty again', async () => {
    await show(true);
    await wait(50);
    const glass = need('.gd-glass');
    expect(glass.style.opacity).toBe('1');
    await type('sara');
    await show(false);
    expect(glass.style.opacity).toBe('0');
    expect(need('[role=dialog]').hasAttribute('inert')).toBe(true);
    const tab = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
    document.body.dispatchEvent(tab);
    expect(tab.defaultPrevented).toBe(false);
    await wait(100);
    await show(true);
    expect(field().value).toBe('');
    await show(false);
    await wait(300);
    expect(document.querySelector('[role=dialog]')).toBeNull();
  });
});
