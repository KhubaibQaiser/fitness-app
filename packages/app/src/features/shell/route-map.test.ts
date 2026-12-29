import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it, vi } from 'vitest';
import { coachTabStack } from './coach-shell';
import { navTransition, navTransitionTypes } from './nav-transition';
import { paletteOptions } from './palette-options';
import { activeNavHref, PRIMARY_NAV } from './primary-nav';
import { getAppRouteChromePolicy, ownsViewport } from './route-chrome-policy';
import {
  breadcrumbs,
  matchRoute,
  oneHrefPerRoute,
  parentHref,
  ROUTE_MAP,
  routePath,
  routeTitle,
} from './route-map';
import { BAR_MEDIA, locksPortrait, webShellNav } from './shell-layout';

// The kit's barrel pulls react-native, which vitest can't parse; these are O8's width edges as it exports them.
// The coach shell's tokens come along with its tab map; their values are coach-shell.test.ts's.
vi.mock('@gymos/ui', () => ({
  TABLET_RANGE_MIN_PX: 744,
  DESKTOP_RANGE_MIN_PX: 1200,
  GD_DOCK: { phone: {} },
  GD_MS: {},
  gdDockBadge: () => null,
  gdInboxName: () => 'Inbox',
}));

const repo = fileURLToPath(new URL('../../../../../', import.meta.url));

/** Every route file under an app directory, as `{ url, file }` with Expo Router / Next groups dropped. */
const routeFiles = (appDir: string, isRoute: (name: string) => boolean, strip: RegExp) => {
  const root = join(repo, appDir);
  const walk = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((d) =>
      d.isDirectory() ? walk(join(dir, d.name)) : isRoute(d.name) ? [join(dir, d.name)] : [],
    );
  return walk(root).map((file) => {
    const parts = relative(root, file).split(sep);
    const url = parts
      .filter((p) => !/^\(.*\)$/.test(p))
      .map((p) => p.replace(strip, ''))
      .filter(Boolean)
      .join('/');
    return { url: `/${url}`, file: relative(root, file) };
  });
};

const webPages = routeFiles('apps/web/app', (n) => n === 'page.tsx', /^page\.tsx$/);
const nativeRoutes = routeFiles(
  'apps/mobile/app',
  (n) => n.endsWith('.tsx') && !n.startsWith('_') && !n.startsWith('+'),
  /(^index)?\.tsx$/,
);
const webRedirects = readFileSync(join(repo, 'apps/web/next.config.mjs'), 'utf8');

describe('navigation config', () => {
  it('has the four web places, Today and Account labelled', () => {
    expect(PRIMARY_NAV.map(({ href, label }) => [href, label])).toEqual([
      ['/', 'Today'],
      ['/clients', 'Clients'],
      ['/tools', 'Tools'],
      ['/settings', 'Account'],
    ]);
  });

  it.each([
    ['/', '/'],
    ['/notifications', '/'],
    ['/clients', '/clients'],
    ['/clients/new', '/clients'],
    ['/clients/c1', '/clients'],
    ['/clients/c1/plan', '/clients'],
    ['/clients/c1/check-ins/k1', '/clients'],
    ['/tools', '/tools'],
    ['/tools/meals', '/tools'],
    ['/tools/targets', '/tools'],
    ['/settings', '/settings'],
    ['/settings/meal-planner', '/settings'],
    ['/login', null],
    ['/clientsx', null],
  ])('makes %s active under %s', (pathname, tab) => {
    expect(activeNavHref(pathname)).toBe(tab);
    expect(getAppRouteChromePolicy(pathname).activeHref).toBe(tab);
  });

  it('agrees with the route map’s Active column on every row', () => {
    for (const { pattern, tab } of ROUTE_MAP) {
      const landsOn = pattern === '/settings/nutrition' ? '/tools/targets' : pattern;
      expect(activeNavHref(landsOn.replace(/\[\w+\]/g, 'x')), pattern).toBe(tab);
    }
  });
});

