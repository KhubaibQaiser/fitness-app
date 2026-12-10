import { afterEach, describe, expect, it, vi } from 'vitest';
import { gdDockHeld, releaseGdDockHold, setGdDockHold } from './gd-dock-hold';

afterEach(releaseGdDockHold);

describe('the dock hold (check-in design.md 5.22, 5.23)', () => {
  it('lets a press through when no screen holds the dock', () => {
    expect(gdDockHeld(() => undefined)).toBe(false);
  });

  it("asks the holding screen's guard, which can leave later through go", () => {
    const go = vi.fn();
    setGdDockHold({ away: true, guard: (next) => (next(), true) });
    expect(gdDockHeld(go)).toBe(true);
    expect(go).toHaveBeenCalledOnce();
  });

  it('lets go when released', () => {
    setGdDockHold({ away: true, guard: () => true });
    releaseGdDockHold();
    expect(gdDockHeld(() => undefined)).toBe(false);
  });
});
