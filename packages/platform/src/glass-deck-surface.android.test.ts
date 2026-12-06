import { act, createElement } from 'react';
import { createRoot, type Root } from 'test-renderer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const env = vi.hoisted((): { version: number | string } => ({ version: 33 }));

vi.mock('react-native', async () =>
  (await import('./blur-test-mocks')).reactNativeMock(() => env.version),
);
vi.mock('tamagui', async () => (await import('./blur-test-mocks')).tamaguiMock());
// The surface base draws natively; here it is a host element whose props (the look the platform file
// resolved) the tests read.
vi.mock('@gymos/ui', async () => ({
  ...(await (await import('./blur-test-mocks')).gymosUiMock()),
  ...(await import('../../ui/src/glass-deck/tuning')),
  glassDeckLook: (await import('../../ui/src/glass-deck/glass-spec')).glassDeckLook,
  GlassSurfaceBase: 'GlassSurfaceBase',
}));
vi.mock('expo-blur', () => ({ BlurView: 'BlurView', BlurTargetView: 'BlurTargetView' }));

Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true);

// The platform file is picked by name, as Metro does on Android. BLUR_API is read at import.
const load = async () => ({
  ...(await import('./glass-deck-surface.android')),
  ...(await import('./blur-target.android')),
  ...(await import('./blur-provider')),
});

type Loaded = Awaited<ReturnType<typeof load>>;

const shell = ({ GlassProvider, GlassTarget, GlassDeckSurface }: Loaded, withTarget: boolean) =>
  createElement(
    GlassProvider,
    null,
    withTarget ? createElement(GlassTarget, null, createElement('Text', null, 'content')) : null,
    createElement(GlassDeckSurface, { depth: 'mid', radius: 28 }),
  );

let root: Root;

const lookOf = (element: ReturnType<typeof createElement>) => {
  root = createRoot();
  act(() => {
    root.render(element);
  });
  const base = root.container.queryAll((n) => n.type === 'GlassSurfaceBase');
  expect(base).toHaveLength(1);
  return base[0]?.props.look as string;
};

describe('Android Glass Deck surface picks glass or the solid fallback', () => {
  beforeEach(() => {
    vi.resetModules();
    env.version = 33;
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
  });

  it('is glass from API 31 with a mounted target', async () => {
    expect(lookOf(shell(await load(), true))).toBe('glass');
  });

  it('is solid below API 31, even with a mounted target', async () => {
    env.version = 30;
    expect(lookOf(shell(await load(), true))).toBe('solid');
  });

  it('is solid when no GlassTarget has mounted, so there is nothing to blur', async () => {
    expect(lookOf(shell(await load(), false))).toBe('solid');
  });
});
