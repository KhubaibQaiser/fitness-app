import { describe, expect, it } from 'vitest';
import { SESSION_HINT_COOKIE } from './session-hint';

describe('SESSION_HINT_COOKIE', () => {
  // Browsers hold cookies by name: renaming it signs every web session's hint out.
  it('is the cookie name the API sets and the web client reads', () => {
    expect(SESSION_HINT_COOKIE).toBe('gymos_hint');
  });
});
