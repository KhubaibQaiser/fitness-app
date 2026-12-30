import { Children, isValidElement, type ReactNode } from 'react';
import { describe, expect, expectTypeOf, it, vi } from 'vitest';
import type * as Web from './sky';
import type * as Native from './sky.native';

vi.mock('react-native', () => ({
  View: 'View',
  Image: 'Image',
  StyleSheet: { absoluteFill: { position: 'absolute', inset: 0 } },
}));
vi.mock('../grain.png', () => ({ default: 1 }));
vi.mock('./components/sky-pool.native', () => ({ SkyPool: 'SkyPool' }));
vi.mock('./components/sky-vignette.native', () => ({ SkyVignette: 'SkyVignette' }));
vi.mock('../use-glass-deck-mode', () => ({ useGlassDeckMode: () => 'dark' }));
vi.mock('./use-sky-scene.native', () => ({
  useSkyScene: () => ({
    width: 390,
    height: 844,
    colors: { base: '#000', vig: '#111' },
    strength: { poolA: 1, grainA: 0.1 },
    places: { sun: { x: 0, y: 0 }, cool: { x: 1, y: 1 } },
    pools: { sun: '#f00', cool: '#00f' },
    radius: 100,
  }),
}));

const { GlassDeckSky } = await import('./sky.native');

type Props = { children?: ReactNode; testID?: string; style?: unknown };
// A typed guard instead of a cast (https://react.dev/reference/react/isValidElement).
const element = (node: unknown) => {
  if (!isValidElement<Props>(node)) throw new Error('sky: expected an element');
  return node;
};
const layers = (veil?: boolean | 'inbox') =>
  Children.toArray(
    element(veil === undefined ? GlassDeckSky({}) : GlassDeckSky({ veil })).props.children,
  ).map(element);
const kinds = (veil?: boolean | 'inbox') => layers(veil).map((l) => l.props.testID ?? l.type);

// A `.native` file replaces its web file on the phone, so it must take what the web file does
// (https://vitest.dev/api/expect-typeof.html).
it('sky.native exports what the web file does', () => {
  expectTypeOf<typeof Native>().toExtend<typeof Web>();
});

describe('native sky veil (clients design.md 3.6)', () => {
  it('draws the top vignette and no veil by default, as before', () => {
    expect(kinds()).toEqual(['SkyPool', 'SkyPool', 'SkyVignette', 'View']);
  });

  it('lays the untuned veil between the pools and the grain in place of the vignette', () => {
    for (const veil of [true, 'inbox'] as const) {
      expect(kinds(veil)).toEqual(['SkyPool', 'SkyPool', 'sky-veil', 'View']);
      expect(layers(veil)[2]?.props.style).toEqual([
        { position: 'absolute', inset: 0 },
        { backgroundColor: 'rgba(10,35,41,.62)' },
      ]);
    }
  });
});
