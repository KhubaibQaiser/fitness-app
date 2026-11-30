import { act, createElement } from 'react';
import { createRoot, type Root } from 'test-renderer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const env = vi.hoisted((): { version: number | string } => ({ version: 33 }));

vi.mock('react-native', async () =>
  (await import('./blur-test-mocks')).reactNativeMock(() => env.version),
);
vi.mock('tamagui', async () => (await import('./blur-test-mocks')).tamaguiMock());
vi.mock('@gymos/ui', async () => (await import('./blur-test-mocks')).gymosUiMock());
vi.mock('expo-blur', () => ({ BlurView: 'BlurView', BlurTargetView: 'BlurTargetView' }));

Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true);

// The platform file is picked by name, as Metro does on Android. BLUR_API is read at import.
const load = async () => ({
  ...(await import('./blur-surface.android')),
  ...(await import('./blur-target.android')),
  ...(await import('./blur-provider')),
});

type Loaded = Awaited<ReturnType<typeof load>>;

/** A shell as F6 builds it: the provider around the content (the target) and its chrome, side by side. */
const shell = ({ GlassProvider, GlassTarget, GlassSurface }: Loaded, withTarget = true) =>
  createElement(
    GlassProvider,
    null,
    withTarget ? createElement(GlassTarget, null, createElement('Text', null, 'content')) : null,
    createElement(GlassSurface, { surface: 'topBar', overlay: 'none' }),
  );

let root: Root;

const render = (element: ReturnType<typeof createElement>) => {
  root = createRoot();
  act(() => {
    root.render(element);
  });
  return root.container;
};

describe('Android glass reaches a sibling GlassTarget (review B1)', () => {
  beforeEach(() => {
    vi.resetModules();
    env.version = 33;
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
  });

  it('blurs the mounted target from API 31, under the token tint', async () => {
    const tree = render(shell(await load()));
    const blur = tree.queryAll((n) => n.type === 'BlurView');
    expect(blur).toHaveLength(1);
    expect(tree.queryAll((n) => n.type === 'BlurTargetView')).toHaveLength(1);
    // The target's mounted view, reached through the provider though the surface is its sibling.
    const target = blur[0]?.props.blurTarget as { current: unknown } | undefined;
    expect(target?.current).not.toBeNull();
    expect(blur[0]?.props.blurMethod).toBe('dimezisBlurViewSdk31Plus');
    expect(blur[0]?.props.intensity).toBe(20);
    const tint = tree.queryAll(
      (n) => n.type === 'YStack' && n.props.backgroundColor === '$glassChrome',
    );
    expect(tint).toHaveLength(1);
  });

  it('is the solid glass.fallback below API 31, never an unblurred tint', async () => {
    env.version = 30;
    const tree = render(shell(await load()));
    expect(tree.queryAll((n) => n.type === 'BlurView')).toHaveLength(0);
    const solid = tree.queryAll(
      (n) => n.type === 'YStack' && n.props.backgroundColor === '$glassFallback',
    );
    expect(solid).toHaveLength(1);
    expect(solid[0]?.props.borderColor).toBe('$borderSubtle');
  });

  it('is solid when no GlassTarget has mounted, so there is nothing to blur', async () => {
    const tree = render(shell(await load(), false));
    expect(tree.queryAll((n) => n.type === 'BlurView')).toHaveLength(0);
  });

  it('refuses a GlassTarget outside a GlassProvider', async () => {
    const { GlassTarget } = await load();
    // React reports the render error to the root and rethrows it from act; collect it either way.
    const errors: unknown[] = [];
    root = createRoot({ onUncaughtError: (error) => errors.push(error) });
    try {
      act(() => {
        root.render(createElement(GlassTarget, null));
      });
    } catch (error) {
      errors.push(error);
    }
    expect(errors.length).toBeGreaterThan(0);
    expect(errors[0]).toBeInstanceOf(Error);
    expect((errors[0] as Error).message).toBe('GlassTarget must sit inside a GlassProvider');
  });
});
