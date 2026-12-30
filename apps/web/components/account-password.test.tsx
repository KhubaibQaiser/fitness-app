// @vitest-environment jsdom
import { onlineManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, Activity } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { ACCOUNT_PASSWORD_CHANGED, stubFinishedAccountAnimations } from './account-test-fixtures';

vi.mock('react-native', () => vi.importActual('react-native-web'));
vi.mock('react-native-svg', () => vi.importActual('@tamagui/react-native-svg'));

const { TamaguiProvider } = await import('tamagui');
const { config } = await import('@gymos/ui/tamagui-config');
const { api, ApiError } = await import('@gymos/contracts');
const { AccountPasswordSheet } =
  await import('../../../packages/app/src/features/account/components/account-password-sheet/account-password-sheet');
const { useAccountPassword } =
  await import('../../../packages/app/src/features/account/use-account-password');
const { gdWellWebCss } =
  await import('../../../packages/app/src/glass-deck/gd-well-section/gd-well-web-css');

const EMAIL = 'coach@demo.example';

const Screen = () => {
  const pw = useAccountPassword();
  return (
    <>
      <button type="button" data-testid="open" onClick={pw.show}>
        {pw.changed ? 'changed' : 'idle'}
      </button>
      <AccountPasswordSheet pw={pw} email={EMAIL} />
    </>
  );
};

let root: Root;
const client = new QueryClient();
const draw = (mode: 'visible' | 'hidden') =>
  act(async () => {
    root.render(
      <QueryClientProvider client={client}>
        <TamaguiProvider config={config} defaultTheme="light">
          <Activity mode={mode}>
            <Screen />
          </Activity>
        </TamaguiProvider>
      </QueryClientProvider>,
    );
    await vi.advanceTimersByTimeAsync(20);
  });
const row = () => document.querySelector<HTMLElement>('[data-testid=open]');
const show = () =>
  act(async () => {
    row()?.click();
    await vi.advanceTimersByTimeAsync(1000);
  });
const typed = () => [...document.querySelectorAll('input')].map((el) => el.value);
const change = vi.spyOn(api, 'changePassword');
const text = () => document.body.textContent;
const input = (id: string) => {
  const el = document.getElementById(`account-password-${id}`);
  if (!(el instanceof HTMLInputElement)) throw new Error(`no ${id} field`);
  return el;
};
const type = (id: string, value: string) =>
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(
      input(id),
      value,
    );
    input(id).dispatchEvent(new Event('input', { bubbles: true }));
  });
const enter = (id: string, init: KeyboardEventInit = {}) =>
  act(async () => {
    input(id).focus();
    input(id).dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true, ...init }),
    );
    await vi.advanceTimersByTimeAsync(20);
  });
const cancel = () =>
  [...document.querySelectorAll('button')].find((b) => b.textContent === 'Cancel');
const fill = () => {
  type('current', 'current-password');
  type('new', 'another-password');
};

let restoreAnimations: (() => void) | undefined;
beforeAll(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  restoreAnimations = stubFinishedAccountAnimations();
  window.matchMedia = (query: string) =>
    Object.assign(new EventTarget(), {
      matches: query.includes('reduce'),
      media: query,
      onchange: null,
      addListener: () => undefined,
      removeListener: () => undefined,
    });
});

afterAll(() => {
  restoreAnimations?.();
  vi.unstubAllGlobals();
});

beforeEach(async () => {
  vi.useFakeTimers();
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  change.mockReset();
  const host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  await draw('visible');
  await show();
});

afterEach(() => {
  act(() => {
    onlineManager.setOnline(true);
    root.unmount();
  });
  document.body.innerHTML = '';
  vi.useRealTimers();
});

