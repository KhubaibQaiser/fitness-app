import type { PrimaryNavHref } from './primary-nav';
import { ROUTES_ON_WEB } from './route-on-web';

export type RouteEntry = {
  /** The URL, with `[param]` for one dynamic segment, as Next and Expo Router name their files. */
  pattern: string;
  /** The level's name in the breadcrumbs and the phone top bar. Null: the client's own name. */
  label: string | null;
  tab: PrimaryNavHref;
  /** A task screen hides the tab bar (F6 requirement 8); pushed read screens keep it. */
  task: boolean;
  /** A task screen that pushes on native, where the others open as sheets or modals (the plan editor). */
  pushes?: true;
  /** No native route today (section 7). */
  webOnly?: true;
  /** No web route: native keeps it until its screen moves to client page v2 (O406, O407, PR D). Web shows the 404. */
  nativeOnly?: true;
  /**
   * A Glass Deck screen owns the whole viewport: no top bar, sidebar or tab bar from the old shell, and it
   * draws its own dock (ruling O210). A screen opts in here: Today (Glass Deck PR 8), Clients (S03), Inbox (S12),
   * Tools (S10), Plan (S06).
   */
  fullViewport?: true;
};

/** The mock's section 7 table (O71): every pre-revamp URL inside the coach shell, and its tab. */
export const ROUTE_MAP: readonly RouteEntry[] = [
  { pattern: '/', label: 'Today', tab: '/', task: false, fullViewport: true },
  // O72: the bell's screen is called Inbox everywhere; the URL stays. Glass Deck Inbox (S12), web only for now.
  { pattern: '/notifications', label: 'Inbox', tab: '/', task: false, fullViewport: true },
  // Glass Deck Clients (S03). Web only for now: the native layout keeps its tab bar until the native screen lands.
  { pattern: '/clients', label: 'Clients', tab: '/clients', task: false, fullViewport: true },
  { pattern: '/clients/new', label: 'New client', tab: '/clients', task: true, fullViewport: true },
  // Glass Deck client page (S04), its three sections (O402); journey and history are gone (O406). Web only for now.
  { pattern: '/clients/[clientId]', label: null, tab: '/clients', task: false, fullViewport: true },
  {
    pattern: '/clients/[clientId]/progress',
    label: 'Progress',
    tab: '/clients',
    task: false,
    fullViewport: true,
    webOnly: true,
  },
  // Native's shipped tabs until PR D moves native to client page v2; deleted on web with no redirect (O406).
  {
    pattern: '/clients/[clientId]/journey',
    label: 'Journey',
    tab: '/clients',
    task: false,
    nativeOnly: true,
  },
  {
    pattern: '/clients/[clientId]/history',
    label: 'History',
    tab: '/clients',
    task: false,
    nativeOnly: true,
  },
  {
    pattern: '/clients/[clientId]/meal-plan',
    label: 'Meal plan',
    tab: '/clients',
    task: false,
    fullViewport: true,
  },
  {
    pattern: '/clients/[clientId]/check-in',
    label: 'Check-in',
    tab: '/clients',
    task: true,
    fullViewport: true,
  },
  {
    pattern: '/clients/[clientId]/check-ins/[checkInId]',
    label: 'Check-in',
    tab: '/clients',
    task: true,
    fullViewport: true,
  },
  {
    pattern: '/clients/[clientId]/vitals/new',
    label: 'Weigh-in and vitals',
    tab: '/clients',
    task: true,
    fullViewport: true,
  },
  {
    pattern: '/clients/[clientId]/goal/new',
    label: 'Goal',
    tab: '/clients',
    task: true,
    fullViewport: true,
  },
  {
    pattern: '/clients/[clientId]/dietary',
    label: 'Dietary profile',
    tab: '/clients',
    task: true,
    fullViewport: true,
  },
  // Glass Deck Plan (S06). Web only for now: native keeps the old editor, and as a task its tab bar stays hidden.
  {
    pattern: '/clients/[clientId]/plan',
    label: 'Plan editor',
    tab: '/clients',
    task: true,
    pushes: true,
    fullViewport: true,
  },
  // The old plan editor, kept reachable from the Plan's More sheet until part 5 builds editing (owner, O404).
  {
    pattern: '/clients/[clientId]/plan/classic',
    label: 'Classic plan editor',
    tab: '/clients',
    task: true,
    webOnly: true,
  },
  // Glass Deck Tools (S10). Web only for now: the native screen keeps the old calculators until its unit lands.
  { pattern: '/tools', label: 'Tools', tab: '/tools', task: false, fullViewport: true },
  {
    pattern: '/tools/meals',
    label: 'How meals are planned',
    tab: '/tools',
    task: false,
    fullViewport: true,
  },
  {
    pattern: '/tools/targets',
    label: 'How targets work',
    tab: '/tools',
    task: false,
    fullViewport: true,
  },
  // Glass Deck Account (S11) on web and native; the meal naming editor on web.
  { pattern: '/settings', label: 'Account', tab: '/settings', task: false, fullViewport: true },
  {
    pattern: '/settings/meal-planner',
    label: 'Meal planner',
    tab: '/settings',
    task: false,
    fullViewport: true,
  },
  // Still redirects to /tools/targets, so the coach never sees it under Account.
  { pattern: '/settings/nutrition', label: 'How targets work', tab: '/tools', task: false },
];

