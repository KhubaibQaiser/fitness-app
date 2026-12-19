export type PrimaryNavHref = '/' | '/clients' | '/tools' | '/settings';

export type PrimaryNavItem = { href: PrimaryNavHref; label: string };

/**
 * The four places of the web's route model (A6): the tab a route belongs to for its transitions and its policy.
 * Home is labelled Today and Settings Account; the URLs stay. Native's tabs are the dock's five (`coach-shell.ts`).
 */
export const PRIMARY_NAV: readonly PrimaryNavItem[] = [
  { href: '/', label: 'Today' },
  { href: '/clients', label: 'Clients' },
  { href: '/tools', label: 'Tools' },
  { href: '/settings', label: 'Account' },
];

const under = (pathname: string, href: string) =>
  pathname === href || pathname.startsWith(`${href}/`);

/**
 * The tab a path belongs to (F6 requirement 8): Clients on every client route, tasks included; Tools on
 * both guides; Account on every `/settings` page; Today on the inbox. Null outside the four stacks.
 */
export const activeNavHref = (pathname: string): PrimaryNavHref | null => {
  if (pathname === '/' || under(pathname, '/notifications')) return '/';
  return PRIMARY_NAV.find(({ href }) => href !== '/' && under(pathname, href))?.href ?? null;
};
