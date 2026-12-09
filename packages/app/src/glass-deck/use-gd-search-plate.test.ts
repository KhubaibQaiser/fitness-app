import { beforeEach, describe, expect, it, vi } from 'vitest';
import { gdRingFigureText } from '../../../ui/src/glass-deck/gd-ring-maths';
import { gdChipSizing, gdPlateShadow } from '../../../ui/src/glass-deck/gd-search-spec';
import { render, resetRuntime } from './fake-react-test-runtime';

const mocks = vi.hoisted(() => ({ width: { value: 390 }, reduced: { value: false } }));

vi.mock('react-native', () => ({ useWindowDimensions: () => ({ width: mocks.width.value }) }));
vi.mock('@gymos/ui', () => ({
  gdChipSizing,
  gdRingFigureText,
  gdPlateShadow,
  useGlassDeckMode: () => 'dark',
  useReducedMotion: () => mocks.reduced.value,
}));

beforeEach(() => {
  resetRuntime();
  mocks.width.value = 390;
  mocks.reduced.value = false;
});

const chips = [
  { id: 'all', label: 'All', count: 300 },
  { id: 'attention', label: 'Needs you', count: 1234 },
];

describe('the search plate chips (9.17, 5.2)', () => {
  it('a count of 999 or less is written whole; past it, thousands with one decimal and the exact number as the name', async () => {
    const { useGdSearchPlate } = await import('./use-gd-search-plate');
    const { items } = render(() => useGdSearchPlate(chips, false));
    expect(items).toEqual([
      { id: 'all', label: 'All', count: '300' },
      { id: 'attention', label: 'Needs you', count: '1.2k', name: 'Needs you, 1234' },
    ]);
  });
  it('sizes the chips by the window width', async () => {
    const { useGdSearchPlate } = await import('./use-gd-search-plate');
    for (const [width, size] of [
      [390, 13],
      [340, 12],
      [1100, 13],
      [1440, 14],
    ] as const) {
      mocks.width.value = width;
      resetRuntime();
      expect(render(() => useGdSearchPlate(chips, false)).sizing.size).toBe(size);
    }
  });
  it('gives the plate its shadow for the theme: none at rest, the far shadow pinned, a cut under reduced motion', async () => {
    const { useGdSearchPlate } = await import('./use-gd-search-plate');
    expect(render(() => useGdSearchPlate(chips, false)).shadow.boxShadow).toBe('none');
    resetRuntime();
    expect(render(() => useGdSearchPlate(chips, true)).shadow).toEqual(
      gdPlateShadow('dark', true, false),
    );
    mocks.reduced.value = true;
    resetRuntime();
    expect(render(() => useGdSearchPlate(chips, true)).shadow.transition).toBe('none');
  });
});
