import { act, createElement } from 'react';
import { createRoot, type Root } from 'test-renderer';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('react-native', async () => (await import('./blur-test-mocks')).reactNativeMock(() => 0));

Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true);

// The web and iOS file (Metro picks `.android.tsx` on Android only).
const { GlassTarget } = await import('./blur-target');
const { GlassProvider } = await import('./blur-provider');

let root: Root;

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

describe('GlassTarget on web and iOS keeps the Android rules (review NB2)', () => {
  afterEach(() => {
    act(() => {
      root.unmount();
    });
  });

  it('renders the flex view inside a provider', () => {
    expect(errorsOf(createElement(GlassProvider, null, createElement(GlassTarget, null)))).toEqual(
      [],
    );
    expect(root.container.queryAll((n) => n.type === 'View')).toHaveLength(1);
  });

  it('refuses to render outside a GlassProvider', () => {
    expect(errorsOf(createElement(GlassTarget, null))).toEqual([
      'GlassTarget must sit inside a GlassProvider',
    ]);
  });

  it('refuses a second target under one provider', () => {
    const two = createElement(
      GlassProvider,
      null,
      createElement(GlassTarget, { key: 'a' }),
      createElement(GlassTarget, { key: 'b' }),
    );
    expect(errorsOf(two)).toEqual([
      'GlassProvider holds one GlassTarget: nest a GlassProvider per scrolling area',
    ]);
  });
});
