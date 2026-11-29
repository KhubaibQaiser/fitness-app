import type { ReactElement } from 'react';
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

type Element = ReactElement<Record<string, unknown> & { children?: unknown }>;

const walk = (node: unknown, found: Element[] = []): Element[] => {
  if (Array.isArray(node)) node.forEach((child) => walk(child, found));
  else if (node !== null && typeof node === 'object' && 'props' in node) {
    found.push(node as Element);
    walk((node as Element).props.children, found);
  }
  return found;
};

describe('RollingNumber in right-to-left layouts', () => {
  it('web: pins the digit row to left-to-right, in the number’s own order', () => {
    const row = walk(WebRollingNumber({ value: 128 })).find(
      (element) => element.type === 'XStack' && element.props['aria-hidden'] === true,
    );
    expect(row?.props.direction).toBe('ltr');
    expect((row?.props.children as Element[]).map((element) => element.key)).toEqual([
      'd2',
      'd1',
      'd0',
    ]);
  });

  it('native: pins the digit row to left-to-right even when I18nManager.isRTL', () => {
    const root = NativeRollingNumber({ value: 128 }) as Element;
    expect(root.type).toBe('View');
    expect((root.props.style as { direction?: string }).direction).toBe('ltr');
  });
});