describe('which routes hide the tab bar', () => {
  const tasks = [
    '/clients/new',
    '/clients/c1/check-in',
    '/clients/c1/check-ins/k1',
    '/clients/c1/vitals/new',
    '/clients/c1/goal/new',
    '/clients/c1/dietary',
    '/clients/c1/plan',
  ];
  const reads = [
    '/',
    '/notifications',
    '/clients',
    '/clients/c1',
    '/clients/c1/progress',
    '/clients/c1/meal-plan',
    '/tools',
    '/tools/meals',
    '/tools/targets',
    '/settings',
    '/settings/meal-planner',
  ];

  it.each(tasks)('hides it on the task screen %s', (pathname) => {
    expect(getAppRouteChromePolicy(pathname).allowMobileTabBar).toBe(false);
  });

  it.each(reads)('keeps it on the read screen %s', (pathname) => {
    expect(getAppRouteChromePolicy(pathname).allowMobileTabBar).toBe(true);
  });
});

describe('route map (section 7)', () => {
  it.each(ROUTE_MAP.filter((r) => !r.nativeOnly).map((r) => [r.pattern]))(
    'resolves %s on web',
    (pattern) => {
      expect(webPages.map((p) => p.url)).toContain(pattern);
    },
  );

  it.each(ROUTE_MAP.filter((r) => !r.webOnly).map((r) => [r.pattern]))(
    'resolves %s on native, in the stack of the dock item that owns its URL',
    (pattern) => {
      const stack = coachTabStack(pattern.replace(/\[\w+\]/g, 'x'));
      const hits = nativeRoutes.filter((r) => r.url === pattern);
      expect(hits.map((h) => h.file.split(sep).slice(0, 2).join('/'))).toEqual([
        `(coach)/${stack}`,
      ]);
    },
  );

  it.each(['/login', '/signup', '/forgot-password'])(
    'keeps the sign-in page %s outside the shell',
    (url) => {
      expect(webPages.find((p) => p.url === url)?.file).toMatch(/^\(public\)/);
      expect(nativeRoutes.find((r) => r.url === url)?.file).toMatch(/^\(auth\)/);
    },
  );

  it('still redirects /enter to /login on web and native', () => {
    expect(webRedirects).toContain("{ source: '/enter', destination: '/login', permanent: true }");
    expect(nativeRoutes.find((r) => r.url === '/enter')?.file).toBe(join('enter', 'index.tsx'));
  });

  it('sends journey and history to the 404 on web, with no redirect (O406); native keeps them until PR D', () => {
    expect(matchRoute('/clients/c1/journey')).toBeUndefined();
    expect(matchRoute('/clients/c1/history')).toBeUndefined();
    expect(matchRoute('/clients/c1/progress')?.label).toBe('Progress');
    expect(ROUTE_MAP.filter((r) => r.nativeOnly).map((r) => r.pattern)).toEqual([
      '/clients/[clientId]/journey',
      '/clients/[clientId]/history',
    ]);
  });

  it('has no native coach route outside the map', () => {
    const mapped = new Set(ROUTE_MAP.map((r) => r.pattern));
    const coach = nativeRoutes.filter((r) => r.file.startsWith('(coach)'));
    expect(coach.filter((r) => !mapped.has(r.url))).toEqual([]);
  });

  it('titles native stack screens from their route names', () => {
    expect(routeTitle('index')).toBe('Today');
    expect(routeTitle('notifications/index')).toBe('Inbox');
    expect(routeTitle('clients/index')).toBe('Clients');
    expect(routeTitle('clients/[clientId]/check-in')).toBe('Check-in');
    expect(routeTitle('settings/index')).toBe('Account');
    expect(routeTitle('clients/[clientId]/index')).toBe('');
  });

  it('holds phones in portrait and lets tablets rotate', () => {
    expect(locksPortrait(402, 874)).toBe(true);
    expect(locksPortrait(874, 402)).toBe(true);
    expect(locksPortrait(820, 1180)).toBe(false);
    // Android's sw600dp line (N1): a 600 to 743 dp tablet rotates; under 600 stays portrait.
    expect(locksPortrait(600, 960)).toBe(false);
    expect(locksPortrait(599, 960)).toBe(true);
    expect(routePath('clients/[clientId]/vitals/new', { clientId: 'c1' })).toBe(
      '/clients/c1/vitals/new',
    );
    expect(routePath('settings/index', undefined)).toBe('/settings');
    expect(parentHref('/clients/c1/vitals/new')).toBe('/clients/c1');
    expect(locksPortrait(1280, 800)).toBe(false);
  });

  it('uses inherited route params, and keeps the missing-param error for nonstrings', () => {
    class RouteParams {
      constructor(private readonly id: string) {}

      get clientId() {
        return this.id;
      }
    }
    const pattern = 'clients/[clientId]/vitals/new';
    expect(routePath(pattern, new RouteParams('c1'))).toBe('/clients/c1/vitals/new');
    expect(() => routePath(pattern, { clientId: 42 })).toThrow(
      'Route clients/[clientId]/vitals/new has no "clientId" param',
    );
    expect(() => routePath(pattern, undefined)).toThrow(
      'Route clients/[clientId]/vitals/new has no "clientId" param',
    );
  });

  it('matches a dynamic segment to one URL segment only', () => {
    expect(matchRoute('/clients/c1')?.pattern).toBe('/clients/[clientId]');
    expect(matchRoute('/clients/c1/x/y')).toBeUndefined();
  });
});

