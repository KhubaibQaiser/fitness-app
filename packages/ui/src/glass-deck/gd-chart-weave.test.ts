import { describe, expect, it } from 'vitest';
import { gdWeavePaths } from './gd-chart-weave';

describe('gdWeavePaths (client page 5.8, the weave)', () => {
  it('crosses the two threads at every completed check-in and swaps them on every span', () => {
    expect(gdWeavePaths({ nodes: [0, 50, 100], gaps: [], tail: null })).toEqual({
      a: 'M0.00 7Q25.00 -1 50.00 7M50.00 7Q75.00 15 100.00 7',
      b: 'M0.00 7Q25.00 15 50.00 7M50.00 7Q75.00 -1 100.00 7',
      faint: '',
    });
  });

  it('draws a skipped check-in between two as one flat faint line, and the overdue tail to today', () => {
    expect(gdWeavePaths({ nodes: [0, 40, 80], gaps: [20], tail: 95 })).toEqual({
      a: 'M40.00 7Q60.00 15 80.00 7',
      b: 'M40.00 7Q60.00 -1 80.00 7',
      faint: 'M0.00 7L40.00 7M80.00 7L95.00 7',
    });
  });

  it('draws nothing under two completed check-ins, except the overdue tail from the one there is', () => {
    expect(gdWeavePaths({ nodes: [], gaps: [], tail: 90 })).toBeNull();
    expect(gdWeavePaths({ nodes: [30], gaps: [], tail: null })).toBeNull();
    expect(gdWeavePaths({ nodes: [30], gaps: [], tail: 90 })).toEqual({
      a: '',
      b: '',
      faint: 'M30.00 7L90.00 7',
    });
  });
});
