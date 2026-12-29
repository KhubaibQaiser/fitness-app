// @vitest-environment jsdom
import { act, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { afterAll, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addListener: () => undefined,
    removeListener: () => undefined,
  }));
});
vi.mock('react-native', () => vi.importActual('react-native-web'));
vi.mock('react-native-svg', () => vi.importActual('@tamagui/react-native-svg'));

const { TamaguiProvider } = await import('tamagui');
const { config } = await import('@gymos/ui/tamagui-config');
const { GdStops } = await import('../../../packages/app/src/glass-deck/gd-stops/gd-stops');

const STOPS = [
  { value: 'a', label: 'Low' },
  { value: 'b', label: 'Middle' },
  { value: 'c', label: 'High' },
] as const;

const Held = () => {
  const [value, setValue] = useState<'a' | 'b' | 'c' | null>(null);
  return <GdStops label="Level" stops={STOPS} value={value} onChange={setValue} lineId="l" />;
};

afterAll(() => vi.unstubAllGlobals());

it('starts with nothing chosen; the first arrow chooses the focused stop, then they move', () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  act(() =>
    root.render(
      <TamaguiProvider config={config} defaultTheme="light">
        <Held />
      </TamaguiProvider>,
    ),
  );
  const chosen = () => host.querySelector('[aria-checked=true]')?.getAttribute('aria-label');
  const key = (name: string) =>
    act(() => {
      document.activeElement?.dispatchEvent(
        new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }),
      );
    });
  expect(chosen()).toBeUndefined();
  act(() => host.querySelector('button')?.focus());
  key('ArrowRight');
  expect(chosen()).toBe('Low');
  key('ArrowRight');
  expect(chosen()).toBe('Middle');
  key('End');
  key('ArrowRight');
  expect(chosen()).toBe('High');
  expect(document.activeElement?.getAttribute('aria-label')).toBe('High');
  key('Home');
  expect(chosen()).toBe('Low');
  act(() => root.unmount());
});
