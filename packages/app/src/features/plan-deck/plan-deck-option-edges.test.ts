import { describe, expect, it } from 'vitest';
import { planDeckOptionEdges } from './plan-deck-option-edges';

const at = (scrollLeft: number, scrollWidth = 394, clientWidth = 334) =>
  planDeckOptionEdges({ scrollLeft, scrollWidth, clientWidth });

describe('where more option tabs lie (17.6, B19)', () => {
  it('fades no edge when every tab fits', () => {
    expect(at(0, 334)).toBe('tabs');
  });
  it('fades the right edge at the start', () => {
    expect(at(0)).toBe('tabs more-r');
  });
  it('fades both edges between the ends', () => {
    expect(at(30)).toBe('tabs more-l more-r');
  });
  it('fades the left edge at the end, a part pixel short of it included', () => {
    expect(at(59.5)).toBe('tabs more-l');
  });
});