describe('the change-password sheet', () => {
  it('Enter on an empty form keeps focus on the first field with a problem and sends nothing', async () => {
    await enter('current');
    expect(text()).toContain('Enter your current password.');
    expect(document.activeElement).toBe(input('current'));
    expect(change).not.toHaveBeenCalled();
  });

  it('Enter that ends a composition does not send', async () => {
    fill();
    await enter('new', { isComposing: true });
    expect(change).not.toHaveBeenCalled();
  });

  it('sends once while waiting, and stays open', async () => {
    change.mockReturnValue(new Promise(() => undefined));
    fill();
    await enter('new');
    await enter('new');
    await act(async () => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      await vi.advanceTimersByTimeAsync(1000);
    });
    expect(change).toHaveBeenCalledTimes(1);
    expect(change).toHaveBeenCalledWith({
      currentPassword: 'current-password',
      newPassword: 'another-password',
    });
    expect(input('current').value).toBe('current-password');
  });

  it('a wrong current password selects it, ready to type over', async () => {
    change.mockRejectedValue(new ApiError(422, 'WRONG_CURRENT_PASSWORD', 'x'));
    fill();
    await enter('new');
    expect(text()).toContain("That isn't your current password.");
    expect(document.activeElement).toBe(input('current'));
    expect(input('current').selectionEnd).toBe('current-password'.length);
  });

  it('without a connection it sends nothing and offers "Try again"', async () => {
    onlineManager.setOnline(false);
    fill();
    await enter('new');
    expect(text()).toContain("Can't reach GymOS. Check your connection.");
    expect(text()).toContain('Try again');
    expect(change).not.toHaveBeenCalled();
  });

  it('a change closes the sheet, forgets what was typed and marks the row', async () => {
    change.mockResolvedValue(ACCOUNT_PASSWORD_CHANGED);
    fill();
    await enter('new');
    expect(text()).toContain('Password changed. Other devices were signed out.');
    await act(() => vi.advanceTimersByTimeAsync(1500));
    expect(row()?.textContent).toBe('changed');
    await act(() => vi.advanceTimersByTimeAsync(1000));
    expect(document.getElementById('account-password-current')).toBeNull();
  });

  it('a lost answer never says that nothing changed', async () => {
    change.mockRejectedValue(new TypeError('Failed to fetch'));
    fill();
    await enter('new');
    expect(text()).toContain('It may have been saved');
  });

  it('Cancel forgets what was typed at once', async () => {
    fill();
    act(() => cancel()?.click());
    expect(typed()).not.toContain('current-password');
    expect(typed()).not.toContain('another-password');
    await act(() => vi.advanceTimersByTimeAsync(1000));
  });

  it('Cancel is off and faded while the change is sent, and works again after a refusal', async () => {
    let refuse: (error: Error) => void = () => undefined;
    change.mockReturnValueOnce(
      new Promise((_resolve, reject) => {
        refuse = reject;
      }),
    );
    const state = () => ({
      off: cancel()?.getAttribute('aria-disabled') === 'true',
      opacity: getComputedStyle(cancel() ?? document.body).opacity,
    });
    const idle = state();
    expect(idle.off).toBe(false);
    fill();
    await enter('new');
    expect(state()).toEqual({ off: true, opacity: '0.4' });
    await act(async () => {
      refuse(new ApiError(422, 'WRONG_CURRENT_PASSWORD', 'x'));
      await vi.advanceTimersByTimeAsync(20);
    });
    expect(state()).toEqual(idle);
  });

  it('leaving the screen forgets what was typed and closes the sheet', async () => {
    fill();
    await draw('hidden');
    expect(typed()).not.toContain('current-password');
    await act(() => vi.advanceTimersByTimeAsync(1000));
    await draw('visible');
    expect(typed()).not.toContain('current-password');
    await act(() => vi.advanceTimersByTimeAsync(1000));
    expect(document.getElementById('account-password-current')).toBeNull();
  });

  it('leaving the screen puts the row back', async () => {
    change.mockResolvedValue(ACCOUNT_PASSWORD_CHANGED);
    fill();
    await enter('new');
    await act(() => vi.advanceTimersByTimeAsync(1500));
    expect(row()?.textContent).toBe('changed');
    await draw('hidden');
    await draw('visible');
    expect(row()?.textContent).toBe('idle');
  });

  it('an answer that arrives after leaving does not reach the next form, which can be sent', async () => {
    let refuse: (error: Error) => void = () => undefined;
    change.mockReturnValueOnce(
      new Promise((_resolve, reject) => {
        refuse = reject;
      }),
    );
    fill();
    await enter('new');
    await draw('hidden');
    await draw('visible');
    await show();
    await act(async () => {
      refuse(new ApiError(422, 'WRONG_CURRENT_PASSWORD', 'x'));
      await vi.advanceTimersByTimeAsync(20);
    });
    expect(text()).not.toContain("That isn't your current password.");
    change.mockReturnValueOnce(new Promise(() => undefined));
    fill();
    await enter('new');
    expect(change).toHaveBeenCalledTimes(2);
  });

  it('tells password managers which account this is, out of sight and reach', () => {
    const name = document.querySelector<HTMLInputElement>('form input[autocomplete=username]');
    expect(name?.value).toBe(EMAIL);
    expect(name?.hidden).toBe(true);
  });
});

describe('the well section stylesheet', () => {
  it('styles sections only, so a notice drawn with the well recipe keeps its row', () => {
    const wells = gdWellWebCss().match(/[^{},\s]*\.gd-well/g) ?? [];
    expect(wells.length).toBeGreaterThan(0);
    expect(wells.filter((well) => !well.endsWith(':where(section).gd-well'))).toEqual([]);
  });
});
