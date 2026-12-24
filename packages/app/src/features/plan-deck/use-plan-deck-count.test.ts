import { describe, expect, it, vi } from 'vitest';

vi.mock('@gymos/ui', () => ({ useReducedMotion: () => false }));
const { countAt } = await import('./use-plan-deck-count');

describe('a count tween (7.4: 1 − (1 − x)³)', () => {
  it('starts at the shown value, eases out and ends on the new one', () => {
    expect(countAt(100, 200, 0)).toBe(100);
    expect(countAt(100, 200, 0.5)).toBe(187.5);
    expect(countAt(100, 200, 1.4)).toBe(200);
  });
});
