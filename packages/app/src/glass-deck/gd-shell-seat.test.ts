import { describe, expect, it } from 'vitest';
import { gdShellSeat } from './gd-shell-seat';

describe('whether the navigation enters (shared 9.33)', () => {
  const first = gdShellSeat(null, true);
  it('enters when the shell first seats it', () => {
    expect(first.enters).toBe(true);
    // A later render at the same width changes nothing: the entrance it is playing is not cut.
    expect(gdShellSeat(first, true).enters).toBe(true);
  });
  it('does not enter when the window crosses 1024, in either direction, nor after', () => {
    const crossed = gdShellSeat(first, false);
    expect(crossed.enters).toBe(false);
    expect(gdShellSeat(crossed, true).enters).toBe(false);
    expect(gdShellSeat(gdShellSeat(crossed, true), true).enters).toBe(false);
  });
});