describe('breadcrumbs', () => {
  it('shows none on a tab root', () => {
    for (const { href } of PRIMARY_NAV) expect(breadcrumbs(href)).toEqual([]);
  });

  it('reads Clients, the client, then the task', () => {
    expect(breadcrumbs('/clients/c1/check-in')).toEqual([
      { href: '/clients', label: 'Clients' },
      { href: '/clients/c1', label: null },
      { href: '/clients/c1/check-in', label: 'Check-in' },
    ]);
    expect(breadcrumbs('/clients/c1/vitals/new').map((c) => c.href)).toEqual([
      '/clients',
      '/clients/c1',
      '/clients/c1/vitals/new',
    ]);
  });

  it('puts the inbox under Today', () => {
    expect(breadcrumbs('/notifications')).toEqual([
      { href: '/', label: 'Today' },
      { href: '/notifications', label: 'Inbox' },
    ]);
  });
});

describe('the web shell across the tablet range', () => {
  it.each([
    [390, 844, 'bar'],
    [743, 400, 'bar'],
    [744, 1000, 'bar'],
    [744, 600, 'sidebar'],
    [834, 1194, 'bar'],
    [1194, 834, 'sidebar'],
    [1000, 1000, 'bar'],
    [1199, 1300, 'bar'],
    [1199, 800, 'sidebar'],
    [1200, 1600, 'sidebar'],
    [1440, 900, 'sidebar'],
  ] as const)('%i×%i draws the %s', (width, height, nav) => {
    expect(webShellNav(width, height)).toBe(nav);
  });

  it('draws the bar by CSS from the same edges', () => {
    expect(BAR_MEDIA).toBe(
      '(max-width: 743.98px), (min-width: 744px) and (max-width: 1199.98px) and (orientation: portrait)',
    );
  });
});

describe('web route transitions', () => {
  it.each([
    ['/clients', '/clients/c1', 'nav-forward'],
    ['/clients/c1/check-in', '/clients/c1', 'nav-back'],
    ['/', '/clients', 'nav-peer'],
    ['/clients/c1', '/tools/meals', 'nav-peer'],
    ['/', '/notifications', 'nav-forward'],
    ['/clients/c1/progress', '/clients/c1/meal-plan', 'nav-peer'],
    ['/tools', '/tools', 'none'],
  ] as const)('%s to %s is %s', (from, to, kind) => {
    expect(navTransition(from, to)).toBe(kind);
  });

  it('types an app path from its path only, and gives no type to an href outside the app', () => {
    expect(navTransitionTypes('/clients', '/clients/c1?from=today#top')).toEqual(['nav-forward']);
    expect(navTransitionTypes('/clients/c1', 'https://wa.me/15550100')).toEqual([]);
    expect(navTransitionTypes('/clients/c1', '//evil.example/x')).toEqual([]);
    expect(navTransitionTypes('/clients/c1', 'mailto:coach@pilot.local')).toEqual([]);
  });
});

