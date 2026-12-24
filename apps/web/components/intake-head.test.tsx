// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

vi.mock('react-native', () => vi.importActual('react-native-web'));
vi.mock('react-native-svg', () => vi.importActual('@tamagui/react-native-svg'));

const { TamaguiProvider } = await import('tamagui');
const { config } = await import('@gymos/ui/tamagui-config');
const { IntakeHead } = await import('../../../packages/app/src/features/intake-deck/intake-head');

it('starts with a round Back button that leaves the way Close did (design 5.1, O626)', () => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  const close = vi.fn();
  const m = { close, saveState: 'none', retrySave: vi.fn() } as unknown as Parameters<
    typeof IntakeHead
  >[0]['m'];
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
