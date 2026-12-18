import { describe, expect, it, vi } from 'vitest';
import { getAppRouteChromePolicy } from './route-chrome-policy';
import { shellDockActive } from './shell-dock-active';

// The dock's items read only their ids here; @gymos/ui's index loads React Native.
vi.mock('@gymos/ui', () => ({}));

describe('the 404 in the shell (inbox design.md 5.12)', () => {
  it('owns the viewport on a path no route matches: no old top bar or tab bar frame', () => {
    for (const path of ['/nope', '/clients/c1/nope', '/tools/x/y'])
      expect(getAppRouteChromePolicy(path).fullViewport).toBe(true);
  });
  it('names no dock item there, even under a dock item’s path', () => {
    for (const path of ['/nope', '/clients/c1/nope', '/notifications/x', '/settings/a/b'])
      expect(shellDockActive(path)).toBeNull();
  });
  it('keeps the route’s item everywhere else', () => {
    expect(shellDockActive('/')).toBe('/');
    expect(shellDockActive('/clients/c1/progress')).toBe('/clients');
    expect(shellDockActive('/notifications')).toBe('/notifications');
    expect(shellDockActive('/settings/meal-planner')).toBe('/settings');
  });
});
