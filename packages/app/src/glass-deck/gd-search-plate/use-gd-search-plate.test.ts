import { beforeEach, describe, expect, it, vi } from 'vitest';
import { gdRingFigureText } from '../../../../ui/src/glass-deck/gd-ring-maths';
import { gdChipSizing, gdPlateShadowWith } from '../../../../ui/src/glass-deck/gd-search-spec';
import { gdVar } from '../../../../ui/src/glass-deck/web-vars';
import { render, resetRuntime } from '../fake-react-test-runtime';

const mocks = vi.hoisted(() => ({ width: { value: 390 }, reduced: { value: false } }));

vi.mock('react-native', () => ({ useWindowDimensions: () => ({ width: mocks.width.value }) }));
vi.mock('@gymos/ui', () => ({
  gdChipSizing,
  gdRingFigureText,
  gdPlateShadowWith,
  useGdColors: () => ({ shadow: gdVar('shadow') }),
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
  { id: 'new', label: 'New', count: 0 },
];

describe('the search plate chips (9.17, 5.2)', () => {
  it('a count of 999 or less is written whole; past it, thousands with one decimal and the exact number as the name', async () => {
    const { useGdSearchPlate } = await import('./use-gd-search-plate');
    const { items } = render(() => useGdSearchPlate(chips, false, 'all', false));
    expect(items).toEqual([
      { id: 'all', label: 'All', count: '300' },
      { id: 'attention', label: 'Needs you', count: '1.2k', name: 'Needs you, 1234' },
      { id: 'new', label: 'New', count: '0', dim: true },
    ]);
  });
  it('a zero chip is not dimmed while it is the chosen one, nor while the counts are hidden', async () => {
    const { useGdSearchPlate } = await import('./use-gd-search-plate');
    expect(render(() => useGdSearchPlate(chips, false, 'new', false)).items[2]).toEqual({
      id: 'new',
      label: 'New',
      count: '0',
    });
    expect(
      render(() => useGdSearchPlate(chips, false, 'all', true)).items.some((i) => i.dim === true),
    ).toBe(false);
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
      expect(render(() => useGdSearchPlate(chips, false, 'all', false)).sizing.size).toBe(size);
    }
  });
  it('gives the plate its shadow: none at rest, the far shadow (a theme variable) pinned, a cut under reduced motion', async () => {
    const { useGdSearchPlate } = await import('./use-gd-search-plate');
    expect(render(() => useGdSearchPlate(chips, false, 'all', false)).shadow.boxShadow).toBe(
      'none',
    );
    resetRuntime();
    expect(render(() => useGdSearchPlate(chips, true, 'all', false)).shadow).toEqual({
      boxShadow: 'var(--gd-shadow)',
      transition: 'box-shadow 240ms ease',
    });
    mocks.reduced.value = true;
    resetRuntime();
    expect(render(() => useGdSearchPlate(chips, true, 'all', false)).shadow.transition).toBe(
      'none',
    );
  });
});
