import { describe, expect, it } from 'vitest';
import { nextWash, type WashState } from './change-wash';

const mounted: WashState = { text: '128', count: 0 };

describe('the reduced-motion change wash', () => {
  it('does not wash on a re-render with the same value (also after hydration)', () => {
    expect(nextWash(mounted, '128', true)).toBe(mounted);
    expect(nextWash(mounted, '128', false)).toBe(mounted);
  });

  it('does not wash when reduced motion switches on and the value stays the same', () => {
    const beforeSwitch = nextWash(mounted, '128', false);
    expect(nextWash(beforeSwitch, '128', true).count).toBe(0);
  });

  it('washes once for each new value under reduced motion', () => {
    const once = nextWash(mounted, '129', true);
    expect(once).toEqual({ text: '129', count: 1 });
    expect(nextWash(once, '129', true)).toBe(once);
    expect(nextWash(once, '200', true).count).toBe(2);
  });

  it('tracks a change made with motion on, without washing it', () => {
    expect(nextWash(mounted, '129', false)).toEqual({ text: '129', count: 0 });
  });
});
