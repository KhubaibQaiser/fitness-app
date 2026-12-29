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

/**
 * A shell as F6 builds it: the provider around the content (the target) and its chrome, side by side.
 * `targets` are the keys of the targets to mount; a new key remounts the target in one commit.
 */
const shell = (
  { GlassProvider, GlassTarget, GlassSurface }: Loaded,
  targets: string[] = ['content'],
) =>
  createElement(
    GlassProvider,
    null,
    ...targets.map((key) => createElement(GlassTarget, { key }, createElement('Text', null, key))),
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

const rerender = (element: ReturnType<typeof createElement>) => {
  act(() => {
    root.render(element);
  });
  return root.container;
};

const blurTargetOf = (tree: Root['container']) => {
  const target: unknown = tree.queryAll((n) => n.type === 'BlurView')[0]?.props.blurTarget;
  if (typeof target === 'object' && target !== null && 'current' in target) return target;
  return undefined;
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
    const target = blurTargetOf(tree);
    expect(target?.current).toBeDefined();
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
    const tree = render(shell(await load(), []));
    expect(tree.queryAll((n) => n.type === 'BlurView')).toHaveLength(0);
  });

  it('hands the surface a new target when the target remounts in one commit (review NB1)', async () => {
    const loaded = await load();
    const before = blurTargetOf(render(shell(loaded, ['a'])));
    const first = before?.current;
    const after = blurTargetOf(rerender(shell(loaded, ['b'])));
    // expo-blur re-resolves only when `blurTarget.current` differs from the previous props' value.
    expect(after).not.toBe(before);
    expect(after?.current).toBeDefined();
    expect(after?.current).not.toBeNull();
    expect(after?.current).not.toBe(first);
    expect(before?.current).toBe(first);
  });

  it('turns solid when the target unmounts (review NB2)', async () => {
    const loaded = await load();
    render(shell(loaded));
    const tree = rerender(shell(loaded, []));
    expect(tree.queryAll((n) => n.type === 'BlurView')).toHaveLength(0);
    expect(
      tree.queryAll((n) => n.type === 'YStack' && n.props.backgroundColor === '$glassFallback'),
    ).toHaveLength(1);
  });

  it('refuses a GlassTarget outside a GlassProvider', async () => {
    const { GlassTarget } = await load();
    expect(errorsOf(createElement(GlassTarget, null))).toEqual([
      'GlassTarget must sit inside a GlassProvider',
    ]);
  });

  it('refuses a second GlassTarget under one provider (review NB1)', async () => {
    expect(errorsOf(shell(await load(), ['a', 'b']))).toEqual([
      'GlassProvider holds one GlassTarget: nest a GlassProvider per scrolling area',
    ]);
  });
});

/** The messages of the errors a render throws. React reports them to the root and rethrows from act. */
const errorsOf = (element: ReturnType<typeof createElement>): string[] => {
  const errors = new Set<string>();
  const collect = (error: unknown) =>
    errors.add(error instanceof Error ? error.message : String(error));
  root = createRoot({ onUncaughtError: collect });
  try {
    act(() => {
      root.render(element);
    });
  } catch (error) {
    collect(error);
  }
  return [...errors];
};
