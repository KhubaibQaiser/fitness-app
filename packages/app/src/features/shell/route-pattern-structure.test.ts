import { describe, expect, it, vi } from 'vitest';
import { getAppRouteChromePolicy } from './route-chrome-policy';
import { breadcrumbs, matchRoute, ROUTE_MAP } from './route-map';
import { shellDockActive } from './shell-dock-active';

// The dock's items read only their ids here; @gymos/ui's index loads React Native.
vi.mock('@gymos/ui', () => ({}));

// ADR-0028 W4-shell v2: each route pattern's shell structure. The frame is the route group the pattern's page sits
// in (route-group-frames.test.tsx checks the folders against `fullViewport`); the rest is read from the URL in leaves.
// Every route pattern, the catch-all included.
const structure = (pattern: string) => {
  const chrome = getAppRouteChromePolicy(pattern);
  return {
    dock: shellDockActive(pattern),
    frame: chrome.fullViewport ? 'deck' : 'old',
    tabBar: chrome.allowMobileTabBar,
    title: matchRoute(pattern)?.label,
    crumbs: breadcrumbs(pattern).map(({ label }) => label),
  };
};

const C = 'Clients';
describe('the shell structure of each route pattern', () => {
  it.each([
    ['/', '/', 'deck', true, 'Today', []],
    ['/notifications', '/notifications', 'deck', true, 'Inbox', ['Today', 'Inbox']],
    ['/clients', '/clients', 'deck', true, C, []],
    ['/clients/new', '/clients', 'deck', false, 'New client', [C, 'New client']],
    ['/clients/[clientId]', '/clients', 'deck', true, null, [C, null]],
    ['/clients/[clientId]/progress', '/clients', 'deck', true, 'Progress', [C, null, 'Progress']],
    [
      '/clients/[clientId]/meal-plan',
      '/clients',
      'deck',
      true,
      'Meal plan',
      [C, null, 'Meal plan'],
    ],
    ['/clients/[clientId]/check-in', '/clients', 'deck', false, 'Check-in', [C, null, 'Check-in']],
    [
      '/clients/[clientId]/check-ins/[checkInId]',
      '/clients',
      'deck',
      false,
      'Check-in',
      [C, null, 'Check-in'],
    ],
    [
      '/clients/[clientId]/vitals/new',
      '/clients',
      'deck',
      false,
      'Weigh-in and vitals',
      [C, null, 'Weigh-in and vitals'],
    ],
    ['/clients/[clientId]/goal/new', '/clients', 'deck', false, 'Goal', [C, null, 'Goal']],
    [
      '/clients/[clientId]/dietary',
      '/clients',
      'deck',
      false,
      'Dietary profile',
      [C, null, 'Dietary profile'],
    ],
    [
      '/clients/[clientId]/plan',
      '/clients',
      'deck',
      false,
      'Plan editor',
      [C, null, 'Plan editor'],
    ],
    [
      '/clients/[clientId]/plan/classic',
      '/clients',
      'old',
      false,
      'Classic plan editor',
      [C, null, 'Plan editor', 'Classic plan editor'],
    ],
    ['/tools', '/tools', 'deck', true, 'Tools', []],
    [
      '/tools/meals',
      '/tools',
      'deck',
      true,
      'How meals are planned',
      ['Tools', 'How meals are planned'],
    ],
    ['/tools/targets', '/tools', 'deck', true, 'How targets work', ['Tools', 'How targets work']],
    ['/settings', '/settings', 'deck', true, 'Account', []],
    [
      '/settings/meal-planner',
      '/settings',
      'deck',
      true,
      'Meal planner',
      ['Account', 'Meal planner'],
    ],
    [
      '/settings/nutrition',
      '/settings',
      'old',
      true,
      'How targets work',
      ['Tools', 'Account', 'How targets work'],
    ],
    // The coach 404 (the catch-all): no dock item, the Glass Deck 404, no bars.
    ['/[...missing]', null, 'deck', true, undefined, []],
  ] as const)(
    '%s: dock %s, %s frame, tab bar %s, title %s',
    (pattern, dock, frame, tabBar, title, crumbs) => {
      expect(structure(pattern)).toEqual({ dock, frame, tabBar, title, crumbs });
    },
  );

  it('covers every route of the map', () => {
    // The table above names these; a new route needs a row there and a page in its group (route-group-frames.test.tsx).
    // 22: Progress (web) and native's Journey and History until PR D (O406), which have no row on web.
    expect(ROUTE_MAP).toHaveLength(22);
  });
});

// A pattern and its URL draw the same shell, so the frame a group gives a pattern is the one its URLs need.
const ids: Record<string, string> = { clientId: 'c1', checkInId: 'k9' };
const urlOf = (pattern: string) =>
  pattern.replace(/\[([^\]]+)\]/g, (_, key: string) => ids[key] ?? '');

describe('a pattern and its URL draw the same shell', () => {
  it.each(ROUTE_MAP.map(({ pattern }) => [pattern]))('%s', (pattern) => {
    const url = urlOf(pattern);
    const { pathname: _p, ...fromPattern } = getAppRouteChromePolicy(pattern);
    const { pathname: _u, ...fromUrl } = getAppRouteChromePolicy(url);
    expect(fromPattern).toEqual(fromUrl);
    expect(shellDockActive(pattern)).toBe(shellDockActive(url));
    expect(matchRoute(pattern)?.label).toBe(matchRoute(url)?.label);
  });
});
