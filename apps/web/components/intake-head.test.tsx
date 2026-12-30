// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';
import { intakeTestModel } from './intake-test-fixtures';

vi.mock('react-native', () => vi.importActual('react-native-web'));
vi.mock('react-native-svg', () => vi.importActual('@tamagui/react-native-svg'));

const { TamaguiProvider } = await import('tamagui');
const { config } = await import('@gymos/ui/tamagui-config');
const { IntakeHead } =
  await import('../../../packages/app/src/features/intake-deck/components/intake-head');

afterEach(() => vi.unstubAllGlobals());

it('starts with a round Back button that leaves the way Close did (design 5.1, O626)', () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const close = vi.fn();
  const m = intakeTestModel({ close });
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  act(() =>
    root.render(
      <TamaguiProvider config={config} defaultTheme="light">
        <IntakeHead m={m} titleId="title" />
      </TamaguiProvider>,
    ),
  );
  const buttons = host.querySelectorAll('button');
  expect([...buttons].map((b) => b.getAttribute('aria-label'))).toEqual(['Back to Clients']);
  expect(host.querySelector('.head')?.firstElementChild?.contains(buttons[0] ?? null)).toBe(true);
  act(() => buttons[0]?.click());
  expect(close).toHaveBeenCalledOnce();
  act(() => root.unmount());
  host.remove();
});
