import { describe, expect, it } from 'vitest';
import { listRowTiming } from './list-row-timing';

describe('list-row motion timing (F5e, O74)', () => {
  it('leaves at fast with exit easing and closes the gap at base with standard easing', () => {
    expect(listRowTiming(false)).toEqual({
      exit: { ms: 140, easing: 'exit' },
      move: { ms: 220, easing: 'standard' },
    });
  });

  it('snaps the rows under reduced motion, keeping a 120 ms fade on the leaving row', () => {
    expect(listRowTiming(true)).toEqual({ exit: { ms: 120, easing: 'exit' }, move: null });
  });
});
