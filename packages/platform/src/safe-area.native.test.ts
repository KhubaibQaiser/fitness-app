import { act, createElement } from 'react';
import { createRoot } from 'test-renderer';
import { expect, it, vi } from 'vitest';
import { useSafeAreaInsets, type SafeAreaInsets } from './safe-area.native';

const readInsets = vi.hoisted(() => vi.fn<() => SafeAreaInsets>());

vi.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: readInsets,
}));

function SafeAreaProbe() {
  return createElement('output', { insets: useSafeAreaInsets() });
}

it('passes each native inset through on the first render and after it changes', () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const root = createRoot();
  const renderInsets = (insets: SafeAreaInsets): unknown => {
    readInsets.mockReturnValue(insets);
    act(() => root.render(createElement(SafeAreaProbe)));
    return root.container.queryAll((node) => node.type === 'output')[0]?.props.insets;
  };

  try {
    const portrait = { top: 53, right: 0, bottom: 31, left: 0 };
    expect(renderInsets(portrait)).toEqual(portrait);
    const landscape = { top: 0, right: 48, bottom: 19, left: 46 };
    expect(renderInsets(landscape)).toEqual(landscape);
  } finally {
    act(() => root.unmount());
    vi.unstubAllGlobals();
  }
});
