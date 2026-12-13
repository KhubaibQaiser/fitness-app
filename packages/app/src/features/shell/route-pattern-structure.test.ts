import { describe, expect, it, vi } from 'vitest';
import { getAppRouteChromePolicy } from './route-chrome-policy';
import { fillRouteIds } from './route-ids-fill';
import { breadcrumbs, matchRoute, ROUTE_MAP } from './route-map';
import { shellDockActive } from './shell-dock-active';

// The dock's items read only their ids here; @gymos/ui's index loads React Native.
vi.mock('@gymos/ui', () => ({}));

// ADR-0028 W4-shell: the web shell draws its structure from the route's pattern, which the `@chrome` slot names
// at build, and fills in ids from the URL in leaves. Every slot pattern, the catch-all included.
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
    ['/clients/new', '/clients', 'old', false, 'New client', [C, 'New client']],
    ['/clients/[clientId]', '/clients', 'deck', true, null, [C, null]],
    ['/clients/[clientId]/journey', '/clients', 'deck', true, 'Journey', [C, null, 'Journey']],
    ['/clients/[clientId]/history', '/clients', 'deck', true, 'History', [C, null, 'History']],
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
    ['/clients/[clientId]/vitals/new', '/clients', 'old', false, 'Vitals', [C, null, 'Vitals']],
    ['/clients/[clientId]/goal/new', '/clients', 'old', false, 'Goal', [C, null, 'Goal']],
    [
      '/clients/[clientId]/dietary',
      '/clients',
      'old',
      false,
      'Dietary profile',
      [C, null, 'Dietary profile'],
    ],
    ['/clients/[clientId]/plan', '/clients', 'old', false, 'Plan editor', [C, null, 'Plan editor']],
    ['/tools', '/tools', 'deck', true, 'Tools', []],
    [
      '/tools/meals',
      '/tools',
      'old',
      true,
      'How meals are planned',
      ['Tools', 'How meals are planned'],
    ],
    ['/tools/targets', '/tools', 'old', true, 'How targets work', ['Tools', 'How targets work']],
    ['/settings', '/settings', 'deck', true, 'Account', []],
    [
      '/settings/meal-planner',
      '/settings',
      'old',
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
    // The coach 404 (the slot's catch-all, and its default): no dock item, the Glass Deck 404, no bars.
    ['/[...missing]', null, 'deck', true, undefined, []],
  ] as const)(
    '%s: dock %s, %s frame, tab bar %s, title %s',
    (pattern, dock, frame, tabBar, title, crumbs) => {
      expect(structure(pattern)).toEqual({ dock, frame, tabBar, title, crumbs });
    },
  );

  it('covers every route of the map', () => {
    // The table above names these; a new route needs a row there and a slot page (chrome-slot-pages.test.ts).
    expect(ROUTE_MAP).toHaveLength(20);
  });
});

// The pattern gives what the URL gave before W4-shell, once the leaf fills in the ids.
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
    expect(fillRouteIds(breadcrumbs(pattern), ids)).toEqual(breadcrumbs(url));
  });
});

describe('the crumbs while the ids are unknown (the static shell)', () => {
  it('links a crumb that needs an id to the tab root, never to a malformed address', () => {
    expect(fillRouteIds(breadcrumbs('/clients/[clientId]/vitals/new'), {})).toEqual([
      { href: '/clients', label: 'Clients' },
      { href: '/clients', label: null },
      { href: '/clients', label: 'Vitals' },
    ]);
  });
});
