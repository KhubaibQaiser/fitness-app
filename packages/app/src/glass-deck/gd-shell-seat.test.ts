import { describe, expect, it } from 'vitest';
import { gdShellSeat } from './gd-shell-seat';

describe('whether the navigation enters (shared 9.33)', () => {
  const first = gdShellSeat(null, { key: 1, sidebar: true, another: false });
  it('enters with its screen', () => {
    expect(first.enters).toBe(true);
  });
  it('crossing 1024 while a screen is open plays no entrance, in either direction', () => {
    const crossed = gdShellSeat(first, { key: 1, sidebar: false, another: false });
    expect(crossed.enters).toBe(false);
    expect(gdShellSeat(crossed, { key: 1, sidebar: true, another: false }).enters).toBe(false);
  });
  it('enters again when the screen enters again', () => {
    const crossed = gdShellSeat(first, { key: 1, sidebar: false, another: false });
    expect(gdShellSeat(crossed, { key: 2, sidebar: false, another: false }).enters).toBe(true);
  });
  it('a screen that takes over from another that showed the navigation does not bring it in again', () => {
    const next = gdShellSeat(null, { key: 0, sidebar: true, another: true });
    expect(next.enters).toBe(false);
    // Later renders of the same screen do not change that, whatever is live by then.
    expect(gdShellSeat(next, { key: 0, sidebar: true, another: false }).enters).toBe(false);
    expect(gdShellSeat(next, { key: 1, sidebar: true, another: false }).enters).toBe(true);
  });
});
