import { isValidElement, type ReactElement } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { RollingNumber as WebRollingNumber } from './rolling-number';
import { toRollColumns } from './rolling-number-columns';
import { RollingNumber as NativeRollingNumber } from './rolling-number.native';

// Each platform file is called as a plain function with its hook and host components stubbed, so
// the test reads the element tree it returns. No renderer is needed.
const state = { text: '128', columns: toRollColumns('128'), roll: true, washKey: 0, line: 20 };

vi.mock('tamagui', () => ({ Text: 'Text', XStack: 'XStack', YStack: 'YStack' }));
vi.mock('react-native', () => ({
  StyleSheet: { create: <T>(styles: T) => styles, absoluteFill: {} },
  View: 'View',
}));
vi.mock('react-native-reanimated', () => ({ default: { View: 'AnimatedView' } }));
vi.mock('./rolling-column.native', () => ({ RollingColumn: 'RollingColumn' }));
vi.mock('./use-rolling-number', () => ({ useRollingNumber: () => ({ ...state, glyph: {} }) }));
vi.mock('./use-rolling-number.native', () => ({
  useRollingNumber: () => ({ ...state, glyph: {}, washStyle: {} }),
}));

const walk = (node: unknown, found: ReactElement[] = []): ReactElement[] => {
  if (Array.isArray(node)) node.forEach((child) => walk(child, found));
  else if (isValidElement(node)) {
    found.push(node);
    const { props } = node;
    if (props !== null && typeof props === 'object' && 'children' in props) {
      walk(props.children, found);
    }
  }
  return found;
};

describe('RollingNumber in right-to-left layouts', () => {
  it('web: pins the digit row to left-to-right, in the number’s own order', () => {
    const row = walk(WebRollingNumber({ value: 128 })).find(
      ({ type, props }) =>
        type === 'XStack' &&
        props !== null &&
        typeof props === 'object' &&
        'aria-hidden' in props &&
        props['aria-hidden'] === true,
    );
    expect(row).toMatchObject({
      props: {
        direction: 'ltr',
        children: [{ key: 'd2' }, { key: 'd1' }, { key: 'd0' }],
      },
    });
  });

  it("native: the digit row's style sets direction 'ltr'", () => {
    expect(NativeRollingNumber({ value: 128 })).toMatchObject({
      type: 'View',
      props: { style: { direction: 'ltr' } },
    });
  });
});
