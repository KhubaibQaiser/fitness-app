// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addListener: () => undefined,
    removeListener: () => undefined,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
});
vi.mock('react-native', () => vi.importActual('react-native-web'));
vi.mock('react-native-svg', () => vi.importActual('@tamagui/react-native-svg'));

const { TamaguiProvider } = await import('tamagui');
const { config } = await import('@gymos/ui/tamagui-config');
const { ClientPageSteps } =
  await import('../../../packages/app/src/features/client-page/client-page-steps');

const STEP = {
  id: 'dob',
  family: 'draft',
  icon: 'user',
  label: 'Date of birth missing',
  short: 'No birth date',
  sentence: [{ text: 'Targets assume age 30 until a date of birth is added.' }],
  action: 'Add date of birth',
  href: null,
  color: 'draft',
} as const;

let root: Root;
let host: HTMLElement;
const show = (failure: string | null, saving = false) =>
  act(() =>
    root.render(
      <TamaguiProvider config={config} defaultTheme="light">
        <ClientPageSteps
          steps={[STEP]}
          calmNext={null}
          deal={false}
          desktop
          birthDate={{ picked: '', saving, failure, pick: vi.fn(), bounds: {} }}
          onGo={vi.fn()}
        />
      </TamaguiProvider>,
    ),
  );
const button = () => host.querySelector<HTMLElement>('.step [role=button], .step button');
const dialog = () => host.querySelector('dialog');

beforeEach(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true);
  HTMLDialogElement.prototype.showModal = function open() {
    this.open = true;
  };
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

describe("the client page's date of birth step (O503)", () => {
  it('opens the calendar', () => {
    show(null);
    expect(button()?.getAttribute('aria-disabled')).toBeNull();
    expect(dialog()).toBeNull();
    act(() => button()?.click());
    expect(dialog()?.getAttribute('aria-label')).toBe('Choose date of birth');
  });

  it('does not open it again while the date is being saved', () => {
    show(null, true);
    act(() => button()?.click());
    expect(button()?.textContent).toContain('Saving…');
    expect(dialog()).toBeNull();
  });

  it('says why the date was not saved, in place of the sentence', () => {
    show("The date of birth wasn't saved. The connection dropped. Choose it again.");
    expect(host.querySelector('.s-t[role=status]')?.textContent).toBe(
      "The date of birth wasn't saved. The connection dropped. Choose it again.",
    );
  });
});
