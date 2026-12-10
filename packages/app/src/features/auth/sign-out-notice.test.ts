import { describe, expect, it } from 'vitest';
import {
  clearUnconfirmedSignOut,
  isSignOutUnconfirmed,
  noteUnconfirmedSignOut,
} from './sign-out-notice';

describe('the one-time sign-out notice', () => {
  it('is shown once: set by the sign-out, gone once the sign-in screen has shown it', () => {
    expect(isSignOutUnconfirmed()).toBe(false);
    noteUnconfirmedSignOut();
    expect(isSignOutUnconfirmed()).toBe(true);
    clearUnconfirmedSignOut();
    expect(isSignOutUnconfirmed()).toBe(false);
  });
});