describe('palette options', () => {
  it('lists clients, then Check-in for the first, then New client', () => {
    expect(
      paletteOptions([
        { id: 'a', name: 'Adnan' },
        { id: 'b', name: 'Bilal' },
      ]),
    ).toEqual([
      expect.objectContaining({ kind: 'client', label: 'Adnan', href: '/clients/a' }),
      expect.objectContaining({ kind: 'client', label: 'Bilal', href: '/clients/b' }),
      expect.objectContaining({
        kind: 'action',
        label: 'Check-in Adnan',
        href: '/clients/a/check-in',
      }),
      expect.objectContaining({ kind: 'action', label: 'New client', href: '/clients/new' }),
    ]);
  });

  it('keeps New client when nothing matches', () => {
    expect(paletteOptions([]).map((o) => o.label)).toEqual(['New client']);
  });
});

describe('fullViewport (a Glass Deck screen owns the viewport, ruling O210)', () => {
  it('only Today, the Inbox, Clients, the intake, the client page, the check-in, vitals, the goal, the dietary profile, the plan, Tools, the two guides, Account and the meal naming editor own it, so every old screen keeps its bars', () => {
    const own = [
      '/',
      '/notifications',
      '/clients',
      '/clients/new',
      '/clients/[clientId]',
      '/clients/[clientId]/progress',
      '/clients/[clientId]/meal-plan',
      '/clients/[clientId]/check-in',
      '/clients/[clientId]/check-ins/[checkInId]',
      '/clients/[clientId]/vitals/new',
      '/clients/[clientId]/goal/new',
      '/clients/[clientId]/dietary',
      '/clients/[clientId]/plan',
      '/tools',
      '/tools/meals',
      '/tools/targets',
      '/settings',
      '/settings/meal-planner',
    ];
    expect(ROUTE_MAP.filter((entry) => entry.fullViewport).map((e) => e.pattern)).toEqual(own);
    for (const path of own)
      expect(getAppRouteChromePolicy(path.replace(/\[\w+\]/g, 'x')).fullViewport).toBe(true);
    for (const entry of ROUTE_MAP.filter(
      (e) => !own.includes(e.pattern) && e.nativeOnly !== true,
    )) {
      expect(getAppRouteChromePolicy(entry.pattern.replace(/\[\w+\]/g, 'x')).fullViewport).toBe(
        false,
      );
    }
  });
  it('owning the viewport leaves the native tab bar to the task rule (the native Today keeps its tab bar)', () => {
    expect(getAppRouteChromePolicy('/').allowMobileTabBar).toBe(true);
  });
  it('a route that opts in owns it; one that does not, or an unknown path, does not', () => {
    const today = ROUTE_MAP.find((e) => e.pattern === '/');
    const redirect = ROUTE_MAP.find((e) => e.pattern === '/settings/nutrition');
    if (today === undefined || redirect === undefined) throw new Error('no routes');
    expect(ownsViewport(today)).toBe(true);
    expect(ownsViewport(redirect)).toBe(false);
    expect(ownsViewport(undefined)).toBe(false);
  });
});

describe('one address per route, for prefetching (B27)', () => {
  it('keeps the first address of each route, because every client shares the route shell', () => {
    expect(
      oneHrefPerRoute([
        '/clients/c1',
        '/clients/c2',
        '/clients/c2/check-in',
        '/clients/c3/check-in',
        '/clients/new',
      ]),
    ).toEqual(['/clients/c1', '/clients/c2/check-in', '/clients/new']);
  });
  it('leaves out an address the app has no route for', () => {
    expect(oneHrefPerRoute(['/nowhere/c1', '/clients/c1'])).toEqual(['/clients/c1']);
  });
});
