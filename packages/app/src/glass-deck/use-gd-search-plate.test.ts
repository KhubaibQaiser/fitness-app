import { beforeEach, describe, expect, it, vi } from 'vitest';
import { gdRingFigureText } from '../../../ui/src/glass-deck/gd-ring-maths';
import { gdChipSizing } from '../../../ui/src/glass-deck/gd-search-spec';
import { render, resetRuntime } from './fake-react-test-runtime';

const mocks = vi.hoisted(() => ({ width: { value: 390 } }));

vi.mock('react-native', () => ({ useWindowDimensions: () => ({ width: mocks.width.value }) }));
vi.mock('@gymos/ui', () => ({ gdChipSizing, gdRingFigureText }));

beforeEach(() => {
  resetRuntime();
  mocks.width.value = 390;
});

const chips = [
  { id: 'all', label: 'All', count: 300 },
  { id: 'attention', label: 'Needs you', count: 1234 },
];

describe('the search plate chips (9.17, 5.2)', () => {
  it('a count of 999 or less is written whole; past it, thousands with one decimal and the exact number as the name', async () => {
    const { useGdSearchPlate } = await import('./use-gd-search-plate');
    const { items } = render(() => useGdSearchPlate(chips));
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
      expect(render(() => useGdSearchPlate(chips)).sizing.size).toBe(size);
    }
  });
});
