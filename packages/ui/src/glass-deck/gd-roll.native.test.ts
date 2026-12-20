import { Children, isValidElement, type ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('react-native', () => ({ View: 'View' }));
vi.mock('react-native-reanimated', () => ({ default: { Text: 'Animated.Text' } }));
vi.mock('./use-gd-roll', () => ({ useGdRoll: () => ({ previous: '8', dir: 'up', count: 1 }) }));
vi.mock('./use-gd-roll-motion.native', () => ({
  useGdRollMotion: () => ({ oldStyle: { opacity: 0.4 }, newStyle: { opacity: 0.6 } }),
}));

const { GdRoll } = await import('./gd-roll.native');

type Props = { children?: ReactNode; style?: unknown };
// A typed guard instead of a cast (https://react.dev/reference/react/isValidElement).
const element = (node: unknown) => {
  if (!isValidElement<Props>(node)) throw new Error('roll: expected an element');
  return node;
};

describe('native roll (shared design.md 10.4)', () => {
  it('a caller’s opacity holds over the roll’s own fades: it is laid on the clipping box', () => {
    const box = element(
      GdRoll({ value: '9', lineHeight: 20, style: { fontSize: 14, opacity: 0 } }),
    );
    expect(box.props.style).toEqual({ overflow: 'hidden', opacity: 0 });
    for (const text of Children.toArray(box.props.children).map(element))
      expect(JSON.stringify(text.props.style)).not.toMatch(/"opacity":0[,}]/);
  });

  it('with no opacity from the caller the box is only the clip', () => {
    expect(
      element(GdRoll({ value: '9', lineHeight: 20, style: { fontSize: 14 } })).props.style,
    ).toEqual({
      overflow: 'hidden',
    });
  });
});
