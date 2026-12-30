// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('react-native', () => vi.importActual('react-native-web'));
vi.mock('react-native-svg', () => vi.importActual('@tamagui/react-native-svg'));

const { TamaguiProvider } = await import('tamagui');
const { config } = await import('@gymos/ui/tamagui-config');
const { IntakeCloseDialog } =
  await import('../../../packages/app/src/features/intake-deck/components/intake-close-dialog/intake-close-dialog');

type Leaving = Parameters<typeof IntakeCloseDialog>[0]['leaving'];

let root: Root;
let host: HTMLElement;
let leaving: Leaving;

const draw = async (isAsking: boolean, name = 'Sara Ahmed', isSigned = false) => {
  leaving = { ...leaving, isAsking };
  await act(async () => {
    root.render(
      <TamaguiProvider config={config} defaultTheme="light">
        <button type="button">Back</button>
        <IntakeCloseDialog leaving={leaving} name={name} step={2} isSigned={isSigned} />
      </TamaguiProvider>,
    );
    await new Promise((resolve) => setTimeout(resolve, 80));
  });
};
const dialog = () => document.querySelector('[role="alertdialog"]');
const said = (attribute: string) =>
  document.getElementById(dialog()?.getAttribute(attribute) ?? '')?.textContent;
const button = (words: string) =>
  [...document.querySelectorAll('button')].find((b) => b.textContent === words);

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  leaving = {
    isAsking: false,
    busy: null,
    failure: null,
    keepRef: { current: null },
    close: vi.fn(),
    stay: vi.fn(),
    keep: vi.fn(),
    discard: vi.fn(),
  };
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});

describe('the close question dialog (design 5.18, shared 9.54)', () => {
  it('says whose intake and which step, and names an intake without a name', async () => {
    await draw(true);
    expect(said('aria-labelledby')).toBe('Keep this draft?');
    expect(said('aria-describedby')).toBe(
      'Sara Ahmed is at step 2 of 5. A draft waits under New client for 30 days.',
    );
    await draw(true, ' ');
    expect(said('aria-describedby')).toMatch(/^This intake is at step 2 of 5\./);
    await draw(true, 'Sara Ahmed', true);
    expect(said('aria-describedby')).toMatch(/for 30 days\. The signature is not kept\.$/);
  });

  it('starts on Keep draft, holds the page behind it, and gives focus back on staying', async () => {
    await draw(false);
    expect(dialog()).toBeNull();
    const opener = button('Back');
    opener?.focus();
    await draw(true);
    await vi.waitFor(() => expect(document.activeElement).toBe(button('Keep draft')));
    expect(opener?.inert).toBe(true);
    await draw(false);
    expect(opener?.inert).not.toBe(true);
    expect(document.activeElement).toBe(opener);
  });

  it('Escape stays; the buttons keep and discard', async () => {
    await draw(true);
    act(() => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', cancelable: true }));
    });
    expect(leaving.stay).toHaveBeenCalledOnce();
    act(() => button('Keep draft')?.click());
    expect(leaving.keep).toHaveBeenCalledOnce();
    act(() => button('Discard draft')?.click());
    expect(leaving.discard).toHaveBeenCalledOnce();
  });

  it('says so while the draft is being discarded (O478)', async () => {
    leaving = { ...leaving, busy: 'discard' };
    await draw(true);
    expect(button('Discard draft')).toBeUndefined();
    expect(button('Discarding…')?.getAttribute('aria-busy')).toBe('true');
    expect(button('Keep draft')?.getAttribute('aria-disabled')).toBe('true');
  });

  it('shows Discard as not pressable while the draft is being kept', async () => {
    await draw(true);
    expect(document.querySelectorAll('[aria-disabled="true"]')).toHaveLength(0);
    leaving = { ...leaving, busy: 'keep' };
    await draw(true);
    expect(button('Discard draft')?.getAttribute('aria-disabled')).toBe('true');
    expect(button('Keep draft')?.getAttribute('aria-disabled')).toBe('false');
  });
});
