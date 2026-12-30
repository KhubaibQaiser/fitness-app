import { Children, isValidElement, type ReactNode } from 'react';
import { describe, expect, expectTypeOf, it, vi } from 'vitest';
import type * as Web from './gd-search-plate';
import type * as Native from './gd-search-plate.native';

vi.mock('react-native', () => ({ View: 'View' }));
vi.mock('@gymos/platform', () => ({ GlassDeckSurface: 'GlassDeckSurface' }));
vi.mock('@gymos/ui', () => ({
  GD_SEARCH: { plate: { radius: 24, padding: 4, gap: 4, zIndex: 5 } },
  GdFarPlate: 'GdFarPlate',
  gdPlateHeight: () => 92,
}));
vi.mock('../gd-search-well/gd-search-well', () => ({ GdSearchWell: 'GdSearchWell' }));
vi.mock('../gd-segmented/gd-segmented', () => ({ GdSegmented: 'GdSegmented' }));
vi.mock('./use-gd-search-plate', () => ({
  useGdSearchPlate: () => ({ sizing: { padX: 12, gap: 4, size: 14 }, items: [], shadow: {} }),
}));

const { GdSearchPlate } = await import('./gd-search-plate.native');

type Props = { children?: ReactNode; style?: unknown };
// A typed guard instead of a cast (https://react.dev/reference/react/isValidElement).
const element = (node: unknown) => {
  if (!isValidElement<Props>(node)) throw new Error('plate: expected an element');
  return node;
};
const glassOf = (pinned: boolean) => {
  const plate = element(
    GdSearchPlate({
      look: 'glass',
      chips: [],
      chip: 'all',
      onChip: () => undefined,
      chipsLabel: 'Filter',
      pinned,
      value: '',
      onChangeText: () => undefined,
      onSubmit: () => undefined,
      listId: 'list',
    }),
  );
  const layer = element(Children.toArray(plate.props.children)[0]);
  return element(Children.toArray(layer.props.children)[0]);
};

// A `.native` file replaces its web file on the phone, so it must export all the web file offers
// (https://vitest.dev/api/expect-typeof.html).
it('gd-search-plate.native exports what the web file does', () => {
  expectTypeOf<typeof Native>().toExtend<typeof Web>();
});

describe('native search plate glass (shared design.md 9.17)', () => {
  it('pinned, the near glass drops its own drop shadow, so only the plate’s far shadow layer shows', () => {
    const glass = glassOf(true);
    expect(glass.type).toBe('GlassDeckSurface');
    expect(glass.props.style).toEqual({ position: 'absolute', inset: 0, boxShadow: [] });
  });

  it('at rest it is the far plate', () => {
    expect(glassOf(false).type).toBe('GdFarPlate');
  });
});
