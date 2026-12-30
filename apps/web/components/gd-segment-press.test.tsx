// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

vi.mock('react-native', () => vi.importActual('react-native-web'));
vi.mock('react-native-svg', () => vi.importActual('@tamagui/react-native-svg'));

type Off = { disabled?: boolean; waits?: boolean };

let draw: (off: Off, onPress?: () => void) => Promise<HTMLElement>;
let root: Root | undefined;
let host: HTMLElement | undefined;

beforeAll(async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('matchMedia', (query: string) =>
    Object.assign(new EventTarget(), {
      media: query,
      matches: false,
      onchange: null,
      addListener: () => undefined,
      removeListener: () => undefined,
    }),
  );
  const { TamaguiProvider } = await import('tamagui');
  const { config } = await import('@gymos/ui/tamagui-config');
  const { GdSegment } =
    await import('../../../packages/app/src/glass-deck/gd-segmented/components/gd-segment/gd-segment');
  draw = async (off, onPress = () => undefined) => {
    if (root === undefined) {
      host = document.createElement('div');
      document.body.append(host);
      root = createRoot(host);
    }
    await act(async () => {
      root?.render(
        <TamaguiProvider config={config} defaultTheme="light">
          <GdSegment
            variant="range"
            label="B"
            dim={false}
            foot={false}
            active={false}
            semantics="pressed"
            equal={false}
            padX={18}
            gap={4}
            grow={false}
            labelSize={12}
            countHidden={false}
            iconOnly={false}
            onPress={onPress}
            onLayout={() => undefined}
            {...off}
          />
        </TamaguiProvider>,
      );
      await Promise.resolve();
    });
    const button = host?.querySelector<HTMLElement>('[role="button"]');
    if (!button) throw new Error('no segment');
    return button;
  };
}, 30_000);

afterAll(() => vi.unstubAllGlobals());

afterEach(async () => {
  await act(async () => {
    root?.unmount();
    await Promise.resolve();
  });
  host?.remove();
  root = undefined;
});

describe('GdSegment on the web, with the real Pressable', () => {
  it.each([
    [false, false],
    [true, false],
    [false, true],
    [true, true],
  ])('disabled %s, waits %s: says so and takes no press', async (disabled, waits) => {
    const off = disabled || waits;
    const onPress = vi.fn();
    const button = await draw({ disabled, waits }, onPress);
    expect(button.getAttribute('aria-disabled')).toBe(off ? 'true' : null);
    act(() => button.click());
    expect(onPress).toHaveBeenCalledTimes(off ? 0 : 1);
    expect(getComputedStyle(button).opacity).toBe(disabled ? '0.45' : '');
  });
});