const segments = (path: string) => path.split('/').filter(Boolean);

const matches = (pattern: string, path: string) => {
  const want = segments(pattern);
  const have = segments(path);
  return (
    want.length === have.length &&
    want.every((seg, i) => (seg.startsWith('[') && seg.endsWith(']')) || seg === have[i])
  );
};

/** The section 7 row a path falls under, or undefined (the not-found screen). */
export const matchRoute = (pathname: string): RouteEntry | undefined =>
  ROUTE_MAP.find(
    (entry) => !(ROUTES_ON_WEB && entry.nativeOnly === true) && matches(entry.pattern, pathname),
  );

export const oneHrefPerRoute = (hrefs: readonly string[]): string[] => {
  const byRoute = new Map<RouteEntry, string>();
  for (const href of hrefs) {
    const route = matchRoute(href);
    if (route !== undefined && !byRoute.has(route)) byRoute.set(route, href);
  }
  return [...byRoute.values()];
};

export type Crumb = { href: string; label: string | null };

/**
 * A native stack screen's header title from its Expo Router route name ("clients/[clientId]/check-in").
 * Empty for the hub, whose title is the client's name (F10), and for a name outside the map.
 */
export const routeTitle = (routeName: string): string =>
  matchRoute(`/${routeName.replace(/(^|\/)index$/, '')}`)?.label ?? '';

/**
 * A native stack screen's own URL from its route name and params ("clients/[clientId]/vitals/new" and
 * `{ clientId: 'c1' }` give "/clients/c1/vitals/new"), so each mounted screen reads its own route.
 */
export const routePath = (routeName: string, params: object | undefined): string => {
  const values = (params ?? {}) as Record<string, unknown>;
  const path = routeName.replace(/(^|\/)index$/, '').replace(/\[([^\]]+)\]/g, (_, key: string) => {
    const value = values[key];
    if (typeof value !== 'string') throw new Error(`Route ${routeName} has no "${key}" param`);
    return value;
  });
  return `/${path}`;
};

/** Where a task screen's Close goes: the level above it (section 7), or Today. */
export const parentHref = (pathname: string): string => {
  const crumbs = breadcrumbs(pathname);
  return crumbs[crumbs.length - 2]?.href ?? '/';
};

/** The client a path is about: the second segment of a client route, other than intake. */
export const clientIdOf = (pathname: string): string | null => {
  const [section, id] = segments(pathname);
  return section === 'clients' && id !== undefined && id !== 'new' ? id : null;
};

/**
 * Breadcrumbs (F6 requirement 1): the tab's root, then each ancestor that is a screen of its own, then
 * the page. None on a tab root. A null label is the client, named by the caller.
 */
export const breadcrumbs = (pathname: string): Crumb[] => {
  const entry = matchRoute(pathname);
  if (!entry || entry.pattern === entry.tab) return [];
  const parts = segments(pathname);
  const trail = parts
    .map((_, i) => `/${parts.slice(0, i + 1).join('/')}`)
    .flatMap((href) => {
      const hit = matchRoute(href);
      return hit && href !== entry.tab ? [{ href, label: hit.label }] : [];
    });
  const root = matchRoute(entry.tab);
  if (!root) throw new Error(`Route map has no row for the tab root ${entry.tab}`);
  return [{ href: entry.tab, label: root.label }, ...trail];
};
